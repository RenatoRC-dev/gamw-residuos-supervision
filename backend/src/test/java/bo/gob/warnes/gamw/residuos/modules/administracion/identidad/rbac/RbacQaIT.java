package bo.gob.warnes.gamw.residuos.modules.administracion.identidad.rbac;

import bo.gob.warnes.gamw.residuos.shared.config.IntegracionPostgresV8;
import bo.gob.warnes.gamw.residuos.shared.security.EmisorTokensJwt;
import bo.gob.warnes.gamw.residuos.shared.security.UsuarioAutenticado;
import java.util.*;
import java.util.concurrent.*;
import org.junit.jupiter.api.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.MockMvc;
import tools.jackson.databind.*;
import static org.assertj.core.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;

@SpringBootTest(properties={"spring.config.import=","gamw.rbac.qa-habilitado=true","spring.profiles.active=qa-rbac-local","server.address=127.0.0.1"})
@AutoConfigureMockMvc
class RbacQaIT extends IntegracionPostgresV8 {
    @Autowired JdbcTemplate db;
    @Autowired MockMvc mvc;
    @Autowired ObjectMapper json;
    @Autowired EmisorTokensJwt emisor;
    UUID admin,personaAdmin,usuario,persona,otro,periodo,periodoB,empresa;
    String jwtAdmin,jwtUsuario;
    static final String BASE="/api/administracion/rbac-qa";
    @BeforeEach void preparar() {
        personaAdmin=UUID.randomUUID();persona=UUID.randomUUID();admin=usuario(personaAdmin,"admin");usuario=usuario(persona,"destino");otro=usuario(UUID.randomUUID(),"otro");
        for(String p:List.of("USUARIOS_CONSULTAR","PERMISOS_ADMINISTRAR")) grant(admin,p);
        empresa=UUID.randomUUID();UUID empresaB=UUID.randomUUID();periodo=UUID.randomUUID();periodoB=UUID.randomUUID();
        for(UUID e:List.of(empresa,empresaB)) db.update("INSERT INTO empresa_operadora VALUES (?,NULL,?,NULL,true,now(),now())",e,"SYNTHETIC QA DATA "+e);
        db.update("INSERT INTO periodo_servicio VALUES (?,?,DATE '2020-01-01',DATE '2035-12-31',true,now(),now())",periodo,empresa);
        db.update("INSERT INTO periodo_servicio VALUES (?,?,DATE '2020-01-01',DATE '2035-12-31',true,now(),now())",periodoB,empresaB);
        db.update("INSERT INTO vinculo_persona_empresa VALUES (?,?,?,DATE '2020-01-01',NULL,true,now(),now())",UUID.randomUUID(),persona,empresa);
        for(String p:List.of("JORNADAS_CONSULTAR","RECLAMO_CONSULTAR","EMPRESAS_CONSULTAR")) facultad(p,null);
        for(String p:List.of("PLANIFICACION_CONSULTAR","JORNADA_PROGRAMAR","JORNADA_ASIGNAR","CORRECTIVA_CONSULTAR","CORRECTIVA_RESPONDER")) facultad(p,periodo);
        jwtAdmin=token(admin,personaAdmin);jwtUsuario=token(usuario,persona);
    }
    UUID usuario(UUID persona,String etiqueta) {
        UUID id=UUID.randomUUID();db.update("INSERT INTO persona_natural VALUES (?,?,?,NULL,NULL,NULL,true,now(),now())",persona,"QA-"+persona,"SYNTHETIC QA DATA "+etiqueta);
        db.update("INSERT INTO usuario VALUES (?,?,?,?,true,now(),now())",id,persona,"qa-"+id,new org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder(4).encode("12345678"));return id;
    }
    String token(UUID u,UUID p) { return emisor.emitir(u,p,"qa-"+u).token(); }
    void grant(UUID u,String p) { db.update("INSERT INTO concesion_permiso(id,usuario_id,permiso,alcance,operador_local,motivo) VALUES (?,?,?,'MUNICIPAL_GAMW','SYNTHETIC QA DATA','fixture aislado')",UUID.randomUUID(),u,p); }
    void facultad(String p,UUID periodo) { db.update("INSERT INTO facultad_delegacion(id,administrador_id,permiso,periodo_servicio_id,permite_historico,motivo,operador_local) VALUES (?,?,?,?,?,'fixture QA','SYNTHETIC QA DATA')",UUID.randomUUID(),admin,p,periodo,periodo!=null); }
    JsonNode api(String jwt,String metodo,String ruta,Object cuerpo,int esperado) throws Exception {
        var req=switch(metodo) {case "POST"->post(ruta);case "PUT"->put(ruta);default->get(ruta);};
        if(jwt!=null) req.header("Authorization","Bearer "+jwt);
        if(cuerpo!=null) req.contentType("application/json").content(json.writeValueAsString(cuerpo));
        var respuesta=mvc.perform(req).andReturn().getResponse();
        assertThat(respuesta.getStatus()).as("%s %s: %s",metodo,ruta,respuesta.getContentAsString()).isEqualTo(esperado);
        return json.readTree(respuesta.getContentAsString());
    }
    Map<String,Object> definicion(int version,String nombre,String alcance,List<String> permisos,UUID periodo) {
        var r=new LinkedHashMap<String,Object>();r.put("solicitudId",UUID.randomUUID());r.put("version",version);r.put("nombre",nombre);r.put("alcance",alcance);r.put("permisos",permisos);r.put("periodoServicioId",periodo);r.put("motivo","SYNTHETIC QA DATA prueba de permisos");return r;
    }
    UUID rol(String alcance,List<String> permisos,UUID periodo) throws Exception {return UUID.fromString(api(jwtAdmin,"POST",BASE+"/roles",definicion(0,"Rol sintético",alcance,permisos,periodo),200).get("id").asText());}
    Map<String,Object> cambio(String accion,String permiso,UUID periodo) {var clave=new LinkedHashMap<String,Object>();clave.put("permiso",permiso);clave.put("periodoServicioId",periodo);clave.put("incluyeHistorico",periodo!=null);return Map.of("accion",accion,"clave",clave);}
    Map<String,Object> cambioRol(String accion,UUID id,UUID periodo) {var c=new LinkedHashMap<String,Object>();c.put("accion",accion);c.put("rolId",id);c.put("periodoServicioId",periodo);c.put("incluyeHistorico",periodo!=null);return c;}
    Map<String,Object> lote(long revision,List<?> cambios,List<?> roles) {return Map.of("solicitudId",UUID.randomUUID(),"revision",revision,"motivo","SYNTHETIC QA DATA lote","permisos",cambios,"roles",roles);}
    String cuentaUrl() {return BASE+"/cuentas/"+usuario;}
    JsonNode aplicar(Object lote,int estado) throws Exception {return api(jwtAdmin,"POST",cuentaUrl()+"/lotes",lote,estado);}
    @Test void baseAdicionExclusionReintentoPersistenciaYJwtAbierto() throws Exception {
        UUID r=rol("MUNICIPAL",List.of("JORNADAS_CONSULTAR"),null);
        api(jwtUsuario,"GET","/api/jornadas",null,403);
        var b=lote(0,List.of(cambio("AGREGAR","RECLAMO_CONSULTAR",null)),List.of(cambioRol("ASIGNAR",r,null)));
        aplicar(b,200);aplicar(b,200);api(jwtUsuario,"GET","/api/jornadas",null,200);
        assertThat(api(jwtUsuario,"GET","/api/autenticacion/capacidades",null,200).get("municipales").toString()).contains("JORNADAS_CONSULTAR","RECLAMO_CONSULTAR");
        aplicar(lote(1,List.of(cambio("EXCLUIR","JORNADAS_CONSULTAR",null),cambio("EXCLUIR","RECLAMO_CONSULTAR",null)),List.of()),200);
        api(jwtUsuario,"GET","/api/jornadas",null,403);
        assertThat(api(jwtAdmin,"GET",cuentaUrl(),null,200).get("exclusiones").size()).isEqualTo(2);
        aplicar(lote(2,List.of(cambio("RETIRAR_EXCLUSION","JORNADAS_CONSULTAR",null),cambio("REVOCAR","RECLAMO_CONSULTAR",null)),List.of()),200);
        api(jwtUsuario,"GET","/api/jornadas",null,200);
        aplicar(lote(3,List.of(),List.of(cambioRol("RETIRAR",r,null))),200);api(jwtUsuario,"GET","/api/jornadas",null,403);
        assertThat(db.queryForObject("SELECT count(*) FROM operacion_rbac_qa WHERE solicitud_id=?",Integer.class,b.get("solicitudId"))).isEqualTo(1);
        var cambiado=new LinkedHashMap<>(b);cambiado.put("motivo","otra justificación");aplicar(cambiado,409);
        assertThat(api(jwtAdmin,"GET",cuentaUrl(),null,200).get("revision").asLong()).isEqualTo(4);
    }
    @Test void loteMixtoNoAutorizadoNoDejaCambiosNiAuditoria() throws Exception {
        var b=lote(0,List.of(cambio("AGREGAR","JORNADAS_CONSULTAR",null),cambio("AGREGAR","RUTAS_GESTIONAR",null)),List.of());aplicar(b,403);
        assertThat(api(jwtAdmin,"GET",cuentaUrl(),null,200).get("revision").asInt()).isZero();
        assertThat(db.queryForObject("SELECT count(*) FROM concesion_permiso WHERE usuario_id=?",Integer.class,usuario)).isZero();
        assertThat(db.queryForObject("SELECT count(*) FROM operacion_rbac_qa WHERE solicitud_id=?",Integer.class,b.get("solicitudId"))).isZero();
        aplicar(lote(0,List.of(cambio("AGREGAR","BITACORA_CONSULTAR",null)),List.of()),403);
        facultad("PLANIFICACION_CONSULTAR",periodoB);
        aplicar(lote(0,List.of(cambio("AGREGAR","JORNADAS_CONSULTAR",null),cambio("AGREGAR","PLANIFICACION_CONSULTAR",periodoB)),List.of()),403);
        assertThat(db.queryForObject("SELECT count(*) FROM concesion_permiso WHERE usuario_id=?",Integer.class,usuario)).isZero();
    }
    @Test void rolCompartidoImpactoVersionadoYConflictoDeRevision() throws Exception {
        UUID r=rol("MUNICIPAL",List.of("JORNADAS_CONSULTAR"),null);aplicar(lote(0,List.of(),List.of(cambioRol("ASIGNAR",r,null))),200);
        var e=definicion(1,"Consulta ajustada", "MUNICIPAL",List.of("RECLAMO_CONSULTAR"),null);
        var p=api(jwtAdmin,"POST",BASE+"/roles/"+r+"/previsualizacion",e,200);assertThat(p.get("afectados").size()).isEqualTo(1);
        e.put("confirmacion",p.get("confirmacion").asText());api(jwtAdmin,"PUT",BASE+"/roles/"+r,e,200);
        api(jwtUsuario,"GET","/api/jornadas",null,403);assertThat(api(jwtUsuario,"GET","/api/autenticacion/capacidades",null,200).get("municipales").toString()).contains("RECLAMO_CONSULTAR").doesNotContain("JORNADAS_CONSULTAR");
        assertThat(db.queryForObject("SELECT count(*) FROM version_rol_qa WHERE rol_id=?",Integer.class,r)).isEqualTo(2);
        api(jwtAdmin,"PUT",BASE+"/roles/"+r,e,200); // Reintento exacto, sin nueva versión.
        aplicar(lote(1,List.of(cambio("AGREGAR","EMPRESAS_CONSULTAR",null)),List.of()),409);
    }
    @Test void protegeAdministradoresAutoEscaladaYManipulacionDeContrato() throws Exception {
        var l=lote(0,List.of(cambio("AGREGAR","JORNADAS_CONSULTAR",null)),List.of());
        api(jwtAdmin,"POST",BASE+"/cuentas/"+admin+"/lotes",l,403);
        grant(otro,"USUARIOS_CONSULTAR");api(jwtAdmin,"POST",BASE+"/cuentas/"+otro+"/lotes",l,403);
        aplicar(lote(0,List.of(cambio("AGREGAR","PERMISOS_ADMINISTRAR",null)),List.of()),403);
        var falso=new LinkedHashMap<>(l);falso.put("permisosEfectivos",List.of("PERMISOS_ADMINISTRAR"));aplicar(falso,400);
        api(jwtUsuario,"GET",BASE+"/roles",null,403);api(null,"GET",BASE+"/roles",null,401);
    }
    @Test void periodoEmpresaHistoricoYSoporteRealConBloqueo() throws Exception {
        UUID r=rol("PERIODO",List.of("PLANIFICACION_CONSULTAR","JORNADA_PROGRAMAR"),periodo);
        aplicar(lote(0,List.of(),List.of(cambioRol("ASIGNAR",r,periodoB))),403);
        aplicar(lote(0,List.of(),List.of(cambioRol("ASIGNAR",r,periodo))),200);
        api(jwtUsuario,"GET","/api/empresa/periodos-servicio",null,200);
        assertThat(api(jwtUsuario,"GET","/api/autenticacion/capacidades",null,200).get("periodos").toString()).contains(periodo.toString()).doesNotContain(periodoB.toString());
        // El contrato existente de programación usa FOR SHARE sobre la vista y FK de concesión real.
        UUID ruta=UUID.randomUUID(),v=UUID.randomUUID();db.update("INSERT INTO ruta VALUES (?,?,?,true,now(),now())",ruta,"QA-"+ruta,"Ruta sintética");
        db.update("INSERT INTO ruta_version VALUES (?,?,1,ST_GeomFromText('LINESTRING(-63 -17,-63.01 -17.01)',4326),'2020-01-01',NULL,NULL,now())",v,ruta);
        var cuerpo=Map.of("solicitudId",UUID.randomUUID(),"rutaVersionId",v,"inicioProgramado","2030-01-01T12:00:00Z");
        api(jwtUsuario,"POST","/api/empresa/periodos/"+periodo+"/jornadas",cuerpo,200);
        aplicar(lote(1,List.of(cambio("EXCLUIR","JORNADA_PROGRAMAR",periodo)),List.of()),200);
        api(jwtUsuario,"POST","/api/empresa/periodos/"+periodo+"/jornadas",cuerpo,403);
        // Un soporte interno no amplía histórico ni exige facultad histórica al excluir una base sin ampliación.
        UUID personaLimitada=UUID.randomUUID(),limitado=usuario(personaLimitada,"administrador sin histórico");
        grant(limitado,"USUARIOS_CONSULTAR");grant(limitado,"PERMISOS_ADMINISTRAR");
        db.update("INSERT INTO facultad_delegacion(id,administrador_id,permiso,periodo_servicio_id,permite_historico,motivo,operador_local) VALUES (?,?,'PLANIFICACION_CONSULTAR',?,false,'SYNTHETIC QA DATA','fixture')",UUID.randomUUID(),limitado,periodo);
        UUID personaOtra=db.queryForObject("SELECT persona_natural_id FROM usuario WHERE id=?",UUID.class,otro);
        db.update("INSERT INTO vinculo_persona_empresa VALUES (?,?,?,DATE '2020-01-01',NULL,true,now(),now())",UUID.randomUUID(),personaOtra,empresa);
        UUID sinHistorico=rol("PERIODO",List.of("PLANIFICACION_CONSULTAR"),periodo);String jwtLimitado=token(limitado,personaLimitada);
        String urlOtro=BASE+"/cuentas/"+otro+"/lotes";
        api(jwtLimitado,"POST",urlOtro,lote(0,List.of(),List.of(Map.of("accion","ASIGNAR","rolId",sinHistorico,"periodoServicioId",periodo,"incluyeHistorico",false))),200);
        var noHist=Map.of("permiso","PLANIFICACION_CONSULTAR","periodoServicioId",periodo,"incluyeHistorico",false);
        api(jwtLimitado,"POST",urlOtro,lote(1,List.of(Map.of("accion","EXCLUIR","clave",noHist)),List.of()),200);
        api(jwtLimitado,"POST",urlOtro,lote(2,List.of(Map.of("accion","RETIRAR_EXCLUSION","clave",noHist)),List.of()),200);
        var quitar=definicion(1,"SYNTHETIC QA DATA intervalo 2","PERIODO",List.of("JORNADA_PROGRAMAR"),periodo);
        var vista2=api(jwtAdmin,"POST",BASE+"/roles/"+sinHistorico+"/previsualizacion",quitar,200);quitar.put("confirmacion",vista2.get("confirmacion").asText());api(jwtAdmin,"PUT",BASE+"/roles/"+sinHistorico,quitar,200);
        var reponer=definicion(2,"SYNTHETIC QA DATA intervalo 3","PERIODO",List.of("PLANIFICACION_CONSULTAR","JORNADA_PROGRAMAR"),periodo);
        var vista3=api(jwtAdmin,"POST",BASE+"/roles/"+sinHistorico+"/previsualizacion",reponer,200);reponer.put("confirmacion",vista3.get("confirmacion").asText());api(jwtAdmin,"PUT",BASE+"/roles/"+sinHistorico,reponer,200);
        assertThat(db.queryForObject("SELECT b.otorgado_en=v.registrada_en FROM base_rol_permiso_qa b JOIN version_rol_qa v ON v.rol_id=b.rol_id AND v.numero=3 WHERE b.rol_id=? AND b.usuario_id=? AND b.permiso='PLANIFICACION_CONSULTAR'",Boolean.class,sinHistorico,otro)).isTrue();
        assertThat(db.queryForObject("SELECT b.otorgado_en=v.registrada_en FROM base_rol_permiso_qa b JOIN version_rol_qa v ON v.rol_id=b.rol_id AND v.numero=2 WHERE b.rol_id=? AND b.usuario_id=? AND b.permiso='JORNADA_PROGRAMAR'",Boolean.class,sinHistorico,otro)).isTrue();
        assertThat(db.queryForObject("SELECT c.otorgado_en>=v.registrada_en AND NOT c.incluye_historico FROM concesion_periodo_efectiva c JOIN version_rol_qa v ON v.rol_id=? AND v.numero=3 WHERE c.usuario_id=? AND c.periodo_servicio_id=? AND c.permiso='PLANIFICACION_CONSULTAR'",Boolean.class,sinHistorico,otro,periodo)).isTrue();
    }
    @Test void concurrenciaMismaRevisionSoloUnLoteYAuditoriaPorPermiso() throws Exception {
        var a=lote(0,List.of(cambio("AGREGAR","JORNADAS_CONSULTAR",null)),List.of());var b=lote(0,List.of(cambio("AGREGAR","RECLAMO_CONSULTAR",null)),List.of());
        try(var pool=Executors.newFixedThreadPool(2)) {
            var tareas=List.of(a,b).stream().map(l->pool.submit(()->mvc.perform(post(cuentaUrl()+"/lotes").header("Authorization","Bearer "+jwtAdmin).contentType("application/json").content(json.writeValueAsString(l))).andReturn().getResponse().getStatus())).toList();
            assertThat(List.of(tareas.get(0).get(),tareas.get(1).get())).containsExactlyInAnyOrder(200,409);
        }
        assertThat(db.queryForObject("SELECT count(*) FROM concesion_permiso WHERE usuario_id=? AND revocado_en IS NULL",Integer.class,usuario)).isEqualTo(1);
        assertThat(api(jwtAdmin,"GET",cuentaUrl(),null,200).get("historial").size()).isEqualTo(1);
    }
}
