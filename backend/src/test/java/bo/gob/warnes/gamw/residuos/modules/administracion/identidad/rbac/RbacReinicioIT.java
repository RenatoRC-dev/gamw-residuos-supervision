package bo.gob.warnes.gamw.residuos.modules.administracion.identidad.rbac;

import bo.gob.warnes.gamw.residuos.shared.config.IntegracionPostgresV8;
import bo.gob.warnes.gamw.residuos.shared.config.PostgresV8Aislado;
import bo.gob.warnes.gamw.residuos.shared.security.EmisorTokensJwt;
import java.net.*;
import java.net.http.*;
import java.nio.file.Path;
import java.time.Duration;
import java.util.UUID;
import java.util.concurrent.TimeUnit;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.Timeout;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;
import static org.assertj.core.api.Assertions.*;

@SpringBootTest(properties={"spring.config.import=","debug=false","logging.level.root=ERROR"})
class RbacReinicioIT extends IntegracionPostgresV8 {
 @Autowired JdbcTemplate db; @Autowired PlatformTransactionManager tx; @Autowired EmisorTokensJwt emisor;
 @Test @Timeout(value=2,unit=TimeUnit.MINUTES) void dosProcesosNuevosConservanRolExclusionRevocacionYMismoJwt() throws Exception {
   UUID u=UUID.randomUUID(),p=UUID.randomUUID(),rol=UUID.randomUUID();
   new TransactionTemplate(tx).executeWithoutResult(s->{
     db.update("INSERT INTO persona_natural VALUES (?,?,?,NULL,NULL,NULL,true,now(),now())",p,"QA-"+p,"SYNTHETIC QA DATA reinicio");
     db.update("INSERT INTO usuario VALUES (?,?,?,?,true,now(),now())",u,p,"qa-"+u,new org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder(4).encode("12345678"));
     db.update("INSERT INTO rol_qa VALUES (?,'SYNTHETIC QA DATA reinicio','MUNICIPAL',false,1)",rol);
     db.update("INSERT INTO version_rol_qa VALUES (?,1,'SYNTHETIC QA DATA reinicio',ARRAY['JORNADAS_CONSULTAR','EMPRESAS_CONSULTAR'],?,'SYNTHETIC QA DATA',now())",rol,u);
     db.update("INSERT INTO asignacion_rol_qa(id,usuario_id,rol_id,actor_id,motivo) VALUES (?,?,?,?,'SYNTHETIC QA DATA')",UUID.randomUUID(),u,rol,u);
     for(String permiso:new String[]{"JORNADAS_CONSULTAR","EMPRESAS_CONSULTAR"}) {
       UUID g=UUID.randomUUID();db.update("INSERT INTO concesion_permiso(id,usuario_id,permiso,alcance,operador_local,motivo) VALUES (?,?,?,'MUNICIPAL_GAMW','fixture','SYNTHETIC QA DATA')",g,u,permiso);db.update("INSERT INTO soporte_rol_qa VALUES (?,false,?,NULL)",g,g);
     }
     db.update("INSERT INTO exclusion_permiso_qa(id,usuario_id,permiso,actor_id,motivo) VALUES (?,?,'JORNADAS_CONSULTAR',?,'SYNTHETIC QA DATA')",UUID.randomUUID(),u,u);
     db.update("INSERT INTO concesion_permiso(id,usuario_id,permiso,alcance,operador_local,motivo,revocado_en,revocado_por_local,motivo_revocacion) VALUES (?,?,'RECLAMO_CONSULTAR','MUNICIPAL_GAMW','fixture','SYNTHETIC QA DATA',clock_timestamp(),'fixture','SYNTHETIC QA DATA retiro')",UUID.randomUUID(),u);
   });
   String jwt=emisor.emitir(u,p,"qa-"+u).token();var pg=PostgresV8Aislado.obtener();
   var http=HttpClient.newBuilder().version(HttpClient.Version.HTTP_1_1).build();
   int puerto;try(var socket=new ServerSocket(0,1,InetAddress.getByName("127.0.0.1"))){puerto=socket.getLocalPort();}
   for(int ciclo=0;ciclo<2;ciclo++) {
     var proceso=new ProcessBuilder(Path.of(System.getProperty("java.home"),"bin","java").toString(),"-jar",Path.of("target","residuos-0.0.1-SNAPSHOT.jar").toString(),"--spring.config.import=","--spring.profiles.active=qa-rbac-local","--gamw.rbac.qa-habilitado=true","--server.address=127.0.0.1","--server.port="+puerto,"--debug=false","--logging.level.root=ERROR").redirectErrorStream(true).redirectOutput(ProcessBuilder.Redirect.DISCARD);
     proceso.environment().put("DB_URL",pg.urlLimpia());proceso.environment().put("DB_USERNAME",pg.usuario());proceso.environment().put("DB_PASSWORD",pg.clave());proceso.environment().put("GAMW_JWT_SECRET","jwt-sintetico-integracion-v8-01234567890123456789");
     Process app=proceso.start();try {
       boolean listo=false;
       for(int n=0;n<150&&app.isAlive();n++){try{listo=http.send(HttpRequest.newBuilder(URI.create("http://127.0.0.1:"+puerto+"/api/technical/health")).timeout(Duration.ofSeconds(1)).GET().build(),HttpResponse.BodyHandlers.discarding()).statusCode()==200;}catch(java.io.IOException e){}if(listo)break;Thread.sleep(100);}
       assertThat(listo).as("Proceso backend nuevo, ciclo %s",ciclo).isTrue();
       var r=http.send(HttpRequest.newBuilder(URI.create("http://127.0.0.1:"+puerto+"/api/autenticacion/capacidades")).header("Authorization","Bearer "+jwt).GET().build(),HttpResponse.BodyHandlers.ofString());
       assertThat(r.statusCode()).isEqualTo(200);assertThat(r.body()).contains("EMPRESAS_CONSULTAR","\"rbacQaHabilitado\":true").doesNotContain("JORNADAS_CONSULTAR","RECLAMO_CONSULTAR");
     } finally {app.destroy();assertThat(app.waitFor(15,TimeUnit.SECONDS)).isTrue();}
   }
 }
}
