package bo.gob.warnes.gamw.residuos.modules.historial.api;

import bo.gob.warnes.gamw.residuos.shared.config.IntegracionPostgresV8;
import bo.gob.warnes.gamw.residuos.shared.security.EmisorTokensJwt;
import java.sql.Timestamp;
import java.time.Instant;
import java.util.*;
import org.junit.jupiter.api.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.web.servlet.MockMvc;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;
import static org.assertj.core.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;

/**
 * Mapa del día multijornada con JWT real y PostgreSQL aislado: fecha de servicio en America/La_Paz (borde 23:00 local = 03:00Z),
 * versión HISTÓRICA de la jornada, resumen GPS con intervalos sin muestras según parámetro, autorización municipal y aislamiento.
 */
@SpringBootTest(properties = "spring.config.import=")
@AutoConfigureMockMvc
class MapaDiaIT extends IntegracionPostgresV8 {
    @Autowired MockMvc mvc;
    @Autowired ObjectMapper json;
    @Autowired JdbcTemplate jdbc;
    @Autowired PasswordEncoder codificador;
    @Autowired EmisorTokensJwt emisor;
    ReportesServicioIT.Fixture f;
    UUID j1, jBorde;

    @BeforeEach void preparar() {
        f = ReportesServicioIT.sembrar(jdbc, codificador, "clave-sintetica-MD");
        j1 = jornada("2026-03-10T12:00:00Z"); jBorde = jornada("2026-04-01T03:00:00Z");
    }
    private UUID jornada(String inicio) { return jdbc.queryForObject("SELECT id FROM jornada WHERE periodo_servicio_id=? AND inicio_programado=?", UUID.class, f.periodo(), Timestamp.from(Instant.parse(inicio))); }
    private JsonNode mapa(UUID usuario, String consulta, int estado) throws Exception {
        var r = mvc.perform(get("/api/monitoreo/mapa-dia?" + consulta).header("Authorization", "Bearer " + emisor.emitir(usuario, UUID.randomUUID(), "no-confiable").token())).andReturn();
        assertThat(r.getResponse().getStatus()).as("%s → %s", consulta, r.getResponse().getContentAsString()).isEqualTo(estado);
        return estado == 200 ? json.readTree(r.getResponse().getContentAsString()) : null;
    }
    private static JsonNode buscar(JsonNode m, UUID id) { for (JsonNode j : m.get("jornadas")) if (j.get("id").asText().equals(id.toString())) return j; return null; }

    @Test void diaCompletoConVersionHistoricaYResumenGps() throws Exception {
        long antes = jdbc.queryForObject("SELECT count(*) FROM posicion_gps", Long.class);
        var m = mapa(f.completo(), "fecha=2026-03-10&empresaId=" + f.empresa(), 200);
        var j = buscar(m, j1);
        assertThat(j).isNotNull();
        assertThat(m.get("jornadas")).hasSizeGreaterThanOrEqualTo(1);
        assertThat(j.get("rutaVersionId").asText()).isEqualTo(jdbc.queryForObject("SELECT ruta_version_id::text FROM jornada WHERE id=?", String.class, j1));
        assertThat(j.get("rutaPlanificada").get("type").asText()).isEqualTo("LineString");
        assertThat(j.get("gps").get("muestras").asLong()).isEqualTo(3);
        assertThat(j.get("gps").get("intervalosSinMuestras").asLong()).isZero();
        assertThat(j.get("placa").asText()).startsWith("RP");
        // Responsable histórico = persona del vínculo de la asignación de la jornada; incidencias con permiso propio.
        assertThat(j.get("conductor").asText()).isEqualTo("Conductor sintético");
        assertThat(j.get("incidencias").asLong()).isEqualTo(1);
        assertThat(j.get("periodoInicio").asText()).isEqualTo("2026-01-01");
        assertThat(j.get("gps").get("ultimaPrecisionMetros").asDouble()).isEqualTo(5.0);
        var sinCorrectivas = buscar(mapa(f.sinPermiso(), "fecha=2026-03-10&empresaId=" + f.empresa(), 200), j1);
        assertThat(sinCorrectivas.get("incidencias").isNull()).as("sin CORRECTIVA_CONSULTAR: null, no cero").isTrue();
        assertThat(j.get("ejecucion").isNull()).as("sin MONITOREO_JORNADA_CONSULTAR no se informa ejecución").isTrue();
        // Muestras cada 60 s: con un parámetro de 30 s hay dos intervalos y tres tramos; las muestras originales no cambian.
        var corto = buscar(mapa(f.completo(), "fecha=2026-03-10&empresaId=" + f.empresa() + "&huecoSegundos=30", 200), j1);
        assertThat(corto.get("gps").get("intervalosSinMuestras").asLong()).isEqualTo(2);
        assertThat(corto.get("gps").get("tramos")).hasSize(3);
        assertThat(jdbc.queryForObject("SELECT count(*) FROM posicion_gps", Long.class)).isEqualTo(antes);
        // Otro período de la misma empresa queda fuera con filtro de período.
        assertThat(buscar(mapa(f.completo(), "fecha=2026-03-15&periodoId=" + f.periodo(), 200), jdbc.queryForObject("SELECT id FROM jornada WHERE periodo_servicio_id=?", UUID.class, f.periodo2()))).isNull();
    }

    @Test void bordeDeFechaEnHoraDeBolivia() throws Exception {
        // 2026-04-01T03:00Z = 31/03 23:00 en La Paz: pertenece al 31/03, no al 01/04.
        assertThat(buscar(mapa(f.completo(), "fecha=2026-03-31&empresaId=" + f.empresa(), 200), jBorde)).isNotNull();
        assertThat(buscar(mapa(f.completo(), "fecha=2026-04-01&empresaId=" + f.empresa(), 200), jBorde)).isNull();
    }

    @Test void autorizacionYValidacion() throws Exception {
        mapa(f.basico(), "fecha=2026-03-10", 403);
        mapa(f.operador(), "fecha=2026-03-10", 403);
        mapa(f.completo(), "", 400);
        mapa(f.completo(), "fecha=2026-03-10&huecoSegundos=1", 400);
    }

    @Test void identificaLaAsignacionDeLaUltimaEvidenciaSinUnirVehiculosDistintos() throws Exception {
        var original = buscar(mapa(f.completo(), "fecha=2026-03-10&empresaId=" + f.empresa(), 200), j1);
        UUID anterior = jdbc.queryForObject("SELECT id FROM asignacion_jornada WHERE jornada_id=? AND vigente_hasta IS NULL", UUID.class, j1);
        UUID vehiculo = UUID.randomUUID(), vv = UUID.randomUUID(), persona = UUID.randomUUID(), vp = UUID.randomUUID(), usuario = UUID.randomUUID(), nueva = UUID.randomUUID();
        jdbc.update("INSERT INTO vehiculo(id,placa,activo,creado_en,actualizado_en) VALUES (?,?,true,now(),now())", vehiculo, "MD" + vehiculo.toString().substring(0,8).toUpperCase());
        jdbc.update("INSERT INTO vinculo_vehiculo_empresa VALUES (?,?,?,DATE '2026-01-01',NULL,true,now(),now())", vv, vehiculo, f.empresa());
        jdbc.update("INSERT INTO persona_natural VALUES (?,?,?,NULL,NULL,NULL,true,now(),now())", persona, "MD-" + persona, "Responsable posterior");
        jdbc.update("INSERT INTO vinculo_persona_empresa VALUES (?,?,?,DATE '2026-01-01',NULL,true,now(),now())", vp, persona, f.empresa());
        jdbc.update("INSERT INTO usuario VALUES (?,?,?,?,true,now(),now())", usuario, persona, "md-" + usuario, codificador.encode("clave-sintetica-MD"));
        jdbc.update("UPDATE asignacion_jornada SET vigente_hasta='2026-03-10T12:03:00Z' WHERE id=?", anterior);
        jdbc.update("INSERT INTO asignacion_jornada VALUES (?,?,?,?,'2026-03-10T12:03:00Z',NULL,'Reasignacion sintetica',now())", nueva, j1, vv, vp);
        // La nueva programación no transforma el GPS ya capturado en evidencia del vehículo/responsable nuevo.
        var historica = buscar(mapa(f.completo(), "fecha=2026-03-10&empresaId=" + f.empresa(), 200), j1);
        assertThat(historica.get("vehiculoId")).isEqualTo(original.get("vehiculoId"));
        assertThat(historica.get("conductor").asText()).isEqualTo("Conductor sintético");
        // La captura posterior pertenece a la nueva asignación; no se calcula un trayecto entre ambos vehículos.
        jdbc.update("INSERT INTO posicion_gps VALUES (?,?,?,?,?,'2026-03-10T12:04:00Z',now(),ST_SetSRID(ST_MakePoint(-63.5,-17.5),4326),5)",UUID.randomUUID(),UUID.randomUUID(),j1,nueva,usuario);
        var actual = buscar(mapa(f.completo(), "fecha=2026-03-10&empresaId=" + f.empresa(), 200), j1);
        assertThat(actual.get("vehiculoId").asText()).isEqualTo(vehiculo.toString());
        assertThat(actual.get("conductor").asText()).isEqualTo("Responsable posterior");
        assertThat(actual.get("gps").get("muestras").asLong()).isEqualTo(4);
        assertThat(actual.get("gps").get("tramos")).hasSize(2);
        assertThat(actual.get("gps").get("intervalosSinMuestras").asLong()).isZero();
        assertThat(actual.get("gps").get("distanciaEstimadaMetros").asDouble()).isZero();
        UUID originalUsuario = jdbc.queryForObject("SELECT usuario_id FROM posicion_gps WHERE asignacion_jornada_id=? LIMIT 1",UUID.class,anterior);
        jdbc.update("INSERT INTO evento_ejecucion_jornada VALUES (?,?,?,?,'INICIO','2026-03-10T12:00:00Z',now(),?)",UUID.randomUUID(),UUID.randomUUID(),j1,anterior,originalUsuario);
        // La empresa recibe el responsable de su propia evidencia sin abrir el directorio municipal de personas.
        UUID concesion=UUID.randomUUID();
        jdbc.update("INSERT INTO concesion_periodo_operador(id,usuario_id,periodo_servicio_id,permiso,incluye_historico,operador_local,motivo) VALUES (?,?,?,'GPS_EMPRESA_CONSULTAR',true,'prueba-sintetica','consulta propia')",concesion,f.operador(),f.periodo());
        String jwt=emisor.emitir(f.operador(),UUID.randomUUID(),"no-confiable").token();
        String ruta="/api/empresa/periodos/"+f.periodo()+"/monitoreo";
        var respuesta=mvc.perform(get(ruta).header("Authorization","Bearer "+jwt)).andReturn().getResponse();
        assertThat(respuesta.getStatus()).isEqualTo(200);
        var propia=json.readTree(respuesta.getContentAsString()).get("jornadas").get(0);
        assertThat(propia.get("responsable").asText()).isEqualTo("Responsable posterior");
        assertThat(propia.get("vehiculoId").asText()).isEqualTo(vehiculo.toString());
        assertThat(propia.get("contexto").get("periodoServicioId").asText()).isEqualTo(f.periodo().toString());
        var trayectoriaPropia=mvc.perform(get("/api/empresa/jornadas/"+j1+"/trayectoria").header("Authorization","Bearer "+jwt)).andReturn().getResponse();
        assertThat(trayectoriaPropia.getStatus()).isEqualTo(200);
        var responsabilidad=json.readTree(trayectoriaPropia.getContentAsString()).get("responsabilidad");
        assertThat(responsabilidad.get("responsable").asText()).isEqualTo("Responsable posterior");
        assertThat(responsabilidad.get("fuente").asText()).isEqualTo("evidencia");
        assertThat(responsabilidad.has("personaId")).isFalse();assertThat(responsabilidad.has("ci")).isFalse();
        assertThat(mvc.perform(get("/api/empresa/periodos/"+f.periodo2()+"/monitoreo").header("Authorization","Bearer "+jwt)).andReturn().getResponse().getStatus()).isEqualTo(403);
        jdbc.update("UPDATE concesion_periodo_operador SET revocado_en=now(),revocado_por_local='prueba',motivo_revocacion='retiro sintetico' WHERE id=?",concesion);
        UUID sinHistorico=UUID.randomUUID();
        jdbc.update("INSERT INTO concesion_periodo_operador(id,usuario_id,periodo_servicio_id,permiso,incluye_historico,operador_local,motivo) VALUES (?,?,?,'GPS_EMPRESA_CONSULTAR',false,'prueba-sintetica','sin historial')",sinHistorico,f.operador(),f.periodo());
        var limitada=mvc.perform(get(ruta).header("Authorization","Bearer "+jwt)).andReturn().getResponse();
        assertThat(limitada.getStatus()).isEqualTo(200);
        assertThat(json.readTree(limitada.getContentAsString()).get("jornadas")).isEmpty();
        var listaLimitada=mvc.perform(get("/api/empresa/periodos/"+f.periodo()+"/trayectorias").header("Authorization","Bearer "+jwt)).andReturn().getResponse();
        assertThat(listaLimitada.getStatus()).isEqualTo(200);
        assertThat(json.readTree(listaLimitada.getContentAsString()).get("jornadas")).isEmpty();
        jdbc.update("UPDATE concesion_periodo_operador SET revocado_en=now(),revocado_por_local='prueba',motivo_revocacion='retiro sintetico' WHERE id=?",sinHistorico);
        assertThat(mvc.perform(get(ruta).header("Authorization","Bearer "+jwt)).andReturn().getResponse().getStatus()).isEqualTo(403);
    }
}
