package bo.gob.warnes.gamw.residuos.modules.administracion.registrooperativo.api;

import bo.gob.warnes.gamw.residuos.shared.config.IntegracionPostgresV8;
import bo.gob.warnes.gamw.residuos.shared.config.NavegadorWebAislado;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.Timeout;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import static org.assertj.core.api.Assertions.assertThat;

/** CU-07/CU-24: navegador, servidor, filtros locales y PostgreSQL reales. No autorización institucional. */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT, properties = {
        "spring.config.import=", "server.address=127.0.0.1", "debug=false", "logging.level.root=ERROR"})
@Timeout(180)
class RegistroPlanificacionWebIT extends IntegracionPostgresV8 {
    private static final int WEB = elegirPuerto();
    @Value("${local.server.port}") int backend;
    @Autowired JdbcTemplate jdbc;
    @Autowired org.springframework.security.crypto.password.PasswordEncoder encoder;
    @Autowired tools.jackson.databind.ObjectMapper json;
    private java.util.Map<String,String> identidad(boolean plan){
        var id=java.util.UUID.randomUUID();var persona=java.util.UUID.randomUUID();String usuario="web-legacy-"+id,clave=java.util.UUID.randomUUID().toString();
        jdbc.update("INSERT INTO persona_natural(id,ci,nombres,activo,creado_en,actualizado_en) VALUES (?,?,?,true,now(),now())",persona,"PRUEBA-"+persona,"Identidad sintética de integración");
        jdbc.update("INSERT INTO usuario(id,persona_natural_id,nombre_usuario,contrasena_hash,activo,creado_en,actualizado_en) VALUES (?,?,?,?,true,now(),now())",id,persona,usuario,encoder.encode(clave));
        for(String p:java.util.List.of("EMPRESAS_CONSULTAR","EMPRESAS_GESTIONAR","PERSONAS_CONSULTAR","PERSONAS_GESTIONAR","PERIODOS_CONSULTAR","PERIODOS_GESTIONAR","VEHICULOS_CONSULTAR","VEHICULOS_GESTIONAR","RUTAS_CONSULTAR","RUTAS_GESTIONAR","JORNADAS_CONSULTAR","JORNADAS_PROGRAMAR","JORNADAS_ASIGNAR","MONITOREO_JORNADA_CONSULTAR","TRAYECTORIA_JORNADA_CONSULTAR"))jdbc.update("INSERT INTO concesion_permiso(id,usuario_id,permiso,alcance,operador_local,motivo) VALUES (?,?,?,'MUNICIPAL_GAMW','fixture','Prueba aislada')",java.util.UUID.randomUUID(),id,p);
        var datos=new java.util.HashMap<String,Object>();datos.put("usuario",usuario);datos.put("clave",clave);
        if(plan){
            var empresa=java.util.UUID.randomUUID();var periodo=java.util.UUID.randomUUID();var op=java.util.UUID.randomUUID();var pp=java.util.UUID.randomUUID();String marca="SINTETICA-S3A-"+empresa,operador="web-op-"+op;
            jdbc.update("INSERT INTO empresa_operadora(id,razon_social,activo,creado_en,actualizado_en) VALUES (?,?,true,now(),now())",empresa,marca);
            jdbc.update("INSERT INTO periodo_servicio(id,empresa_operadora_id,fecha_inicio,fecha_fin,activo,creado_en,actualizado_en) VALUES (?,?,'2026-01-01','2027-12-31',true,now(),now())",periodo,empresa);
            jdbc.update("INSERT INTO persona_natural(id,ci,nombres,activo,creado_en,actualizado_en) VALUES (?,?,?,true,now(),now())",pp,"PRUEBA-"+pp,"Supervisor sintético de integración");
            jdbc.update("INSERT INTO usuario(id,persona_natural_id,nombre_usuario,contrasena_hash,activo,creado_en,actualizado_en) VALUES (?,?,?,?,true,now(),now())",op,pp,operador,encoder.encode(clave));
            for(String p:java.util.List.of("PLANIFICACION_CONSULTAR","JORNADA_REPROGRAMAR"))jdbc.update("INSERT INTO concesion_periodo_operador(id,usuario_id,periodo_servicio_id,permiso,incluye_historico,operador_local,motivo) VALUES (?,?,?,?,true,'fixture','Prueba aislada')",java.util.UUID.randomUUID(),op,periodo,p);
            datos.put("marca",marca);datos.put("empresaId",empresa);datos.put("periodoId",periodo);datos.put("operador",operador);
            var conductores=new java.util.ArrayList<java.util.Map<String,Object>>();
            for(int i=0;i<2;i++){
                var pn=java.util.UUID.randomUUID();var cuenta=java.util.UUID.randomUUID();var vinculo=java.util.UUID.randomUUID();String nombre="web-conductor-"+cuenta;
                jdbc.update("INSERT INTO persona_natural(id,ci,nombres,activo,creado_en,actualizado_en) VALUES (?,?,?,true,now(),now())",pn,marca+"-"+i,"Responsable sintético "+i);
                jdbc.update("INSERT INTO usuario(id,persona_natural_id,nombre_usuario,contrasena_hash,activo,creado_en,actualizado_en) VALUES (?,?,?,?,true,now(),now())",cuenta,pn,nombre,encoder.encode(clave));
                jdbc.update("INSERT INTO vinculo_persona_empresa(id,persona_id,empresa_operadora_id,fecha_inicio,activo,creado_en,actualizado_en) VALUES (?,?,?,'2026-01-01',true,now(),now())",vinculo,pn,empresa);
                jdbc.update("INSERT INTO vinculo_persona_funcion SELECT ?,id FROM funcion_operativa WHERE codigo='CONDUCTOR'",vinculo);
                conductores.add(java.util.Map.of("personaId",pn,"vinculoId",vinculo,"usuario",nombre));
            }
            datos.put("conductores",conductores);
        }
        return java.util.Map.of("GAMW_WEB_TEST_DATOS",json.writeValueAsString(datos));
    }
    private static int elegirPuerto() {
        try { return NavegadorWebAislado.puertoDisponible(); }
        catch (Exception error) { throw new IllegalStateException(error); }
    }
    @DynamicPropertySource static void origen(DynamicPropertyRegistry propiedades) {
        propiedades.add("gamw.development.web-origin", () -> "http://127.0.0.1:" + WEB);
    }
    @Test void responsablesHistoricosDesdeLaWeb() throws Exception {
        NavegadorWebAislado.ejecutar(backend, WEB, "registro-operativo.test.mjs",identidad(false));
        assertThat(jdbc.queryForObject("SELECT count(*) FROM persona_natural WHERE ci LIKE 'SINTETICA-S2A-%'", Integer.class)).isPositive();
        assertThat(jdbc.queryForObject("SELECT count(*) FROM usuario u JOIN persona_natural p ON p.id=u.persona_natural_id WHERE p.ci LIKE 'SINTETICA-S2A-%'", Integer.class)).isZero();
    }
    @Test void reprogramacionHistoricaDesdeLaWeb() throws Exception {
        NavegadorWebAislado.ejecutar(backend, WEB, "jornadas.test.mjs",identidad(true));
    }
}
