package bo.gob.warnes.gamw.residuos.modules.administracion.identidad.gestion.api;

import bo.gob.warnes.gamw.residuos.shared.config.IntegracionPostgresV8;
import bo.gob.warnes.gamw.residuos.shared.security.EmisorTokensJwt;
import java.util.*;
import org.junit.jupiter.api.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.web.servlet.MockMvc;
import tools.jackson.databind.ObjectMapper;
import static org.assertj.core.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;

/**
 * CU-02: alta de cuenta por el canal EXISTENTE solo bajo configuración sintética aislada (referencia de prueba, no procedimiento institucional;
 * D1/PENDING-12). En configuración normal la provisión responde 409 (AdministracionCuentasIT). Sin permisos implícitos ni credenciales expuestas.
 */
@SpringBootTest(properties={"spring.config.import=","gamw.administracion.provision-manual-habilitada=true",
        "gamw.administracion.referencia-provision=PRUEBA-SINTETICA (no institucional, D1/PENDING-12)"})
@AutoConfigureMockMvc
class ProvisionCuentasSinteticaIT extends IntegracionPostgresV8 {
    @Autowired MockMvc mvc;
    @Autowired ObjectMapper json;
    @Autowired JdbcTemplate jdbc;
    @Autowired PasswordEncoder codificador;
    @Autowired EmisorTokensJwt emisor;
    private static final String A="/api/administracion/identidad/usuarios",CLAVE="clave-inicial-sintetica";
    private final String marca=UUID.randomUUID().toString().substring(0,8);

    private UUID persona(boolean activa) {
        UUID id=UUID.randomUUID();
        jdbc.update("INSERT INTO persona_natural VALUES (?,?,?,NULL,NULL,NULL,?,now(),now())",id,"PS-"+id,"Persona sintética",activa);
        return id;
    }
    private UUID gestor(String... permisos) {
        UUID p=persona(true),id=UUID.randomUUID();
        jdbc.update("INSERT INTO usuario VALUES (?,?,?,?,true,now(),now())",id,p,"ps-gestor-"+id,codificador.encode("clave-sintetica-larga"));
        for(String x:permisos) jdbc.update("INSERT INTO concesion_permiso(id,usuario_id,permiso,alcance,operador_local,motivo) VALUES (?,?,?,'MUNICIPAL_GAMW','prueba-sintetica','fixture sintético')",UUID.randomUUID(),id,x);
        return id;
    }
    private org.springframework.mock.web.MockHttpServletResponse crear(UUID actor,Object cuerpo) throws Exception {
        var r=mvc.perform(post(A).header("Authorization","Bearer "+emisor.emitir(actor,UUID.randomUUID(),"no-confiable").token()).contentType("application/json")
            .content(cuerpo instanceof String s?s:json.writeValueAsString(cuerpo))).andReturn().getResponse();
        assertThat(r.getContentAsString()).doesNotContain(CLAVE,"$2a$","$2b$","contrasena");
        return r;
    }
    private static Map<String,Object> alta(UUID persona,String nombre,String clave,String motivo) {
        var m=new LinkedHashMap<String,Object>(); m.put("personaNaturalId",persona); m.put("nombreUsuario",nombre); m.put("contrasena",clave); m.put("motivo",motivo); return m;
    }
    private int cuentas(String nombre) { return jdbc.queryForObject("SELECT count(*) FROM usuario WHERE nombre_usuario=?",Integer.class,nombre); }

    @Test void altaSinteticaCreaCuentaSinPermisosNiCredencialesExpuestas() throws Exception {
        UUID gestor=gestor("USUARIOS_CONSULTAR","USUARIOS_GESTIONAR"),p=persona(true); String nombre="ps-nueva-"+marca;
        var r=crear(gestor,alta(p,nombre,CLAVE,"Alta sintética de prueba"));
        assertThat(r.getStatus()).as(r.getContentAsString()).isEqualTo(200);
        var c=json.readTree(r.getContentAsString());
        UUID id=UUID.fromString(c.get("id").asText());
        assertThat(c.get("personaNaturalId").asText()).isEqualTo(p.toString());
        assertThat(c.get("activo").asBoolean()).isTrue();
        assertThat(jdbc.queryForObject("SELECT count(*) FROM concesion_permiso WHERE usuario_id=?",Integer.class,id)).as("sin permisos implícitos").isZero();
        String hash=jdbc.queryForObject("SELECT contrasena_hash FROM usuario WHERE id=?",String.class,id);
        assertThat(hash).isNotEqualTo(CLAVE); assertThat(codificador.matches(CLAVE,hash)).isTrue();
        var act=jdbc.queryForMap("SELECT actor_usuario_id,motivo,posterior::text p FROM actuacion_administrativa WHERE usuario_objetivo_id=? AND tipo='CUENTA_CREAR'",id);
        assertThat(act).containsEntry("actor_usuario_id",gestor);
        assertThat(act.get("p").toString()).contains("PRUEBA-SINTETICA").doesNotContain(CLAVE,"$2");
        assertThat(mvc.perform(post("/api/autenticacion/login").contentType("application/json").content(json.writeValueAsString(Map.of("nombreUsuario",nombre,"contrasena",CLAVE))))
            .andReturn().getResponse().getStatus()).isEqualTo(200);
        // Nombre duplicado, persona inexistente o inactiva, contraseña corta o >72 bytes, campos ajenos, sin facultad: nada se crea.
        assertThat(crear(gestor,alta(persona(true),nombre,CLAVE,"Duplicado")).getStatus()).isEqualTo(409);
        String otro="ps-otra-"+marca;
        assertThat(crear(gestor,alta(UUID.randomUUID(),otro,CLAVE,"Persona inexistente")).getStatus()).isEqualTo(400);
        assertThat(crear(gestor,alta(persona(false),otro,CLAVE,"Persona inactiva")).getStatus()).isEqualTo(400);
        assertThat(crear(gestor,alta(persona(true),otro,"corta","Clave corta")).getStatus()).isEqualTo(400);
        assertThat(crear(gestor,alta(persona(true),otro,"ñ".repeat(37),"Clave >72 bytes")).getStatus()).isEqualTo(400);
        assertThat(crear(gestor,alta(persona(true),otro,CLAVE," ")).getStatus()).isEqualTo(400);
        var extra=alta(persona(true),otro,CLAVE,"Con permiso del cliente"); extra.put("permisos",List.of("USUARIOS_GESTIONAR"));
        assertThat(crear(gestor,extra).getStatus()).isEqualTo(400);
        assertThat(crear(gestor("USUARIOS_CONSULTAR"),alta(persona(true),otro,CLAVE,"Sin facultad")).getStatus()).isEqualTo(403);
        assertThat(cuentas(otro)).isZero();
        assertThat(cuentas(nombre)).isEqualTo(1);
    }
}
