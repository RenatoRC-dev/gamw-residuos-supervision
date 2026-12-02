package bo.gob.warnes.gamw.residuos.modules.administracion.identidad.rbac;

import java.net.*;
import java.net.http.*;
import java.nio.file.Path;
import java.time.Duration;
import java.util.Map;
import java.util.concurrent.TimeUnit;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.Timeout;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import static org.assertj.core.api.Assertions.*;

/** Navegador real sobre el clúster efímero de IntegracionPostgresV8; jamás gamw_qa_local. */
@SpringBootTest(webEnvironment=SpringBootTest.WebEnvironment.RANDOM_PORT,properties={"spring.config.import=","gamw.rbac.qa-habilitado=true","spring.profiles.active=qa-rbac-local","server.address=127.0.0.1","debug=false","logging.level.root=ERROR"})
@AutoConfigureMockMvc
class RbacQaNavegadorIT extends RbacQaIT {
    @Value("${local.server.port}") int puerto;
    @Test @Timeout(value=5,unit=TimeUnit.MINUTES) void navegadorRealConfiguraRolesYLotes() throws Exception {
        // La cuenta objetivo debe poder seleccionarse también fuera de la primera página (50 cuentas).
        for(int n=0;n<55;n++) {var relleno=usuario(java.util.UUID.randomUUID(),"SYNTHETIC QA DATA paginación");db.update("UPDATE usuario SET nombre_usuario=? WHERE id=?","a0-qa-"+relleno,relleno);}
        int web;try(var socket=new ServerSocket(0,1,InetAddress.getByName("127.0.0.1"))){web=socket.getLocalPort();}
        var dir=Path.of("..","apps","web").toAbsolutePath().normalize().toFile();
        var vite=new ProcessBuilder("node","node_modules/vite/bin/vite.js","--host","127.0.0.1","--port",""+web,"--strictPort").directory(dir).redirectErrorStream(true).redirectOutput(ProcessBuilder.Redirect.DISCARD);
        vite.environment().put("GAMW_WEB_INTEGRACION","true");vite.environment().put("VITE_API_BASE_URL","/api");vite.environment().put("BACKEND_PROXY_TARGET","http://127.0.0.1:"+puerto);
        Process servidor=vite.start();
        try {
            var http=HttpClient.newBuilder().version(HttpClient.Version.HTTP_1_1).connectTimeout(Duration.ofSeconds(2)).build();boolean listo=false;
            for(int n=0;n<100 && servidor.isAlive();n++) {try{listo=http.send(HttpRequest.newBuilder(URI.create("http://127.0.0.1:"+web+"/acceso")).timeout(Duration.ofSeconds(1)).GET().build(),HttpResponse.BodyHandlers.discarding()).statusCode()==200;}catch(java.io.IOException x){} if(listo)break;Thread.sleep(100);}
            assertThat(listo).isTrue();
            var prueba=new ProcessBuilder("node","--test","e2e/rbac-qa.test.mjs").directory(dir).redirectErrorStream(true);
            prueba.environment().put("GAMW_WEB_INTEGRACION","true");prueba.environment().put("GAMW_WEB_TEST_BASE","http://127.0.0.1:"+web);
            prueba.environment().put("GAMW_WEB_TEST_DATOS",json.writeValueAsString(Map.of("admin","qa-"+admin,"objetivo","qa-"+usuario,"objetivoId",usuario,"clave","12345678")));
            Process proceso=prueba.start();var salida=new java.io.ByteArrayOutputStream();
            var lector=Thread.ofVirtual().start(()->{try{proceso.getInputStream().transferTo(salida);}catch(java.io.IOException x){}});
            try {assertThat(proceso.waitFor(210,TimeUnit.SECONDS)).isTrue();lector.join(1000);assertThat(proceso.exitValue()).as("RBAC browser: %s",salida.toString(java.nio.charset.StandardCharsets.UTF_8).replace("12345678","[REDACTADO]")).isZero();}
            finally {proceso.descendants().forEach(ProcessHandle::destroy);proceso.destroy();}
        } finally {servidor.descendants().forEach(ProcessHandle::destroy);servidor.destroy();}
    }
}
