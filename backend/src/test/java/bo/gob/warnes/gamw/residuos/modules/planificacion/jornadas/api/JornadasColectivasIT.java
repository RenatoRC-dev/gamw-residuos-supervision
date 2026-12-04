package bo.gob.warnes.gamw.residuos.modules.planificacion.jornadas.api;

import bo.gob.warnes.gamw.residuos.shared.config.IntegracionPostgresV8;
import bo.gob.warnes.gamw.residuos.shared.security.EmisorTokensJwt;
import java.sql.Timestamp;
import java.time.Instant;
import java.util.*;
import org.junit.jupiter.api.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.web.servlet.MockMvc;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;
import static org.assertj.core.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;

/**
 * CR-JOR-01 con JWT real y PostgreSQL aislado: una jornada colectiva con OCHO servicios individuales (sin tope fijo), conflictos de
 * recursos y horarios, atomicidad, identidad histórica (legado sin grupo, reprogramación que conserva pertenencia), autorización
 * municipal, aislamiento empresarial, mapa del día por jornada colectiva, reportes sin doble conteo y compatibilidad de /api/mis-jornadas.
 */
@SpringBootTest(properties = "spring.config.import=")
@AutoConfigureMockMvc
class JornadasColectivasIT extends IntegracionPostgresV8 {
    @Autowired MockMvc mvc;
    @Autowired ObjectMapper json;
    @Autowired JdbcTemplate jdbc;
    @Autowired PasswordEncoder codificador;
    @Autowired EmisorTokensJwt emisor;
    UUID empresa, periodo, version, empresaB, periodoB, vvB, vpB, planificador, consulta, soloProgramar, operador, legado;
    final List<UUID> vv = new ArrayList<>(), vp = new ArrayList<>(), personas = new ArrayList<>();
    String s;

    @BeforeEach void preparar() {
        empresa = UUID.randomUUID(); periodo = UUID.randomUUID(); version = UUID.randomUUID(); empresaB = UUID.randomUUID(); periodoB = UUID.randomUUID();
        s = empresa.toString().substring(0, 8); UUID ruta = UUID.randomUUID();
        jdbc.update("INSERT INTO empresa_operadora VALUES (?,NULL,?,NULL,true,now(),now())", empresa, "Colectiva A " + s);
        jdbc.update("INSERT INTO empresa_operadora VALUES (?,NULL,?,NULL,true,now(),now())", empresaB, "Colectiva B " + s);
        jdbc.update("INSERT INTO periodo_servicio VALUES (?,?,DATE '2026-01-01',DATE '2026-12-31',true,now(),now())", periodo, empresa);
        jdbc.update("INSERT INTO periodo_servicio VALUES (?,?,DATE '2026-01-01',DATE '2026-12-31',true,now(),now())", periodoB, empresaB);
        jdbc.update("INSERT INTO ruta VALUES (?,?,?,true,now(),now())", ruta, "JC-" + s, "Ruta sintética colectiva");
        jdbc.update("INSERT INTO ruta_version VALUES (?,?,1,ST_GeomFromText('LINESTRING(-63.1 -17.7,-63.1 -17.6)',4326),'2025-01-01T00:00:00Z',NULL,NULL,now())", version, ruta);
        vv.clear(); vp.clear(); personas.clear();
        for (int i = 0; i < 8; i++) { vv.add(vehiculo(empresa, "JC" + i + s)); var p = persona(empresa, "Responsable " + i); personas.add(p[0]); vp.add(p[1]); }
        vvB = vehiculo(empresaB, "JCB" + s); vpB = persona(empresaB, "Responsable B")[1];
        planificador = usuario("jc-plan-" + s, "JORNADAS_CONSULTAR", "JORNADAS_PROGRAMAR", "JORNADAS_ASIGNAR", "TRAYECTORIA_JORNADA_CONSULTAR", "MONITOREO_JORNADA_CONSULTAR");
        consulta = usuario("jc-cons-" + s, "JORNADAS_CONSULTAR");
        soloProgramar = usuario("jc-prog-" + s, "JORNADAS_CONSULTAR", "JORNADAS_PROGRAMAR");
        operador = usuario("jc-op-" + s);
        jdbc.update("INSERT INTO concesion_periodo_operador(id,usuario_id,periodo_servicio_id,permiso,incluye_historico,operador_local,motivo) VALUES (?,?,?,'PLANIFICACION_CONSULTAR',true,'prueba-sintetica','fixture sintético')", UUID.randomUUID(), operador, periodo);
        // Servicio heredado (anterior a CR-JOR-01) en la misma fecha: no se agrupa por compartir fecha.
        legado = UUID.randomUUID();
        jdbc.update("INSERT INTO jornada VALUES (?,?,?,'2026-06-10T11:00:00Z','2026-06-10T12:00:00Z',NULL,NULL,true,now(),now())", legado, periodo, version);
    }
    private UUID vehiculo(UUID emp, String placa) {
        UUID v = UUID.randomUUID(), vinculo = UUID.randomUUID();
        jdbc.update("INSERT INTO vehiculo(id,placa,activo,creado_en,actualizado_en) VALUES (?,?,true,now(),now())", v, placa.toUpperCase());
        jdbc.update("INSERT INTO vinculo_vehiculo_empresa VALUES (?,?,?,DATE '2026-01-01',NULL,true,now(),now())", vinculo, v, emp);
        return vinculo;
    }
    private UUID[] persona(UUID emp, String nombre) {
        UUID p = UUID.randomUUID(), vinculo = UUID.randomUUID();
        jdbc.update("INSERT INTO persona_natural VALUES (?,?,?,NULL,NULL,NULL,true,now(),now())", p, "JC-" + p, nombre);
        jdbc.update("INSERT INTO vinculo_persona_empresa VALUES (?,?,?,DATE '2026-01-01',NULL,true,now(),now())", vinculo, p, emp);
        return new UUID[] { p, vinculo };
    }
    private UUID usuario(String nombre, String... permisos) {
        UUID id = UUID.randomUUID(), p = UUID.randomUUID();
        jdbc.update("INSERT INTO persona_natural VALUES (?,?,?,NULL,NULL,NULL,true,now(),now())", p, "JCU-" + p, "Cuenta " + nombre);
        jdbc.update("INSERT INTO usuario VALUES (?,?,?,?,true,now(),now())", id, p, nombre, codificador.encode("clave-sintetica-JC"));
        for (String x : permisos) jdbc.update("INSERT INTO concesion_permiso(id,usuario_id,permiso,alcance,operador_local,motivo) VALUES (?,?,?,'MUNICIPAL_GAMW','prueba-sintetica','fixture sintético')", UUID.randomUUID(), id, x);
        return id;
    }
    private String token(UUID u) { return emisor.emitir(u, UUID.randomUUID(), "no-confiable").token(); }
    protected JsonNode llamar(String metodo, String url, UUID u, Object cuerpo, int estado) throws Exception {
        var peticion = (metodo.equals("POST") ? post(url).contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(cuerpo)) : get(url))
            .header("Authorization", "Bearer " + token(u));
        var r = mvc.perform(peticion).andReturn();
        assertThat(r.getResponse().getStatus()).as("%s %s → %s", metodo, url, r.getResponse().getContentAsString()).isEqualTo(estado);
        var texto = r.getResponse().getContentAsString();
        return texto.isBlank() ? null : json.readTree(texto);
    }
    /** 06:00–12:00 en Bolivia (10:00Z–16:00Z): servicios escalonados, uno por vehículo y responsable. */
    private Map<String, Object> plan(String codigo, int n, java.util.function.IntFunction<Map<String, Object>> servicio) {
        var servicios = new ArrayList<Map<String, Object>>();
        for (int i = 0; i < n; i++) servicios.add(servicio.apply(i));
        return new LinkedHashMap<>(Map.of("codigo", codigo, "nombre", "Jornada colectiva sintética " + codigo, "fechaOperativa", "2026-06-10",
            "inicioGeneral", "2026-06-10T10:00:00Z", "finGeneral", "2026-06-10T16:00:00Z", "servicios", servicios));
    }
    private Map<String, Object> servicio(UUID per, UUID vehiculo, UUID responsable, String inicio, String fin) {
        return Map.of("periodoServicioId", per, "rutaVersionId", version, "inicioProgramado", inicio, "finProgramado", fin,
            "vinculoVehiculoEmpresaId", vehiculo, "vinculoPersonaEmpresaId", responsable);
    }
    protected Map<String, Object> ocho(String codigo) {
        return plan(codigo, 8, i -> servicio(periodo, vv.get(i), vp.get(i), "2026-06-10T1" + (i % 2) + ":00:00Z", "2026-06-10T1" + (4 + i % 2) + ":00:00Z"));
    }
    private long cuenta(String sql, Object... a) { return jdbc.queryForObject(sql, Long.class, a); }

    @Test void creaOchoServiciosAtomicamenteYLosConsultaEnDirectorioMapaReportesYMovil() throws Exception {
        var creada = llamar("POST", "/api/jornadas-colectivas", planificador, ocho("JC-OCHO-" + s), 201);
        UUID id = UUID.fromString(creada.get("id").asText());
        assertThat(creada.get("servicios")).hasSize(8);
        assertThat(creada.get("vehiculos").asLong()).as("vehículos distintos").isEqualTo(8);
        for (JsonNode sv : creada.get("servicios")) {
            assertThat(sv.get("placa").asText()).startsWith("JC");
            assertThat(sv.get("responsable").asText()).startsWith("Responsable");
            assertThat(sv.get("rutaVersionId").asText()).isEqualTo(version.toString());
            assertThat(sv.get("ejecucion").asText()).isEqualTo("SIN_INICIO_REGISTRADO");
            assertThat(sv.get("muestrasGps").asLong()).isZero();
        }
        // Cada servicio es una jornada individual con su asignación; el legado sigue sin grupo.
        assertThat(cuenta("SELECT count(*) FROM jornada WHERE jornada_colectiva_id=?", id)).isEqualTo(8);
        assertThat(cuenta("SELECT count(*) FROM asignacion_jornada a JOIN jornada j ON j.id=a.jornada_id WHERE j.jornada_colectiva_id=? AND a.vigente_hasta IS NULL", id)).isEqualTo(8);
        assertThat(jdbc.queryForObject("SELECT jornada_colectiva_id FROM jornada WHERE id=?", UUID.class, legado)).isNull();

        var lista = llamar("GET", "/api/jornadas-colectivas?desde=2026-06-01&hasta=2026-06-30&buscar=JC-OCHO-" + s, consulta, null, 200);
        assertThat(lista).hasSize(1);
        assertThat(lista.get(0).get("servicios").asLong()).isEqualTo(8);
        assertThat(lista.get(0).get("vehiculos").asLong()).isEqualTo(8);
        assertThat(lista.get(0).get("conInicio").isNull()).isTrue();
        assertThat(lista.get(0).get("conFin").isNull()).isTrue();
        assertThat(lista.get(0).get("conGps").isNull()).isTrue();
        // Consulta sin permisos de evidencia: la ejecución y el GPS son desconocidos (null), no cero.
        var detalleConsulta = llamar("GET", "/api/jornadas-colectivas/" + id, consulta, null, 200);
        assertThat(detalleConsulta.get("servicios").get(0).get("ejecucion").isNull()).isTrue();
        assertThat(detalleConsulta.get("servicios").get(0).get("muestrasGps").isNull()).isTrue();

        // Mapa del día: la jornada colectiva REAL aparece en el directorio y su selección muestra sus 8 servicios (no el legado).
        var mapa = llamar("GET", "/api/monitoreo/mapa-dia?fecha=2026-06-10&empresaId=" + empresa, planificador, null, 200);
        assertThat(mapa.get("colectivas")).anySatisfy(c -> { assertThat(c.get("id").asText()).isEqualTo(id.toString()); assertThat(c.get("servicios").asLong()).isEqualTo(8); });
        assertThat(mapa.get("jornadas")).hasSize(9);
        var seleccion = llamar("GET", "/api/monitoreo/mapa-dia?fecha=2026-06-10&jornadaColectivaId=" + id, planificador, null, 200);
        assertThat(seleccion.get("jornadas")).hasSize(8).allSatisfy(j -> assertThat(j.get("jornadaColectivaId").asText()).isEqualTo(id.toString()));

        // Reportes: 1 jornada colectiva, 9 servicios (8 + legado) y 8 vehículos distintos; sin doble conteo.
        var reporte = llamar("GET", "/api/reportes-servicio/resumen?desde=2026-06-10&hasta=2026-06-10&empresaId=" + empresa, planificador, null, 200);
        Map<String, Long> recuentos = new HashMap<>();
        for (JsonNode r : reporte.get("recuentos")) if (r.hasNonNull("cantidad")) recuentos.put(r.get("clave").asText(), r.get("cantidad").asLong());
        assertThat(recuentos).containsEntry("jornadasColectivas", 1L).containsEntry("jornadas", 9L).containsEntry("vehiculosAsignados", 8L);

        // Móvil: el conductor recibe SOLO su servicio, con los mismos identificadores y el contexto colectivo como dato adicional.
        UUID conductor = UUID.randomUUID();
        jdbc.update("INSERT INTO usuario VALUES (?,?,?,?,true,now(),now())", conductor, personas.get(0), "jc-cond-" + s, codificador.encode("clave-sintetica-JC"));
        var propias = llamar("GET", "/api/mis-jornadas", conductor, null, 200);
        assertThat(propias).hasSize(1);
        var propia = propias.get(0);
        assertThat(propia.get("asignacionJornadaId").asText()).isEqualTo(jdbc.queryForObject(
            "SELECT a.id::text FROM asignacion_jornada a JOIN jornada j ON j.id=a.jornada_id WHERE j.jornada_colectiva_id=? AND a.vinculo_persona_empresa_id=?", String.class, id, vp.get(0)));
        assertThat(propia.get("contextoOperativo").get("vehiculo").get("placa").asText()).startsWith("JC0");
        assertThat(propia.get("jornadaColectiva").get("codigo").asText()).isEqualTo("JC-OCHO-" + s);
    }

    @Test void conflictosDeRecursosYHorariosNoRegistranNada() throws Exception {
        long colectivas = cuenta("SELECT count(*) FROM jornada_colectiva"), jornadas = cuenta("SELECT count(*) FROM jornada"), asignaciones = cuenta("SELECT count(*) FROM asignacion_jornada");
        // Mismo vehículo en horarios superpuestos dentro de la jornada.
        llamar("POST", "/api/jornadas-colectivas", planificador, plan("JC-VEH-" + s, 2, i -> servicio(periodo, vv.get(0), vp.get(i), "2026-06-10T10:00:00Z", "2026-06-10T13:00:00Z")), 409);
        // Misma persona responsable superpuesta.
        llamar("POST", "/api/jornadas-colectivas", planificador, plan("JC-PER-" + s, 2, i -> servicio(periodo, vv.get(i), vp.get(0), "2026-06-10T10:00:00Z", "2026-06-10T13:00:00Z")), 409);
        // Servicio fuera del horario general.
        llamar("POST", "/api/jornadas-colectivas", planificador, plan("JC-HOR-" + s, 1, i -> servicio(periodo, vv.get(0), vp.get(0), "2026-06-10T09:00:00Z", "2026-06-10T12:00:00Z")), 400);
        // Atomicidad: el servicio 1 es válido, el 2 usa recursos de OTRA empresa en el periodo de A → 400 y nada persiste.
        var mixto = plan("JC-MIX-" + s, 2, i -> i == 0 ? servicio(periodo, vv.get(0), vp.get(0), "2026-06-10T10:00:00Z", "2026-06-10T12:00:00Z")
            : servicio(periodo, vvB, vpB, "2026-06-10T10:00:00Z", "2026-06-10T12:00:00Z"));
        llamar("POST", "/api/jornadas-colectivas", planificador, mixto, 400);
        assertThat(cuenta("SELECT count(*) FROM jornada_colectiva")).isEqualTo(colectivas);
        assertThat(cuenta("SELECT count(*) FROM jornada")).isEqualTo(jornadas);
        assertThat(cuenta("SELECT count(*) FROM asignacion_jornada")).isEqualTo(asignaciones);
        // Superposición con un servicio ya asignado de otra jornada colectiva; los horarios contiguos sí se admiten.
        llamar("POST", "/api/jornadas-colectivas", planificador, plan("JC-1-" + s, 1, i -> servicio(periodo, vv.get(0), vp.get(0), "2026-06-10T10:00:00Z", "2026-06-10T12:00:00Z")), 201);
        llamar("POST", "/api/jornadas-colectivas", planificador, plan("JC-2-" + s, 1, i -> servicio(periodo, vv.get(0), vp.get(1), "2026-06-10T11:00:00Z", "2026-06-10T13:00:00Z")), 409);
        llamar("POST", "/api/jornadas-colectivas", planificador, plan("JC-3-" + s, 1, i -> servicio(periodo, vv.get(0), vp.get(0), "2026-06-10T12:00:00Z", "2026-06-10T14:00:00Z")), 201);
        // Código operativo único (sin distinguir mayúsculas).
        llamar("POST", "/api/jornadas-colectivas", planificador, plan("jc-1-" + s, 1, i -> servicio(periodo, vv.get(5), vp.get(5), "2026-06-10T10:00:00Z", "2026-06-10T11:00:00Z")), 409);
    }

    @Test void reprogramacionConservaPertenenciaYLaMembresiaEsInmutable() throws Exception {
        var creada = llamar("POST", "/api/jornadas-colectivas", planificador, plan("JC-REP-" + s, 1, i -> servicio(periodo, vv.get(2), vp.get(2), "2026-06-10T10:00:00Z", "2026-06-10T12:00:00Z")), 201);
        UUID id = UUID.fromString(creada.get("id").asText()), original = UUID.fromString(creada.get("servicios").get(0).get("jornadaId").asText());
        // Sucesora registrada por cualquier vía de reprogramación: hereda la jornada colectiva sin copiar recursos.
        UUID sucesora = UUID.randomUUID();
        jdbc.update("UPDATE jornada SET vigente=false WHERE id=?", original);
        jdbc.update("INSERT INTO jornada VALUES (?,?,?,'2026-06-10T13:00:00Z',NULL,?,'Reprogramación sintética',true,now(),now())", sucesora, periodo, version, original);
        assertThat(jdbc.queryForObject("SELECT jornada_colectiva_id FROM jornada WHERE id=?", UUID.class, sucesora)).isEqualTo(id);
        assertThat(cuenta("SELECT count(*) FROM asignacion_jornada WHERE jornada_id=?", sucesora)).isZero();
        var detalle = llamar("GET", "/api/jornadas-colectivas/" + id, planificador, null, 200);
        assertThat(detalle.get("servicios")).hasSize(2);
        assertThat(detalle.get("vehiculos").asLong()).as("la sustituida no cuenta; la sucesora no tiene vehículo").isZero();
        assertThatThrownBy(() -> jdbc.update("UPDATE jornada SET jornada_colectiva_id=NULL WHERE id=?", original)).hasMessageContaining("histórica");
    }

    @Test void autorizacionMunicipalYAislamientoEmpresarial() throws Exception {
        llamar("POST", "/api/jornadas-colectivas", consulta, ocho("JC-C-" + s), 403);
        llamar("POST", "/api/jornadas-colectivas", soloProgramar, ocho("JC-P-" + s), 403);
        llamar("GET", "/api/jornadas-colectivas", operador, null, 403);
        var creada = llamar("POST", "/api/jornadas-colectivas", planificador, ocho("JC-AIS-" + s), 201);
        llamar("GET", "/api/jornadas-colectivas/" + creada.get("id").asText(), operador, null, 403);
        // Filtro por empresa: la jornada de A no aparece al filtrar por B.
        assertThat(llamar("GET", "/api/jornadas-colectivas?desde=2026-06-01&hasta=2026-06-30&empresaId=" + empresaB, consulta, null, 200)).isEmpty();
        // La cuenta de empresa conserva su vista de servicios por periodo, sin cabeceras ni servicios ajenos.
        llamar("GET", "/api/monitoreo/mapa-dia?fecha=2026-06-10", operador, null, 403);
    }
    @Test void coordinaEmpresasSinDelegarAccesoYRevocaConJwtVigente() throws Exception {
        var mixta = plan("JC-DOS-" + s, 2, i -> i == 0
            ? servicio(periodo, vv.get(0), vp.get(0), "2026-06-10T10:00:00Z", "2026-06-10T12:00:00Z")
            : servicio(periodoB, vvB, vpB, "2026-06-10T10:00:00Z", "2026-06-10T12:00:00Z"));
        var creada = llamar("POST", "/api/jornadas-colectivas", planificador, mixta, 201);
        assertThat(creada.get("servicios")).hasSize(2);
        assertThat(creada.get("vehiculos").asLong()).isEqualTo(2);
        llamar("GET", "/api/jornadas-colectivas/" + creada.get("id").asText(), operador, null, 403);
        String jwt = token(consulta);
        assertThat(mvc.perform(get("/api/jornadas-colectivas").header("Authorization", "Bearer " + jwt)).andReturn().getResponse().getStatus()).isEqualTo(200);
        jdbc.update("UPDATE concesion_permiso SET revocado_en=now(),revocado_por_local='prueba',motivo_revocacion='Revocacion sintetica' WHERE usuario_id=? AND permiso='JORNADAS_CONSULTAR'", consulta);
        assertThat(mvc.perform(get("/api/jornadas-colectivas").header("Authorization", "Bearer " + jwt)).andReturn().getResponse().getStatus()).isEqualTo(403);
    }
    @Test void fechaBoliviaYCruceDeMedianocheConservanLaUnidadOperativa() throws Exception {
        var nocturna = plan("JC-NOC-" + s, 1, i -> servicio(periodo, vv.get(0), vp.get(0), "2026-06-11T03:30:00Z", "2026-06-11T05:00:00Z"));
        nocturna.put("inicioGeneral", "2026-06-11T03:00:00Z");
        nocturna.put("finGeneral", "2026-06-11T06:00:00Z");
        var creada = llamar("POST", "/api/jornadas-colectivas", planificador, nocturna, 201);
        var mapa = llamar("GET", "/api/monitoreo/mapa-dia?fecha=2026-06-10&jornadaColectivaId=" + creada.get("id").asText(), planificador, null, 200);
        assertThat(mapa.get("jornadas")).hasSize(1);
        nocturna.put("codigo", "JC-FECHA-" + s);
        nocturna.put("fechaOperativa", "2026-06-11");
        llamar("POST", "/api/jornadas-colectivas", planificador, nocturna, 400);
    }

    @Test void revierteCabeceraPrimerServicioYAsignacionSiElSegundoFallaEnPersistencia() throws Exception {
        // Fallo tardío controlado exclusivamente en el clúster efímero. El backend sigue usando su rol real de ejecución.
        var pg = bo.gob.warnes.gamw.residuos.shared.config.PostgresV8Aislado.obtener();
        var migrador = new JdbcTemplate(new org.springframework.jdbc.datasource.DriverManagerDataSource(pg.urlLimpia(), pg.usuario(), pg.clave()));
        String restriccion = "prueba_rollback_colectiva_" + s;
        long grupos = cuenta("SELECT count(*) FROM jornada_colectiva"), servicios = cuenta("SELECT count(*) FROM jornada"), asignaciones = cuenta("SELECT count(*) FROM asignacion_jornada");
        migrador.execute("ALTER TABLE jornada ADD CONSTRAINT " + restriccion + " CHECK (periodo_servicio_id <> '" + periodoB + "'::uuid OR jornada_colectiva_id IS NULL)");
        try {
            var mixta = plan("JC-ROLLBACK-" + s, 2, i -> i == 0
                ? servicio(periodo, vv.get(0), vp.get(0), "2026-06-10T10:00:00Z", "2026-06-10T12:00:00Z")
                : servicio(periodoB, vvB, vpB, "2026-06-10T10:00:00Z", "2026-06-10T12:00:00Z"));
            llamar("POST", "/api/jornadas-colectivas", planificador, mixta, 409);
            assertThat(cuenta("SELECT count(*) FROM jornada_colectiva")).isEqualTo(grupos);
            assertThat(cuenta("SELECT count(*) FROM jornada")).isEqualTo(servicios);
            assertThat(cuenta("SELECT count(*) FROM asignacion_jornada")).isEqualTo(asignaciones);
        } finally { migrador.execute("ALTER TABLE jornada DROP CONSTRAINT " + restriccion); }
    }

}
