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
 * Tablero operativo (tabla descriptiva por jornada) y consulta empresarial de evidencia GPS (V27) con JWT real y PostgreSQL aislado.
 * Verifica: datos por fuente solo con el permiso propio (null, no cero, sin él); A4 sin acceso municipal; la concesión GPS de período
 * no revela otros períodos/empresas ni habilita el monitoreo municipal; solo lectura.
 */
@SpringBootTest(properties="spring.config.import=")
@AutoConfigureMockMvc
class TableroOperativoIT extends IntegracionPostgresV8 {
    @Autowired MockMvc mvc;
    @Autowired ObjectMapper json;
    @Autowired JdbcTemplate jdbc;
    @Autowired PasswordEncoder codificador;
    @Autowired EmisorTokensJwt emisor;
    ReportesServicioIT.Fixture f;
    UUID j1, jOtroPeriodo;

    @BeforeEach void preparar() {
        f = ReportesServicioIT.sembrar(jdbc, codificador, "clave-sintetica-TO");
        j1 = jdbc.queryForObject("SELECT id FROM jornada WHERE periodo_servicio_id=? AND inicio_programado=?", UUID.class, f.periodo(), Timestamp.from(Instant.parse("2026-03-10T12:00:00Z")));
        jOtroPeriodo = jdbc.queryForObject("SELECT id FROM jornada WHERE periodo_servicio_id=?", UUID.class, f.periodo2());
    }
    private String token(UUID usuario) { return emisor.emitir(usuario, UUID.randomUUID(), "no-confiable").token(); }
    private JsonNode llamar(UUID usuario, String ruta, int estado) throws Exception {
        var r = mvc.perform(get(ruta).header("Authorization", "Bearer " + token(usuario))).andReturn();
        assertThat(r.getResponse().getStatus()).as("%s → %s", ruta, r.getResponse().getContentAsString()).isEqualTo(estado);
        return estado == 200 ? json.readTree(r.getResponse().getContentAsString()) : null;
    }
    private static JsonNode fila(JsonNode tabla, UUID id) {
        for (JsonNode j : tabla.get("jornadas")) if (j.get("id").asText().equals(id.toString())) return j;
        return null;
    }
    private String tabla(String extra) { return "/api/reportes-servicio/jornadas?desde=2026-03-01&hasta=2026-03-31&empresaId=" + f.empresa() + extra; }

    @Test void tablaPorJornadaInformaCadaFuenteSoloConSuPermiso() throws Exception {
        long antes = jdbc.queryForObject("SELECT count(*) FROM posicion_gps", Long.class);
        var completa = llamar(f.completo(), tabla(""), 200);
        var j = fila(completa, j1);
        assertThat(j).isNotNull();
        assertThat(j.get("muestrasGps").asLong()).isEqualTo(3);
        assertThat(j.get("incidencias").asLong()).isEqualTo(1);
        assertThat(j.get("inspecciones").asLong()).isEqualTo(1);
        assertThat(j.get("fiscalizada").asBoolean()).isFalse();
        assertThat(j.get("placa").asText()).startsWith("RP");
        // Sin MONITOREO_JORNADA_CONSULTAR la ejecución registrada no se informa (null), igual que en CU-29.
        assertThat(j.get("ejecucion").isNull()).isTrue();
        assertThat(completa.get("fuentes").get("ejecucion").asBoolean()).isFalse();
        // Otro período de la misma empresa también entra con filtro de empresa; con filtro de período no.
        assertThat(fila(completa, jOtroPeriodo)).isNotNull();
        assertThat(fila(llamar(f.completo(), tabla("&periodoId=" + f.periodo()), 200), jOtroPeriodo)).isNull();

        var basica = fila(llamar(f.basico(), tabla(""), 200), j1);
        assertThat(basica.get("muestrasGps").isNull()).as("sin permiso GPS: null, no cero").isTrue();
        assertThat(basica.get("incidencias").isNull()).isTrue();
        assertThat(basica.get("inspecciones").isNull()).isTrue();
        assertThat(jdbc.queryForObject("SELECT count(*) FROM posicion_gps", Long.class)).isEqualTo(antes);
    }

    @Test void tablaRechazaSinPermisoMunicipalYFiltrosInvalidos() throws Exception {
        llamar(f.operador(), tabla(""), 403);
        llamar(f.sinPermiso(), tabla(""), 403);
        llamar(f.completo(), "/api/reportes-servicio/jornadas?desde=2026-04-01&hasta=2026-03-01", 400);
        llamar(f.completo(), "/api/reportes-servicio/jornadas?desde=2026-01-01&hasta=2026-06-30", 400);
        llamar(f.completo(), "/api/reportes-servicio/jornadas?desde=2026-03-01&hasta=2026-03-31&empresaId=" + UUID.randomUUID(), 404);
    }

    @Test void consultaGpsEmpresarialSoloEnElPeriodoConcedido() throws Exception {
        // Sin la concesión V27 el operador no accede.
        llamar(f.operador(), "/api/empresa/periodos/" + f.periodo() + "/trayectorias", 403);
        llamar(f.operador(), "/api/empresa/monitoreo/disponible", 403);
        jdbc.update("INSERT INTO concesion_periodo_operador(id,usuario_id,periodo_servicio_id,permiso,incluye_historico,operador_local,motivo) VALUES (?,?,?,'GPS_EMPRESA_CONSULTAR',true,'prueba-sintetica','fixture sintético')",
            UUID.randomUUID(), f.operador(), f.periodo());
        llamar(f.operador(), "/api/empresa/monitoreo/disponible", 200);
        llamar(f.completo(), "/api/empresa/monitoreo/disponible", 403);
        var lista = llamar(f.operador(), "/api/empresa/periodos/" + f.periodo() + "/trayectorias", 200);
        assertThat(lista.get("jornadas")).isNotEmpty();
        for (JsonNode j : lista.get("jornadas")) assertThat(j.get("periodoServicioId").asText()).isEqualTo(f.periodo().toString());
        var detalle = llamar(f.operador(), "/api/empresa/jornadas/" + j1 + "/trayectoria", 200);
        assertThat(detalle.get("seguimiento").get("trayectoria").get("features")).hasSize(3);
        llamar(f.operador(), "/api/empresa/periodos/" + f.periodo() + "/monitoreo", 200);
        // Otro período (aun de la misma empresa), jornada ajena y vistas municipales: denegados.
        llamar(f.operador(), "/api/empresa/periodos/" + f.periodo2() + "/trayectorias", 403);
        llamar(f.operador(), "/api/empresa/periodos/" + f.periodo2() + "/monitoreo", 403);
        llamar(f.operador(), "/api/empresa/jornadas/" + jOtroPeriodo + "/trayectoria", 403);
        llamar(f.operador(), "/api/empresa/jornadas/" + UUID.randomUUID() + "/trayectoria", 403);
        llamar(f.operador(), "/api/monitoreo/jornadas", 403);
        llamar(f.operador(), "/api/trayectorias/jornadas", 403);
        // Un usuario municipal sin concesión de período no usa la vía empresarial.
        llamar(f.completo(), "/api/empresa/periodos/" + f.periodo() + "/trayectorias", 403);
    }
}
