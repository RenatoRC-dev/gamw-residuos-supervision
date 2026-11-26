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
 * CU-03 con navegador real + REST real + PostgreSQL aislado y JWT: otorgamiento y revocación de permisos técnicos explícitos dentro de
 * facultades de delegación SINTÉTICAS (solo esta prueba), 409 real, 503 simulado en la red del navegador y efecto inmediato sobre la
 * sesión abierta de la cuenta objetivo. Sin catálogo de roles ni política de delegación (D1/PENDING-12).
 */
@SpringBootTest(webEnvironment=SpringBootTest.WebEnvironment.RANDOM_PORT,properties={
        "spring.config.import=","server.address=127.0.0.1","debug=false","logging.level.root=ERROR"})
class PermisosAdministracionNavegadorIT extends IntegracionPostgresV8 {
    @Autowired JdbcTemplate jdbc;
    @Autowired PasswordEncoder codificador;
    @Autowired ObjectMapper json;
    @Value("${local.server.port}") int puerto;
    private final HttpClient http=HttpClient.newBuilder().version(HttpClient.Version.HTTP_1_1).connectTimeout(Duration.ofSeconds(5)).build();
    private final String clave=UUID.randomUUID().toString(),sufijo=UUID.randomUUID().toString().substring(0,8);

    private UUID usuario(String nombre,String... permisos) {
        UUID id=UUID.randomUUID(),persona=UUID.randomUUID();
        jdbc.update("INSERT INTO persona_natural VALUES (?,?,?,NULL,NULL,NULL,true,now(),now())",persona,"PAN-"+persona,"Persona "+nombre);
        jdbc.update("INSERT INTO usuario VALUES (?,?,?,?,true,now(),now())",id,persona,nombre,codificador.encode(clave));
        for(String p:permisos) jdbc.update("INSERT INTO concesion_permiso(id,usuario_id,permiso,alcance,operador_local,motivo) VALUES (?,?,?,'MUNICIPAL_GAMW','prueba-sintetica','fixture sintético')",UUID.randomUUID(),id,p);
        return id;
    }
    private UUID facultad(UUID administrador,String permiso,UUID periodo,boolean historico) {
        UUID id=UUID.randomUUID();
        jdbc.update("INSERT INTO facultad_delegacion(id,administrador_id,permiso,periodo_servicio_id,permite_historico,motivo,operador_local) VALUES (?,?,?,?,?,'facultad sintética de prueba','prueba-sintetica')",
            id,administrador,permiso,periodo,historico);
        return id;
    }

    @Test @Timeout(value=6,unit=TimeUnit.MINUTES)
    void otorgaYRevocaPermisosEnElNavegadorYLaSesionAbiertaReflejaCadaCambio() throws Exception {
        String admin="pa-admin-"+sufijo,objetivo="pa-objetivo-"+sufijo,sinFacultad="pa-sinfacultad-"+sufijo,lector="pa-lector-"+sufijo;
        UUID empresa=UUID.randomUUID(),periodo=UUID.randomUUID();
        jdbc.update("INSERT INTO empresa_operadora VALUES (?,NULL,?,NULL,true,now(),now())",empresa,"SINTETICA-CU03-"+empresa);
        jdbc.update("INSERT INTO periodo_servicio VALUES (?,?,DATE '2026-01-01',DATE '2035-12-31',true,now(),now())",periodo,empresa);
        UUID adminId=usuario(admin,"USUARIOS_CONSULTAR","PERMISOS_ADMINISTRAR");
        UUID facultadReclamo=facultad(adminId,"RECLAMO_CONSULTAR",null,false),facultadPeriodo=facultad(adminId,"JORNADA_PROGRAMAR",periodo,true);
        usuario(sinFacultad,"USUARIOS_CONSULTAR","PERMISOS_ADMINISTRAR");
        usuario(lector,"USUARIOS_CONSULTAR");
        UUID protegido=usuario("pa-protegido-"+sufijo,"USUARIOS_CONSULTAR");
        UUID objetivoId=usuario(objetivo);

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
            payload.put("clave",clave); payload.put("admin",admin); payload.put("objetivo",objetivo); payload.put("objetivoId",objetivoId.toString());
            payload.put("protegidoId",protegido.toString()); payload.put("facultadReclamo",facultadReclamo.toString()); payload.put("facultadPeriodo",facultadPeriodo.toString());
            payload.put("periodoId",periodo.toString()); payload.put("sinFacultad",sinFacultad); payload.put("lector",lector);
            var prueba=new ProcessBuilder("node","--test","e2e/flujo-permisos-administracion.test.mjs").directory(directorio.toFile()).redirectErrorStream(true);
            var env=prueba.environment();
            env.put("GAMW_WEB_INTEGRACION","true"); env.put("GAMW_WEB_TEST_BASE","http://127.0.0.1:"+web); env.put("GAMW_WEB_TEST_DATOS",json.writeValueAsString(payload));
            Process proceso=prueba.start();
            var salida=new java.io.ByteArrayOutputStream();
            var lectorSalida=Thread.ofVirtual().start(() -> { try { proceso.getInputStream().transferTo(salida); } catch(java.io.IOException error) { /* validar exit code */ } });
            try {
                assertThat(proceso.waitFor(180,TimeUnit.SECONDS)).as("Tiempo del E2E web").isTrue();
                lectorSalida.join(1000);
                String diagnostico=salida.toString(StandardCharsets.UTF_8).replace(clave,"[REDACTADO]");
                assertThat(proceso.exitValue()).as("E2E permisos: %s",diagnostico).isZero();
            } finally { proceso.descendants().forEach(ProcessHandle::destroy); proceso.destroy(); }
        } finally {
            servidor.descendants().forEach(ProcessHandle::destroy); servidor.destroy();
        }
        // ---------- Estado persistido ----------
        var municipal=jdbc.queryForList("SELECT permiso,operador_local,revocado_por_local,motivo_revocacion FROM concesion_permiso WHERE usuario_id=?",objetivoId);
        assertThat(municipal).as("una sola concesión municipal (el 409 no duplica), revocada con actor y motivo").hasSize(1);
        assertThat(municipal.getFirst()).containsEntry("permiso","RECLAMO_CONSULTAR").containsEntry("operador_local","HTTP_USUARIO:"+adminId)
            .containsEntry("revocado_por_local","HTTP_USUARIO:"+adminId).containsEntry("motivo_revocacion","Retiro sintético");
        var porPeriodo=jdbc.queryForList("SELECT permiso,periodo_servicio_id,incluye_historico,revocado_en FROM concesion_periodo_operador WHERE usuario_id=?",objetivoId);
        assertThat(porPeriodo).hasSize(1);
        assertThat(porPeriodo.getFirst()).containsEntry("permiso","JORNADA_PROGRAMAR").containsEntry("periodo_servicio_id",periodo).containsEntry("incluye_historico",true);
        assertThat(porPeriodo.getFirst().get("revocado_en")).isNull();
        var tipos=jdbc.queryForList("SELECT tipo FROM actuacion_administrativa WHERE usuario_objetivo_id=? AND actor_usuario_id=? ORDER BY registrada_en",String.class,objetivoId,adminId);
        assertThat(tipos).as("409 y 503 no auditan").containsExactly("PERMISO_OTORGAR","PERMISO_OTORGAR","PERMISO_REVOCAR");
        assertThat(jdbc.queryForObject("SELECT count(*) FROM facultad_delegacion WHERE administrador_id=?",Integer.class,objetivoId)).as("no se delegan facultades").isZero();
        assertThat(jdbc.queryForObject("SELECT count(*) FROM concesion_permiso WHERE usuario_id=?",Integer.class,protegido)).isEqualTo(1);
    }
}
