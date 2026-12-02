package bo.gob.warnes.gamw.residuos.modules.administracion.identidad.rbac;

import bo.gob.warnes.gamw.residuos.shared.config.IntegracionPostgresV8;
import bo.gob.warnes.gamw.residuos.shared.security.EmisorTokensJwt;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.MockMvc;
import static org.assertj.core.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;

@SpringBootTest(properties={"spring.config.import=","debug=false","logging.level.root=ERROR"})
@AutoConfigureMockMvc
class RbacDeshabilitadoIT extends IntegracionPostgresV8 {
 @Autowired JdbcTemplate db; @Autowired MockMvc mvc; @Autowired EmisorTokensJwt emisor;
 @Test void apagadoNoHeredaSoportesYNoHabilitaContratosMutantes() throws Exception {
   UUID u=UUID.randomUUID(),p=UUID.randomUUID(),g=UUID.randomUUID();
   db.update("INSERT INTO persona_natural VALUES (?,?,?,NULL,NULL,NULL,true,now(),now())",p,"QA-"+p,"SYNTHETIC QA DATA apagado");
   db.update("INSERT INTO usuario VALUES (?,?,?,?,true,now(),now())",u,p,"qa-"+u,new org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder(4).encode("12345678"));
   db.update("INSERT INTO concesion_permiso(id,usuario_id,permiso,alcance,operador_local,motivo) VALUES (?,?,'JORNADAS_CONSULTAR','MUNICIPAL_GAMW','fixture','SYNTHETIC QA DATA')",g,u);
   db.update("INSERT INTO soporte_rol_qa VALUES (?,false,?,NULL)",g,g);
   assertThat(db.queryForObject("SELECT rbac_qa_activo()",Boolean.class)).isFalse();
   assertThat(db.queryForObject("SELECT count(*) FROM concesion_municipal_efectiva WHERE usuario_id=?",Integer.class,u)).isZero();
   String jwt=emisor.emitir(u,p,"qa-"+u).token();
   assertThat(mvc.perform(get("/api/administracion/rbac-qa/roles").header("Authorization","Bearer "+jwt)).andReturn().getResponse().getStatus()).isEqualTo(409);
   assertThat(mvc.perform(get("/api/jornadas").header("Authorization","Bearer "+jwt)).andReturn().getResponse().getStatus()).isEqualTo(403);
 }
}
