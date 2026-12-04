package bo.gob.warnes.gamw.residuos.modules.planificacion.jornadas.api;

import java.net.*;
import java.net.http.*;
import java.nio.file.Path;
import java.time.Duration;
import java.util.*;
import java.util.concurrent.TimeUnit;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.test.context.SpringBootTest;
import static org.assertj.core.api.Assertions.assertThat;

/** Contratos previos + navegación colectiva real en base efímera; nunca apunta a QA/DEMO. */
@SpringBootTest(webEnvironment=SpringBootTest.WebEnvironment.RANDOM_PORT,properties={"spring.config.import=","server.address=127.0.0.1","debug=false","logging.level.root=ERROR"})
class JornadasColectivasNavegadorIT extends JornadasColectivasIT {
    @Value("${local.server.port}") int backend;
    @Test void directorioDetalleMapaYAislamientoEnNavegador() throws Exception {
        // Solo para esta cuenta de prueba: catálogos necesarios para la composición del asistente.
        for (var p : List.of("PERIODOS_CONSULTAR","RUTAS_CONSULTAR","VEHICULOS_CONSULTAR","PERSONAS_CONSULTAR"))
            jdbc.update("INSERT INTO concesion_permiso(id,usuario_id,permiso,alcance,operador_local,motivo) VALUES (?,?,?,'MUNICIPAL_GAMW','prueba-sintetica','fixture navegador')",UUID.randomUUID(),planificador,p);
        var grupo=llamar("POST","/api/jornadas-colectivas",planificador,ocho("JC-WEB-"+s),201);
        int web=bo.gob.warnes.gamw.residuos.shared.config.NavegadorWebAislado.puertoDisponible();
        var directorio=Path.of("..","apps","web").toAbsolutePath().normalize().toFile();
        var vite=new ProcessBuilder("node","node_modules/vite/bin/vite.js","--host","127.0.0.1","--port",String.valueOf(web),"--strictPort").directory(directorio).redirectErrorStream(true).redirectOutput(ProcessBuilder.Redirect.DISCARD);
        vite.environment().put("GAMW_WEB_INTEGRACION","true");vite.environment().put("BACKEND_PROXY_TARGET","http://127.0.0.1:"+backend);
        var servidor=vite.start();
        try {
            var http=HttpClient.newBuilder().version(HttpClient.Version.HTTP_1_1).connectTimeout(Duration.ofSeconds(1)).build();boolean listo=false;
            for(int i=0;i<150;i++){try{listo=http.send(HttpRequest.newBuilder(URI.create("http://127.0.0.1:"+web)).timeout(Duration.ofSeconds(1)).build(),HttpResponse.BodyHandlers.discarding()).statusCode()==200;}catch(Exception ignore){}if(listo)break;Thread.sleep(100);}
            assertThat(listo).isTrue();
            var comando=new ProcessBuilder("node","--test","e2e/flujo-jornadas-colectivas.test.mjs").directory(directorio).redirectErrorStream(true);
            comando.environment().put("GAMW_WEB_INTEGRACION","true");comando.environment().put("GAMW_WEB_TEST_BASE","http://127.0.0.1:"+web);
            var datos=new HashMap<String,Object>();
            datos.putAll(Map.of("usuario","jc-plan-"+s,"operador","jc-op-"+s,"clave","clave-sintetica-JC","id",grupo.get("id").asText(),"codigo",grupo.get("codigo").asText()));
            datos.put("periodo",periodo);datos.put("ruta",grupo.get("servicios").get(0).get("rutaId").asText());datos.put("version",version);
            datos.put("vehiculos",vv.subList(0,2));datos.put("personas",vp.subList(0,2));
            comando.environment().put("GAMW_WEB_TEST_DATOS",json.writeValueAsString(datos));
            var proceso=comando.start();var salida=new java.io.ByteArrayOutputStream();
            var lector=Thread.ofVirtual().start(()->{try{proceso.getInputStream().transferTo(salida);}catch(Exception ignore){}});
            try{assertThat(proceso.waitFor(150,TimeUnit.SECONDS)).isTrue();lector.join(1000);assertThat(proceso.exitValue()).as("E2E colectiva: %s",salida.toString(java.nio.charset.StandardCharsets.UTF_8).replace("clave-sintetica-JC","[REDACTADO]")).isZero();}
            finally{proceso.descendants().forEach(ProcessHandle::destroy);proceso.destroy();}
        }finally{servidor.descendants().forEach(ProcessHandle::destroy);servidor.destroy();}
    }
}
