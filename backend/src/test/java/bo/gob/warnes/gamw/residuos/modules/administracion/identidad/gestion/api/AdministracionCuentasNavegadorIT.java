package bo.gob.warnes.gamw.residuos.modules.administracion.identidad.gestion.api;

import bo.gob.warnes.gamw.residuos.shared.config.IntegracionPostgresV8;
import java.net.*;
import java.net.http.*;
import java.nio.charset.StandardCharsets;
import java.nio.file.Path;
import java.time.Duration;
import java.util.*;
import java.util.concurrent.TimeUnit;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.Timeout;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import tools.jackson.databind.ObjectMapper;
import static org.assertj.core.api.Assertions.assertThat;

/**
 * CU-02 con navegador real + REST real + PostgreSQL aislado y JWT: cambio de nombre (409 real, 503 simulado en la red del navegador),
 * desactivación que invalida la sesión abierta de la cuenta en otro contexto del navegador, y lectura sin administración. Provisión deshabilitada.
 */
@SpringBootTest(webEnvironment=SpringBootTest.WebEnvironment.RANDOM_PORT,properties={
        "spring.config.import=","server.address=127.0.0.1","debug=false","logging.level.root=ERROR"})
class AdministracionCuentasNavegadorIT extends IntegracionPostgresV8 {
    @Autowired JdbcTemplate jdbc;
    @Autowired PasswordEncoder codificador;
    @Autowired ObjectMapper json;
    @Value("${local.server.port}") int puerto;
    private final HttpClient http=HttpClient.newBuilder().version(HttpClient.Version.HTTP_1_1).connectTimeout(Duration.ofSeconds(5)).build();
    private final String clave=UUID.randomUUID().toString(),sufijo=UUID.randomUUID().toString().substring(0,8);

    private UUID usuario(String nombre,String... permisos) {
        UUID id=UUID.randomUUID(),persona=UUID.randomUUID();
        jdbc.update("INSERT INTO persona_natural VALUES (?,?,?,NULL,NULL,NULL,true,now(),now())",persona,"ADN-"+persona,"Persona "+nombre);
        jdbc.update("INSERT INTO usuario VALUES (?,?,?,?,true,now(),now())",id,persona,nombre,codificador.encode(clave));
        for(String p:permisos) jdbc.update("INSERT INTO concesion_permiso(id,usuario_id,permiso,alcance,operador_local,motivo) VALUES (?,?,?,'MUNICIPAL_GAMW','prueba-sintetica','fixture sintético')",UUID.randomUUID(),id,p);
        return id;
    }

    @Test @Timeout(value=6,unit=TimeUnit.MINUTES)
    void renombraYDesactivaUnaCuentaEnElNavegadorYLaSesionAbiertaPierdeAcceso() throws Exception {
        String gestor="ad-gestor-"+sufijo,lector="ad-lector-"+sufijo,objetivo="ad-objetivo-"+sufijo,duplicado="ad-ocupado-"+sufijo,nuevo="ad-renombrada-"+sufijo;
        UUID gestorId=usuario(gestor,"USUARIOS_CONSULTAR","USUARIOS_GESTIONAR");
        usuario(lector,"USUARIOS_CONSULTAR");
        UUID objetivoId=usuario(objetivo,"RECLAMO_CONSULTAR");
        usuario(duplicado);
        var antes=jdbc.queryForMap("SELECT id,persona_natural_id,contrasena_hash,creado_en FROM usuario WHERE id=?",objetivoId);

        int web;
        try(var disponible=new ServerSocket(0,1,InetAddress.getByName("127.0.0.1"))) { web=disponible.getLocalPort(); }
        Path directorio=Path.of("..","apps","web").toAbsolutePath().normalize();
        var vite=new ProcessBuilder("node","node_modules/vite/bin/vite.js","--host","127.0.0.1","--port",Integer.toString(web),"--strictPort")
                .directory(directorio.toFile()).redirectErrorStream(true).redirectOutput(ProcessBuilder.Redirect.DISCARD);
        vite.environment().put("GAMW_WEB_INTEGRACION","true");
        vite.environment().put("VITE_API_BASE_URL","/api");
        vite.environment().put("VITE_MAP_STYLE_URL","data:application/json,%7B%22version%22%3A8%2C%22sources%22%3A%7B%7D%2C%22layers%22%3A%5B%5D%7D");
        vite.environment().put("BACKEND_PROXY_TARGET","http://127.0.0.1:"+puerto);
        Process servidor=vite.start();
        try {
            long limite=System.nanoTime()+Duration.ofSeconds(25).toNanos(); boolean listo=false;
            while(System.nanoTime()<limite && servidor.isAlive()) {
                try {
                    var h=http.send(HttpRequest.newBuilder(URI.create("http://127.0.0.1:"+web+"/acceso")).header("Accept","text/html").timeout(Duration.ofSeconds(1)).GET().build(),HttpResponse.BodyHandlers.discarding());
                    if(h.statusCode()==200) { listo=true; break; }
                } catch(java.io.IOException error) { /* arranque del proceso propio */ }
                Thread.sleep(100);
            }
            assertThat(listo).as("Vite nuevo en puerto aislado").isTrue();
            var payload=new LinkedHashMap<String,Object>();
            payload.put("clave",clave); payload.put("gestor",gestor); payload.put("lector",lector); payload.put("objetivo",objetivo);
            payload.put("objetivoId",objetivoId.toString()); payload.put("duplicado",duplicado); payload.put("nuevo",nuevo);
            var prueba=new ProcessBuilder("node","--test","e2e/flujo-administracion-cuentas.test.mjs").directory(directorio.toFile()).redirectErrorStream(true);
            var env=prueba.environment();
            env.put("GAMW_WEB_INTEGRACION","true"); env.put("GAMW_WEB_TEST_BASE","http://127.0.0.1:"+web); env.put("GAMW_WEB_TEST_DATOS",json.writeValueAsString(payload));
            Process proceso=prueba.start();
            var salida=new java.io.ByteArrayOutputStream();
            var lectorSalida=Thread.ofVirtual().start(() -> { try { proceso.getInputStream().transferTo(salida); } catch(java.io.IOException error) { /* validar exit code */ } });
            try {
                assertThat(proceso.waitFor(180,TimeUnit.SECONDS)).as("Tiempo del E2E web").isTrue();
                lectorSalida.join(1000);
                String diagnostico=salida.toString(StandardCharsets.UTF_8).replace(clave,"[REDACTADO]");
                assertThat(proceso.exitValue()).as("E2E administración de cuentas: %s",diagnostico).isZero();
            } finally { proceso.descendants().forEach(ProcessHandle::destroy); proceso.destroy(); }
        } finally {
            servidor.descendants().forEach(ProcessHandle::destroy); servidor.destroy();
        }
        // ---------- Estado persistido ----------
        var fila=jdbc.queryForMap("SELECT nombre_usuario,activo FROM usuario WHERE id=?",objetivoId);
        assertThat(fila).containsEntry("nombre_usuario",nuevo).containsEntry("activo",false);
        assertThat(jdbc.queryForMap("SELECT id,persona_natural_id,contrasena_hash,creado_en FROM usuario WHERE id=?",objetivoId)).as("identidad, persona y credencial conservadas").isEqualTo(antes);
        var tipos=jdbc.queryForList("SELECT tipo FROM actuacion_administrativa WHERE usuario_objetivo_id=? AND actor_usuario_id=? ORDER BY registrada_en",String.class,objetivoId,gestorId);
        assertThat(tipos).as("409 y 503 no auditan; un cambio de nombre y una baja").containsExactly("CUENTA_ACTUALIZAR","CUENTA_DESACTIVAR");
        assertThat(jdbc.queryForObject("SELECT count(*) FROM usuario WHERE nombre_usuario=?",Integer.class,duplicado)).isEqualTo(1);
    }
}
