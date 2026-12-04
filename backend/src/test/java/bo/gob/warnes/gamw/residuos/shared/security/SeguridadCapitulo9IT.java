package bo.gob.warnes.gamw.residuos.shared.security;

import bo.gob.warnes.gamw.residuos.modules.historial.api.ReportesServicioIT;
import bo.gob.warnes.gamw.residuos.shared.config.IntegracionPostgresV8;
import java.nio.charset.StandardCharsets;
import java.nio.file.*;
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
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.*;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import tools.jackson.databind.ObjectMapper;
import static org.assertj.core.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;

/**
 * Capítulo 9.3.3 · Procedimientos PV-02..PV-11 ejecutados contra la aplicación real (Spring + JWT + PostgreSQL aislado).
 * Cada comprobación se registra en target/capitulo9/seguridad.jsonl (solicitud, esperado, obtenido) como evidencia; ningún dato
 * persistente de QA/DEMO se toca. Una comprobación fallida es un hallazgo y hace fallar la prueba.
 */
@SpringBootTest(properties = "spring.config.import=")
@AutoConfigureMockMvc
@TestMethodOrder(MethodOrderer.MethodName.class)
class SeguridadCapitulo9IT extends IntegracionPostgresV8 {
    static final String CLAVE = "clave-sintetica-PV9";
    @Autowired MockMvc mvc;
    @Autowired ObjectMapper json;
    @Autowired JdbcTemplate jdbc;
    @Autowired PasswordEncoder codificador;
    @Autowired EmisorTokensJwt emisor;
    @Autowired JwtEncoder jwt;
    ReportesServicioIT.Fixture a, b;
    final List<String> fallos = new ArrayList<>();

    @BeforeEach void preparar() { a = ReportesServicioIT.sembrar(jdbc, codificador, CLAVE); b = ReportesServicioIT.sembrar(jdbc, codificador, CLAVE); fallos.clear(); }
    @AfterEach void verificar() { assertThat(fallos).as("Controles de seguridad incumplidos").isEmpty(); }

    private String token(UUID usuario) { return emisor.emitir(usuario, persona(usuario), nombre(usuario)).token(); }
    private UUID persona(UUID u) { return jdbc.queryForObject("SELECT persona_natural_id FROM usuario WHERE id=?", UUID.class, u); }
    private String nombre(UUID u) { return jdbc.queryForObject("SELECT nombre_usuario FROM usuario WHERE id=?", String.class, u); }
    private UUID jornada(ReportesServicioIT.Fixture f) { return jdbc.queryForObject("SELECT id FROM jornada WHERE periodo_servicio_id=? AND inicio_programado=?", UUID.class, f.periodo(), Timestamp.from(Instant.parse("2026-03-10T12:00:00Z"))); }

    /** Ejecuta, registra y compara el estado HTTP; devuelve la respuesta para inspecciones adicionales. */
    private org.springframework.mock.web.MockHttpServletResponse probar(String pv, String descripcion, MockHttpServletRequestBuilder peticion, String bearer, Set<Integer> esperados) throws Exception {
        if (bearer != null) peticion.header("Authorization", "Bearer " + bearer);
        var r = mvc.perform(peticion).andReturn();
        var resp = r.getResponse();
        boolean ok = esperados.contains(resp.getStatus());
        registrar(pv, descripcion, r.getRequest().getMethod() + " " + r.getRequest().getRequestURI() + (r.getRequest().getQueryString() == null ? "" : "?" + r.getRequest().getQueryString()),
            "HTTP " + esperados, "HTTP " + resp.getStatus(), ok);
        return resp;
    }
    private void comprobar(String pv, String descripcion, String objeto, String esperado, String obtenido, boolean ok) throws Exception { registrar(pv, descripcion, objeto, esperado, obtenido, ok); }
    private void registrar(String pv, String descripcion, String objeto, String esperado, String obtenido, boolean ok) throws Exception {
        var linea = new LinkedHashMap<String, Object>();
        linea.put("pv", pv); linea.put("instante", Instant.now().toString()); linea.put("descripcion", descripcion); linea.put("objeto", objeto);
        linea.put("esperado", esperado); linea.put("obtenido", obtenido); linea.put("resultado", ok ? "PASS" : "FAIL");
        var ruta = Path.of("target", "capitulo9", "seguridad.jsonl");
        Files.createDirectories(ruta.getParent());
        Files.writeString(ruta, json.writeValueAsString(linea) + System.lineSeparator(), StandardCharsets.UTF_8, StandardOpenOption.CREATE, StandardOpenOption.APPEND);
        if (!ok) fallos.add(pv + ": " + descripcion + " → " + obtenido);
    }

    @Test void pv02SinAutenticacion() throws Exception {
        for (var url : List.of("/api/jornadas", "/api/jornadas-colectivas", "/api/monitoreo/mapa-dia?fecha=2026-03-10", "/api/reportes-servicio/resumen?desde=2026-03-01&hasta=2026-03-31",
                "/api/historial-servicio/jornadas", "/api/mis-jornadas", "/api/monitoreo/jornadas", "/api/reclamos-institucionales", "/api/vehiculos", "/api/personas"))
            probar("PV-02", "Consulta protegida sin credencial", get(url), null, Set.of(401));
        probar("PV-02", "Escritura sin credencial", post("/api/jornadas-colectivas").contentType(MediaType.APPLICATION_JSON).content("{}"), null, Set.of(401, 403));
    }

    @Test void pv03JwtInvalidoModificadoExpiradoYRevocado() throws Exception {
        var valido = token(a.completo());
        probar("PV-03", "Control: token válido", get("/api/jornadas-colectivas"), valido, Set.of(200));
        probar("PV-03", "Token malformado", get("/api/jornadas-colectivas"), "no-es-un-jwt", Set.of(401));
        var partes = valido.split("\\.");
        var firma = partes[2].toCharArray(); firma[5] = firma[5] == 'A' ? 'B' : 'A';
        probar("PV-03", "Firma alterada", get("/api/jornadas-colectivas"), partes[0] + "." + partes[1] + "." + new String(firma), Set.of(401));
        // Carga útil alterada (otro usuario) conservando la firma original.
        var carga = new String(Base64.getUrlDecoder().decode(partes[1]), StandardCharsets.UTF_8).replace(a.completo().toString(), a.basico().toString());
        probar("PV-03", "Carga útil alterada (suplantación)", get("/api/jornadas-colectivas"), partes[0] + "." + Base64.getUrlEncoder().withoutPadding().encodeToString(carga.getBytes(StandardCharsets.UTF_8)) + "." + partes[2], Set.of(401));
        var none = Base64.getUrlEncoder().withoutPadding().encodeToString("{\"alg\":\"none\"}".getBytes(StandardCharsets.UTF_8));
        probar("PV-03", "Algoritmo none", get("/api/jornadas-colectivas"), none + "." + partes[1] + ".", Set.of(401));
        var ahora = Instant.now();
        var expirado = jwt.encode(JwtEncoderParameters.from(JwsHeader.with(MacAlgorithm.HS256).build(), JwtClaimsSet.builder()
            .issuer(new String(Base64.getUrlDecoder().decode(partes[1]), StandardCharsets.UTF_8).replaceAll(".*\"iss\":\"([^\"]+)\".*", "$1"))
            .subject(a.completo().toString()).issuedAt(ahora.minusSeconds(7200)).expiresAt(ahora.minusSeconds(3600))
            .claim(EmisorTokensJwt.CLAIM_USUARIO_ID, a.completo().toString()).claim(EmisorTokensJwt.CLAIM_PERSONA_NATURAL_ID, persona(a.completo()).toString())
            .claim(EmisorTokensJwt.CLAIM_NOMBRE_USUARIO, nombre(a.completo())).build())).getTokenValue();
        probar("PV-03", "Token expirado (firma válida)", get("/api/jornadas-colectivas"), expirado, Set.of(401));
        // Revocación: sesión real por /login y cierre explícito; el mismo token deja de servir.
        var login = mvc.perform(post("/api/autenticacion/login").contentType(MediaType.APPLICATION_JSON)
            .content(json.writeValueAsString(Map.of("nombreUsuario", nombre(a.completo()), "contrasena", CLAVE)))).andReturn().getResponse();
        comprobar("PV-03", "Ingreso real para obtener sesión revocable", "POST /api/autenticacion/login", "HTTP 200", "HTTP " + login.getStatus(), login.getStatus() == 200);
        var sesion = json.readTree(login.getContentAsString()).get("tokenAcceso").asText();
        probar("PV-03", "Sesión vigente antes del cierre", get("/api/jornadas-colectivas"), sesion, Set.of(200));
        probar("PV-03", "Cierre de sesión", post("/api/autenticacion/cierre"), sesion, Set.of(200, 204));
        probar("PV-03", "Token revocado tras cierre", get("/api/jornadas-colectivas"), sesion, Set.of(401));
        // HAL-01 (V30): la revocación es por token; otra sesión del mismo usuario (p. ej. el móvil) sigue vigente.
        var otra = json.readTree(mvc.perform(post("/api/autenticacion/login").contentType(MediaType.APPLICATION_JSON)
            .content(json.writeValueAsString(Map.of("nombreUsuario", nombre(a.completo()), "contrasena", CLAVE)))).andReturn().getResponse().getContentAsString()).get("tokenAcceso").asText();
        probar("PV-03", "Otra sesión del mismo usuario tras el cierre", get("/api/jornadas-colectivas"), otra, Set.of(200));
        probar("PV-03", "Token revocado sigue rechazado tras nuevo ingreso", get("/api/jornadas-colectivas"), sesion, Set.of(401));
        // Revocación de permiso con JWT vigente: el servidor reevalúa la concesión en cada solicitud.
        var basico = token(a.basico());
        probar("PV-03", "Permiso vigente", get("/api/jornadas"), basico, Set.of(200));
        jdbc.update("UPDATE concesion_permiso SET revocado_en=now(),revocado_por_local='prueba-capitulo9',motivo_revocacion='PV-03' WHERE usuario_id=? AND permiso='JORNADAS_CONSULTAR'", a.basico());
        probar("PV-03", "Permiso revocado con JWT vigente", get("/api/jornadas"), basico, Set.of(403));
    }

    @Test void pv04EscaladaDePrivilegios() throws Exception {
        var basico = token(a.basico()); var operador = token(a.operador()); var sinPermiso = token(a.sinPermiso());
        probar("PV-04", "Lector intenta programar jornada colectiva", post("/api/jornadas-colectivas").contentType(MediaType.APPLICATION_JSON).content("{\"codigo\":\"X\"}"), basico, Set.of(403));
        probar("PV-04", "Lector intenta reasignar recursos", post("/api/jornadas/" + jornada(a) + "/asignaciones").contentType(MediaType.APPLICATION_JSON).content("{}"), basico, Set.of(403));
        probar("PV-04", "Cuenta de empresa intenta vista municipal (mapa)", get("/api/monitoreo/mapa-dia?fecha=2026-03-10"), operador, Set.of(403));
        probar("PV-04", "Cuenta de empresa intenta jornadas colectivas", get("/api/jornadas-colectivas"), operador, Set.of(403));
        probar("PV-04", "Cuenta sin permiso de historial", get("/api/historial-servicio/jornadas"), sinPermiso, Set.of(403));
        probar("PV-04", "Lector intenta administrar cuentas", get("/api/administracion/identidad/usuarios"), basico, Set.of(403));
        probar("PV-04", "Reprogramación municipal bloqueada (solo empresa con periodo)", post("/api/jornadas/" + jornada(a) + "/reprogramaciones").contentType(MediaType.APPLICATION_JSON).content("{}"), token(a.completo()), Set.of(403));
    }

    @Test void pv05AccesoEntreEmpresasIdor() throws Exception {
        var operadorA = token(a.operador());
        UUID jornadaB = jornada(b);
        probar("PV-05", "Control: detalle de jornada propia", get("/api/empresa/jornadas/" + jornada(a)), operadorA, Set.of(200));
        probar("PV-05", "IDOR: detalle de jornada de otra empresa", get("/api/empresa/jornadas/" + jornadaB), operadorA, Set.of(403, 404));
        probar("PV-05", "IDOR: recursos de jornada de otra empresa", get("/api/empresa/jornadas/" + jornadaB + "/recursos"), operadorA, Set.of(403, 404));
        probar("PV-05", "IDOR: asignar en jornada de otra empresa", post("/api/empresa/jornadas/" + jornadaB + "/asignaciones").contentType(MediaType.APPLICATION_JSON).content("{}"), operadorA, Set.of(400, 403, 404));
        probar("PV-05", "IDOR: trayectoria de otra empresa por ámbito empresarial", get("/api/empresa/jornadas/" + jornadaB + "/trayectoria"), operadorA, Set.of(403, 404));
        var lista = probar("PV-05", "Listado empresarial solo del periodo concedido", get("/api/empresa/jornadas"), operadorA, Set.of(200));
        comprobar("PV-05", "El listado no contiene jornadas de la otra empresa", "GET /api/empresa/jornadas", "sin " + jornadaB, lista.getContentAsString().contains(jornadaB.toString()) ? "contiene" : "no contiene",
            !lista.getContentAsString().contains(jornadaB.toString()));
    }

    @Test void pv06InyeccionSql() throws Exception {
        var t = token(a.completo());
        long jornadas = jdbc.queryForObject("SELECT count(*) FROM jornada", Long.class);
        var r = probar("PV-06", "Búsqueda con carga SQL clásica", get("/api/jornadas-colectivas").param("buscar", "' OR 1=1 --"), t, Set.of(200));
        comprobar("PV-06", "La carga se trata como texto (sin filas extra)", "buscar=' OR 1=1 --", "[]", r.getContentAsString(), "[]".equals(r.getContentAsString().strip()));
        probar("PV-06", "Identificador con carga SQL", get("/api/historial-servicio/jornadas").param("jornadaId", "1' OR '1'='1"), t, Set.of(400));
        probar("PV-06", "Filtro de empresa con carga SQL", get("/api/reportes-servicio/resumen").param("desde", "2026-03-01").param("hasta", "2026-03-31").param("empresaId", "x'; DROP TABLE jornada; --"), t, Set.of(400));
        probar("PV-06", "Ingreso con carga SQL en usuario", post("/api/autenticacion/login").contentType(MediaType.APPLICATION_JSON).content("{\"nombreUsuario\":\"' OR '1'='1\",\"contrasena\":\"' OR '1'='1\"}"), null, Set.of(400, 401));
        comprobar("PV-06", "Integridad posterior: tabla jornada intacta", "SELECT count(*) FROM jornada", String.valueOf(jornadas), String.valueOf(jdbc.queryForObject("SELECT count(*) FROM jornada", Long.class)),
            jornadas == jdbc.queryForObject("SELECT count(*) FROM jornada", Long.class));
    }

    @Test void pv07XssAlmacenado() throws Exception {
        var t = token(a.completo());
        var carga = "<script>alert('xss')</script><img src=x onerror=alert(1)>";
        var r = probar("PV-07", "Búsqueda reflejada con carga XSS", get("/api/jornadas-colectivas").param("buscar", carga), t, Set.of(200));
        comprobar("PV-07", "Respuesta JSON (no HTML ejecutable)", "Content-Type", "application/json", String.valueOf(r.getContentType()), String.valueOf(r.getContentType()).startsWith("application/json"));
        comprobar("PV-07", "La carga no se refleja", "cuerpo", "sin <script>", r.getContentAsString().contains("<script>") ? "reflejada" : "no reflejada", !r.getContentAsString().contains("<script>"));
        comprobar("PV-07", "Cabecera nosniff", "X-Content-Type-Options", "nosniff", String.valueOf(r.getHeader("X-Content-Type-Options")), "nosniff".equals(r.getHeader("X-Content-Type-Options")));
    }

    @Test void pv08ExposicionDeInformacionSensible() throws Exception {
        var login = mvc.perform(post("/api/autenticacion/login").contentType(MediaType.APPLICATION_JSON)
            .content(json.writeValueAsString(Map.of("nombreUsuario", nombre(a.completo()), "contrasena", CLAVE)))).andReturn().getResponse().getContentAsString();
        comprobar("PV-08", "El ingreso no devuelve hash ni contraseña", "POST /api/autenticacion/login", "sin hash/contraseña", login.matches("(?s).*(\\$2[aby]\\$|contrasena\"|hash).*") ? "expuesto" : "no expuesto",
            !login.matches("(?s).*(\\$2[aby]\\$|contrasena\"|hash).*"));
        var fallo = mvc.perform(post("/api/autenticacion/login").contentType(MediaType.APPLICATION_JSON).content("{\"nombreUsuario\":\"" + nombre(a.completo()) + "\",\"contrasena\":\"incorrecta\"}")).andReturn().getResponse();
        var noExiste = mvc.perform(post("/api/autenticacion/login").contentType(MediaType.APPLICATION_JSON).content("{\"nombreUsuario\":\"no-existe-" + UUID.randomUUID() + "\",\"contrasena\":\"x\"}")).andReturn().getResponse();
        comprobar("PV-08", "Sin enumeración de usuarios (misma respuesta)", "login usuario existente vs inexistente", "mismo estado y mensaje",
            fallo.getStatus() + " / " + noExiste.getStatus(), fallo.getStatus() == noExiste.getStatus() && fallo.getContentAsString().equals(noExiste.getContentAsString()));
        var error = probar("PV-08", "Error de validación", get("/api/reportes-servicio/resumen").param("desde", "no-fecha"), token(a.completo()), Set.of(400));
        comprobar("PV-08", "El error no expone trazas internas", "cuerpo de error", "sin stack trace ni SQL", error.getContentAsString().matches("(?s).*(Exception|at bo\\.gob|SELECT |org\\.postgresql).*") ? "expuesto" : "no expuesto",
            !error.getContentAsString().matches("(?s).*(Exception|at bo\\.gob|SELECT |org\\.postgresql).*"));
        for (var url : List.of("/actuator/env", "/actuator/heapdump", "/v3/api-docs", "/api/technical/env"))
            probar("PV-08", "Endpoint técnico no expuesto", get(url), null, Set.of(401, 403, 404));
        var salud = probar("PV-08", "Salud técnica pública mínima", get("/api/technical/health"), null, Set.of(200));
        comprobar("PV-08", "La salud no expone configuración", "GET /api/technical/health", "sin credenciales/URL de BD", salud.getContentAsString().matches("(?s).*(jdbc:|password|secret).*") ? "expuesta" : "no expuesta",
            !salud.getContentAsString().matches("(?s).*(jdbc:|password|secret).*"));
    }

    @Test void pv09ModificacionNoAutorizadaDeHistoria() throws Exception {
        var t = token(a.completo()); var j = jornada(a);
        probar("PV-09", "Edición directa de jornada por API", put("/api/jornadas/" + j).contentType(MediaType.APPLICATION_JSON).content("{}"), t, Set.of(403, 404, 405));
        probar("PV-09", "Borrado de jornada por API", delete("/api/jornadas/" + j), t, Set.of(403, 404, 405));
        probar("PV-09", "Borrado de asignación por API", delete("/api/jornadas/" + j + "/asignaciones"), t, Set.of(403, 404, 405));
        for (var sql : List.of("UPDATE jornada SET inicio_programado=inicio_programado+interval '1 hour' WHERE id='" + j + "'",
                "DELETE FROM asignacion_jornada WHERE jornada_id='" + j + "'", "DELETE FROM jornada WHERE id='" + j + "'",
                "UPDATE posicion_gps SET capturado_en=now() WHERE jornada_id='" + j + "'", "DELETE FROM posicion_gps WHERE jornada_id='" + j + "'")) {
            String obtenido;
            try { jdbc.update(sql); obtenido = "aceptado"; } catch (Exception e) { obtenido = "rechazado por la base de datos"; }
            comprobar("PV-09", "Alteración directa en base de datos", sql.replace(j.toString(), "<jornada>"), "rechazado por la base de datos", obtenido, obtenido.startsWith("rechazado"));
        }
    }

    @Test void pv11CorsYCabecerasDeSeguridad() throws Exception {
        var pre = mvc.perform(options("/api/jornadas-colectivas").header("Origin", "https://atacante.example").header("Access-Control-Request-Method", "GET")).andReturn().getResponse();
        comprobar("PV-11", "CORS: origen no autorizado sin permiso", "OPTIONS Origin=https://atacante.example", "sin Access-Control-Allow-Origin",
            String.valueOf(pre.getHeader("Access-Control-Allow-Origin")), pre.getHeader("Access-Control-Allow-Origin") == null);
        var r = probar("PV-11", "Respuesta autenticada", get("/api/jornadas-colectivas").header("Origin", "https://atacante.example"), token(a.completo()), Set.of(200, 403));
        comprobar("PV-11", "CORS en solicitud simple", "Access-Control-Allow-Origin", "ausente", String.valueOf(r.getHeader("Access-Control-Allow-Origin")), r.getHeader("Access-Control-Allow-Origin") == null);
        var api = probar("PV-11", "Cabeceras en API autenticada", get("/api/jornadas"), token(a.completo()), Set.of(200));
        for (var c : List.of("X-Content-Type-Options", "X-Frame-Options", "Cache-Control"))
            comprobar("PV-11", "Cabecera " + c, "GET /api/jornadas", "presente", String.valueOf(api.getHeader(c)), api.getHeader(c) != null);
        comprobar("PV-11", "Cache-Control no-store en datos autenticados", "GET /api/jornadas", "no-store", String.valueOf(api.getHeader("Cache-Control")),
            String.valueOf(api.getHeader("Cache-Control")).contains("no-store"));
    }
}
