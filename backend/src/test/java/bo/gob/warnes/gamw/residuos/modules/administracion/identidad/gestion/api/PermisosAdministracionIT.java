package bo.gob.warnes.gamw.residuos.modules.administracion.identidad.gestion.api;

import bo.gob.warnes.gamw.residuos.modules.administracion.identidad.gestion.dominio.RepositorioAdministracionUsuarios;
import bo.gob.warnes.gamw.residuos.shared.config.IntegracionPostgresV8;
import bo.gob.warnes.gamw.residuos.shared.security.EmisorTokensJwt;
import java.sql.Timestamp;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.*;
import java.util.concurrent.*;
import org.junit.jupiter.api.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.dao.DataAccessException;
import org.springframework.dao.DataAccessResourceFailureException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.bean.override.mockito.MockitoSpyBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;
import static org.assertj.core.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;

/**
 * CU-03 / RF-02: permisos técnicos explícitos (concesión municipal y por periodo), delegación acotada por facultad_delegacion,
 * revocación inmediata con JWT vigentes e historia. Facultades y concesiones SINTÉTICAS solo en esta prueba aislada; ningún catálogo
 * institucional de roles ni política de delegación (D1/PENDING-12). La BD efímera se comparte: solo se afirman IDs propios.
 */
@SpringBootTest(properties="spring.config.import=")
@AutoConfigureMockMvc
class PermisosAdministracionIT extends IntegracionPostgresV8 {
    @Autowired MockMvc mvc;
    @Autowired ObjectMapper json;
    @Autowired JdbcTemplate jdbc;
    @Autowired PasswordEncoder codificador;
    @Autowired EmisorTokensJwt emisor;
    @MockitoSpyBean RepositorioAdministracionUsuarios repositorio;
    static final String A="/api/administracion/identidad",CLAVE="clave-sintetica-larga",CONDUCTOR="00000000-0000-4000-8000-000000000002";
    private final String marca=UUID.randomUUID().toString().substring(0,8);
    private final UUID empresaA=UUID.randomUUID(),empresaB=UUID.randomUUID(),periodoA=UUID.randomUUID(),periodoB=UUID.randomUUID(),
        ruta=UUID.randomUUID(),versionRuta=UUID.randomUUID();
    private UUID admin,admin2,adminSinFacultad,consulta,objetivo,segundo;
    private UUID jornadaPreviaA,jornadaB;

    @BeforeEach void fixtures() {
        for(UUID e:List.of(empresaA,empresaB)) jdbc.update("INSERT INTO empresa_operadora VALUES (?,NULL,?,NULL,true,now(),now())",e,"SINTETICA-CU03-"+e);
        jdbc.update("INSERT INTO periodo_servicio VALUES (?,?,DATE '2026-01-01',DATE '2035-12-31',true,now(),now())",periodoA,empresaA);
        jdbc.update("INSERT INTO periodo_servicio VALUES (?,?,DATE '2026-01-01',DATE '2035-12-31',true,now(),now())",periodoB,empresaB);
        jdbc.update("INSERT INTO ruta VALUES (?,?,?,true,now(),now())",ruta,"SINTETICA-CU03-"+ruta,"Ruta sintética no oficial");
        jdbc.update("INSERT INTO ruta_version VALUES (?,?,1,ST_GeomFromText('LINESTRING(-10 20,-11 21)',4326),'2025-01-01T00:00:00Z',NULL,NULL,now())",versionRuta,ruta);
        Instant futuro=Instant.now().plus(10,ChronoUnit.DAYS).truncatedTo(ChronoUnit.SECONDS);
        jornadaPreviaA=jornada(periodoA,futuro); jornadaB=jornada(periodoB,futuro);
        admin=cuenta("admin","USUARIOS_CONSULTAR","PERMISOS_ADMINISTRAR");
        admin2=cuenta("admin2","USUARIOS_CONSULTAR","PERMISOS_ADMINISTRAR");
        adminSinFacultad=cuenta("adminsf","USUARIOS_CONSULTAR","PERMISOS_ADMINISTRAR");
        consulta=cuenta("consulta","USUARIOS_CONSULTAR");
        for(UUID a:List.of(admin,admin2)) {
            facultad(a,"JORNADAS_CONSULTAR",null,false);
            facultad(a,"JORNADA_PROGRAMAR",periodoA,true);
        }
        facultad(admin,"RECLAMO_CONSULTAR",null,false);
        objetivo=cuenta("objetivo");
        segundo=cuenta("segundo");
    }
    @AfterEach void restaurar() { reset(repositorio); }
    UUID jornada(UUID periodo,Instant inicio) {
        UUID id=UUID.randomUUID();
        jdbc.update("INSERT INTO jornada VALUES (?,?,?,?,NULL,NULL,NULL,true,now(),now())",id,periodo,versionRuta,Timestamp.from(inicio));
        return id;
    }
    UUID cuenta(String etiqueta,String... permisos) {
        UUID persona=UUID.randomUUID(),id=UUID.randomUUID();
        jdbc.update("INSERT INTO persona_natural VALUES (?,?,?,'Paterno','Materno',NULL,true,now(),now())",persona,"P3-"+persona,"Persona "+etiqueta);
        jdbc.update("INSERT INTO usuario VALUES (?,?,?,?,true,now(),now())",id,persona,"p3-"+etiqueta+"-"+marca,codificador.encode(CLAVE));
        for(String p:permisos) jdbc.update("INSERT INTO concesion_permiso(id,usuario_id,permiso,alcance,operador_local,motivo) VALUES (?,?,?,'MUNICIPAL_GAMW','prueba-sintetica','fixture sintético')",UUID.randomUUID(),id,p);
        return id;
    }
    void facultad(UUID administrador,String permiso,UUID periodo,boolean historico) {
        jdbc.update("INSERT INTO facultad_delegacion(id,administrador_id,permiso,periodo_servicio_id,permite_historico,motivo,operador_local) VALUES (?,?,?,?,?,'facultad sintética de prueba','prueba-sintetica')",
            UUID.randomUUID(),administrador,permiso,periodo,historico);
    }
    String token(UUID u) { return emisor.emitir(u,UUID.randomUUID(),"no-confiable").token(); }
    int estado(String t,String metodo,String ruta) throws Exception {
        MockHttpServletRequestBuilder b=metodo.equals("GET")?get(ruta):post(ruta);
        return mvc.perform(b.header("Authorization","Bearer "+t)).andReturn().getResponse().getStatus();
    }
    JsonNode llamar(UUID u,String metodo,String ruta,Object cuerpo,int estado) throws Exception { return llamar(token(u),metodo,ruta,cuerpo,estado); }
    JsonNode llamar(String t,String metodo,String ruta,Object cuerpo,int estado) throws Exception {
        MockHttpServletRequestBuilder b=switch(metodo) { case "GET"->get(ruta); case "PATCH"->patch(ruta); default->post(ruta); };
        if(t!=null) b=b.header("Authorization","Bearer "+t);
        if(cuerpo!=null) b=b.contentType("application/json").content(cuerpo instanceof String s?s:json.writeValueAsString(cuerpo));
        var r=mvc.perform(b).andReturn().getResponse();
        assertThat(r.getStatus()).as("%s %s → %s",metodo,ruta,r.getContentAsString()).isEqualTo(estado);
        assertThat(r.getContentAsString()).as("sin credenciales").doesNotContain("$2a$","$2b$","$2y$","contrasena_hash","contrasenaHash",CLAVE);
        return r.getContentAsString().isBlank()?null:json.readTree(r.getContentAsString());
    }
    static Map<String,Object> otorgar(String permiso,UUID periodo,boolean historico,String motivo) {
        var m=new LinkedHashMap<String,Object>(); m.put("permiso",permiso); m.put("periodoServicioId",periodo); m.put("incluyeHistorico",historico); m.put("motivo",motivo); return m;
    }
    static Map<String,Object> revocar(boolean porPeriodo,String motivo) { var m=new LinkedHashMap<String,Object>(); m.put("porPeriodo",porPeriodo); m.put("motivo",motivo); return m; }
    int municipales(UUID u) { return jdbc.queryForObject("SELECT count(*) FROM concesion_permiso WHERE usuario_id=?",Integer.class,u); }
    int periodicas(UUID u) { return jdbc.queryForObject("SELECT count(*) FROM concesion_periodo_operador WHERE usuario_id=?",Integer.class,u); }
    int vigentes(UUID u,String permiso) {
        return jdbc.queryForObject("SELECT (SELECT count(*) FROM concesion_permiso WHERE usuario_id=? AND permiso=? AND revocado_en IS NULL)+(SELECT count(*) FROM concesion_periodo_operador WHERE usuario_id=? AND permiso=? AND revocado_en IS NULL)",Integer.class,u,permiso,u,permiso);
    }
    int actuaciones(UUID u,String tipo) { return jdbc.queryForObject("SELECT count(*) FROM actuacion_administrativa WHERE usuario_objetivo_id=? AND tipo=?",Integer.class,u,tipo); }
    UUID otorgada(UUID actor,UUID u,String permiso,UUID periodo,boolean historico) throws Exception {
        return UUID.fromString(llamar(actor,"POST",A+"/usuarios/"+u+"/permisos",otorgar(permiso,periodo,historico,"Otorgamiento sintético"),200).get("id").asText());
    }

    @Test void listadoTecnicoDeConcesionesYFacultadesSinRolesNiCredenciales() throws Exception {
        UUID m=otorgada(admin,objetivo,"JORNADAS_CONSULTAR",null,false),p=otorgada(admin,objetivo,"JORNADA_PROGRAMAR",periodoA,false);
        var lista=llamar(admin,"GET",A+"/usuarios/"+objetivo+"/permisos",null,200).get("registros");
        var porId=new HashMap<String,JsonNode>(); lista.forEach(n -> porId.put(n.get("id").asText(),n));
        assertThat(porId).containsOnlyKeys(m.toString(),p.toString());
        assertThat(porId.get(m.toString()).get("permiso").asText()).isEqualTo("JORNADAS_CONSULTAR");
        assertThat(porId.get(m.toString()).get("periodoServicioId").isNull()).as("ámbito municipal").isTrue();
        assertThat(porId.get(p.toString()).get("periodoServicioId").asText()).as("ámbito por periodo").isEqualTo(periodoA.toString());
        assertThat(porId.get(p.toString()).get("incluyeHistorico").asBoolean()).isFalse();
        // Opciones muestran solo las facultades propias del actor, con su ámbito; no hay catálogo de roles.
        var op=llamar(admin,"GET",A+"/opciones",null,200);
        assertThat(op.get("puedeAdministrarPermisos").asBoolean()).isTrue();
        var facultades=new HashSet<String>(); op.get("facultades").forEach(f -> facultades.add(f.get("permiso").asText()+"@"+(f.get("periodoServicioId").isNull()?"MUNICIPAL":f.get("periodoServicioId").asText())));
        assertThat(facultades).containsExactlyInAnyOrder("JORNADAS_CONSULTAR@MUNICIPAL","RECLAMO_CONSULTAR@MUNICIPAL","JORNADA_PROGRAMAR@"+periodoA);
        assertThat(op.get("pendientes").asText()).contains("Roles");
        assertThat(llamar(adminSinFacultad,"GET",A+"/opciones",null,200).get("facultades")).isEmpty();
        assertThat(llamar(consulta,"GET",A+"/opciones",null,200).get("facultades")).as("sin PERMISOS_ADMINISTRAR no se exponen facultades").isEmpty();
        // Sin PERMISOS_ADMINISTRAR no se listan concesiones; cuenta inexistente 404; página inválida 400.
        llamar(consulta,"GET",A+"/usuarios/"+objetivo+"/permisos",null,403);
        llamar(objetivo,"GET",A+"/usuarios/"+objetivo+"/permisos",null,403);
        llamar(admin,"GET",A+"/usuarios/"+UUID.randomUUID()+"/permisos",null,404);
        llamar(admin,"GET",A+"/usuarios/"+objetivo+"/permisos?desplazamiento=-1",null,400);
        // Concesión otorgada no convierte al objetivo en administrador: no gestiona cuentas ni permisos.
        llamar(objetivo,"GET",A+"/usuarios",null,403);
        llamar(objetivo,"POST",A+"/usuarios/"+segundo+"/permisos",otorgar("JORNADAS_CONSULTAR",null,false,"Intento"),403);
        assertThat(jdbc.queryForObject("SELECT count(*) FROM facultad_delegacion WHERE administrador_id=?",Integer.class,objetivo)).as("no se delegan facultades").isZero();
    }

    @Test void otorgamientoExplicitoSeAplicaAlJwtVigenteSoloEnElAmbitoConcedido() throws Exception {
        String t=token(objetivo);
        assertThat(estado(t,"GET","/api/jornadas")).isEqualTo(403);
        assertThat(estado(t,"GET","/api/empresa/periodos-servicio")).isEqualTo(403);
        UUID m=otorgada(admin,objetivo,"JORNADAS_CONSULTAR",null,false);
        assertThat(estado(t,"GET","/api/jornadas")).as("mismo JWT, concesión persistida").isEqualTo(200);
        assertThat(estado(t,"GET","/api/personas")).as("otro módulo sigue cerrado").isEqualTo(403);
        var fila=jdbc.queryForMap("SELECT alcance,operador_local,motivo,revocado_en FROM concesion_permiso WHERE id=?",m);
        assertThat(fila).containsEntry("alcance","MUNICIPAL_GAMW").containsEntry("operador_local","HTTP_USUARIO:"+admin).containsEntry("motivo","Otorgamiento sintético");
        assertThat(fila.get("revocado_en")).isNull();
        var act=jdbc.queryForMap("SELECT actor_usuario_id,motivo,posterior::text p FROM actuacion_administrativa WHERE usuario_objetivo_id=? AND tipo='PERMISO_OTORGAR'",objetivo);
        assertThat(act).containsEntry("actor_usuario_id",admin).containsEntry("motivo","Otorgamiento sintético");
        assertThat(act.get("p").toString()).contains(m.toString(),"JORNADAS_CONSULTAR");
        // Concesión por periodo A: no abre el periodo B de otra empresa ni la consulta municipal de empresa.
        otorgada(admin,objetivo,"JORNADA_PROGRAMAR",periodoA,false);
        var periodos=llamar(t,"GET","/api/empresa/periodos-servicio",null,200);
        assertThat(periodos.toString()).contains(periodoA.toString()).doesNotContain(periodoB.toString());
        assertThat(estado(t,"GET","/api/empresa/periodos/"+periodoA+"/referencias")).isEqualTo(200);
        assertThat(estado(t,"GET","/api/empresa/periodos/"+periodoB+"/referencias")).isEqualTo(403);
        assertThat(estado(t,"GET","/api/empresa/jornadas/"+jornadaB)).isEqualTo(403);
        assertThat(estado(t,"GET","/api/empresa/jornadas/"+jornadaPreviaA+"/recursos")).as("PROGRAMAR no concede ASIGNAR").isEqualTo(403);
        // Sin histórico: la jornada creada antes de la concesión queda fuera; con histórico explícito (facultad lo permite) se abre.
        assertThat(estado(t,"GET","/api/empresa/jornadas/"+jornadaPreviaA)).as("sin acceso histórico implícito").isEqualTo(403);
        String t2=token(segundo);
        otorgada(admin,segundo,"JORNADA_PROGRAMAR",periodoA,true);
        assertThat(estado(t2,"GET","/api/empresa/jornadas/"+jornadaPreviaA)).as("histórico explícito").isEqualTo(200);
        assertThat(estado(t2,"GET","/api/empresa/jornadas/"+jornadaB)).isEqualTo(403);
    }

    @Test void escaladaAmbitosInvalidosYObjetivosNoElegiblesSeRechazanSinCambios() throws Exception {
        UUID adminProtegido=admin2,inactiva=cuenta("inactiva");
        jdbc.update("UPDATE usuario SET activo=false,actualizado_en=clock_timestamp() WHERE id=?",inactiva);
        int m=municipales(objetivo),p=periodicas(objetivo);
        String ruta=A+"/usuarios/"+objetivo+"/permisos";
        // Fuera de facultad, administrativos (no delegables), inexistentes o nulos: 403, sin concesión implícita.
        for(String permiso:new String[]{"FISCALIZACION_EMITIR","PERMISOS_ADMINISTRAR","USUARIOS_GESTIONAR","USUARIOS_CONSULTAR","INEXISTENTE_SINTETICO","",null})
            llamar(admin,"POST",ruta,otorgar(permiso,null,false,"Escalada"),403);
        // Ámbitos incoherentes: municipal con histórico, permiso municipal por periodo, permiso de empresa sin periodo, periodo sin facultad.
        llamar(admin,"POST",ruta,otorgar("JORNADAS_CONSULTAR",null,true,"Histórico municipal"),403);
        llamar(admin,"POST",ruta,otorgar("JORNADAS_CONSULTAR",periodoA,false,"Municipal por periodo"),403);
        llamar(admin,"POST",ruta,otorgar("JORNADA_PROGRAMAR",null,false,"Empresa sin periodo"),403);
        llamar(admin,"POST",ruta,otorgar("JORNADA_PROGRAMAR",periodoB,false,"Otra empresa"),403);
        llamar(admin,"POST",ruta,otorgar("JORNADA_ASIGNAR",periodoA,false,"Otra capacidad"),403);
        llamar(admin,"POST",ruta,otorgar("JORNADA_PROGRAMAR",UUID.randomUUID(),false,"Periodo inexistente"),403);
        // Histórico más amplio que la facultad: admin2 sí permite histórico; una facultad sin histórico no lo concede.
        facultad(adminSinFacultad,"JORNADA_PROGRAMAR",periodoB,false);
        llamar(adminSinFacultad,"POST",ruta,otorgar("JORNADA_PROGRAMAR",periodoB,true,"Histórico no facultado"),403);
        // Sin facultad local ninguna, aunque tenga PERMISOS_ADMINISTRAR.
        llamar(adminSinFacultad,"POST",ruta,otorgar("JORNADAS_CONSULTAR",null,false,"Sin facultad"),403);
        // Solo consulta, sin PERMISOS_ADMINISTRAR: 403. Facultad sin USUARIOS_CONSULTAR tampoco basta.
        llamar(consulta,"POST",ruta,otorgar("JORNADAS_CONSULTAR",null,false,"Sin permiso"),403);
        UUID soloPermisos=cuenta("solopermisos","PERMISOS_ADMINISTRAR"); facultad(soloPermisos,"JORNADAS_CONSULTAR",null,false);
        llamar(soloPermisos,"POST",ruta,otorgar("JORNADAS_CONSULTAR",null,false,"Sin consulta"),403);
        // Auto-administración, administrador protegido, cuenta inactiva (409) e inexistente (404).
        llamar(admin,"POST",A+"/usuarios/"+admin+"/permisos",otorgar("JORNADAS_CONSULTAR",null,false,"Auto"),403);
        llamar(admin,"POST",A+"/usuarios/"+adminProtegido+"/permisos",otorgar("JORNADAS_CONSULTAR",null,false,"Protegido"),403);
        llamar(admin,"POST",A+"/usuarios/"+inactiva+"/permisos",otorgar("JORNADAS_CONSULTAR",null,false,"Inactiva"),409);
        llamar(admin,"POST",A+"/usuarios/"+UUID.randomUUID()+"/permisos",otorgar("JORNADAS_CONSULTAR",null,false,"Inexistente"),404);
        // Contrato: motivo obligatorio, campos ajenos (alcance/usuario/actor) rechazados, JSON malformado.
        llamar(admin,"POST",ruta,otorgar("JORNADAS_CONSULTAR",null,false," "),400);
        for(String campo:List.of("alcance","usuarioId","actorUsuarioId","operadorLocal")) {
            var e=otorgar("JORNADAS_CONSULTAR",null,false,"Campo ajeno"); e.put(campo,"MUNICIPAL_GAMW");
            llamar(admin,"POST",ruta,e,400);
        }
        llamar(admin,"POST",ruta,"{malformado",400);
        assertThat(mvc.perform(post(ruta).contentType("application/json").content(json.writeValueAsString(otorgar("JORNADAS_CONSULTAR",null,false,"Anónimo")))).andReturn().getResponse().getStatus()).isIn(401,403);
        assertThat(municipales(objetivo)).isEqualTo(m);
        assertThat(periodicas(objetivo)).isEqualTo(p);
        assertThat(municipales(inactiva)+periodicas(inactiva)+municipales(admin)-2).isZero();
        assertThat(actuaciones(objetivo,"PERMISO_OTORGAR")+actuaciones(inactiva,"PERMISO_OTORGAR")+actuaciones(admin,"PERMISO_OTORGAR")+actuaciones(adminProtegido,"PERMISO_OTORGAR")).isZero();
    }

    @Test void autenticacionValidaYFuncionOperativaNoConcedenPrivilegios() throws Exception {
        // Persona con vínculo a empresa y función CONDUCTOR, cuenta activa y JWT válido, sin concesiones.
        UUID conductor=cuenta("conductor"),persona=jdbc.queryForObject("SELECT persona_natural_id FROM usuario WHERE id=?",UUID.class,conductor),vinculo=UUID.randomUUID();
        jdbc.update("INSERT INTO vinculo_persona_empresa VALUES (?,?,?,DATE '2026-01-01',NULL,true,now(),now())",vinculo,persona,empresaA);
        jdbc.update("INSERT INTO vinculo_persona_funcion VALUES (?,'"+CONDUCTOR+"')",vinculo);
        String t=token(conductor);
        for(String ruta:List.of("/api/jornadas","/api/empresa/periodos-servicio","/api/empresa/jornadas","/api/empresa/periodos/"+periodoA+"/referencias",
                "/api/reclamos-institucionales",A+"/usuarios",A+"/opciones",A+"/usuarios/"+objetivo+"/permisos"))
            assertThat(estado(t,"GET",ruta)).as("GET %s sin concesión",ruta).isEqualTo(403);
        llamar(t,"POST",A+"/usuarios/"+objetivo+"/permisos",otorgar("JORNADAS_CONSULTAR",null,false,"Intento"),403);
        assertThat(municipales(conductor)+periodicas(conductor)).isZero();
    }

    @Test void revocacionInmediataConservaHistoriaYExigeLaMismaFacultad() throws Exception {
        String t=token(objetivo);
        UUID m=otorgada(admin,objetivo,"JORNADAS_CONSULTAR",null,false),p=otorgada(admin,objetivo,"JORNADA_PROGRAMAR",periodoA,false);
        assertThat(estado(t,"GET","/api/jornadas")).isEqualTo(200);
        assertThat(estado(t,"GET","/api/empresa/periodos/"+periodoA+"/referencias")).isEqualTo(200);
        // Ámbito equivocado o concesión ajena: 404. Revocar sin la facultad de ese permiso: 403.
        llamar(admin,"POST",A+"/usuarios/"+objetivo+"/permisos/"+m+"/revocacion",revocar(true,"Ámbito equivocado"),404);
        llamar(admin,"POST",A+"/usuarios/"+segundo+"/permisos/"+m+"/revocacion",revocar(false,"Cuenta equivocada"),404);
        llamar(adminSinFacultad,"POST",A+"/usuarios/"+objetivo+"/permisos/"+m+"/revocacion",revocar(false,"Sin facultad"),403);
        llamar(consulta,"POST",A+"/usuarios/"+objetivo+"/permisos/"+m+"/revocacion",revocar(false,"Sin permiso"),403);
        llamar(admin,"POST",A+"/usuarios/"+objetivo+"/permisos/"+m+"/revocacion",revocar(false," "),400);
        assertThat(vigentes(objetivo,"JORNADAS_CONSULTAR")).isEqualTo(1);
        // Revocación por otro administrador con la misma facultad: efecto inmediato sobre el JWT vigente.
        var r=llamar(admin2,"POST",A+"/usuarios/"+objetivo+"/permisos/"+m+"/revocacion",revocar(false,"Retiro sintético"),200);
        assertThat(r.get("revocadoEn").isNull()).isFalse();
        assertThat(estado(t,"GET","/api/jornadas")).as("mismo JWT tras revocar").isEqualTo(403);
        llamar(admin,"POST",A+"/usuarios/"+objetivo+"/permisos/"+p+"/revocacion",revocar(true,"Retiro por periodo"),200);
        assertThat(estado(t,"GET","/api/empresa/periodos/"+periodoA+"/referencias")).isEqualTo(403);
        // Historia: filas conservadas con actor/motivo; repetir no duplica auditoría; un nuevo otorgamiento crea otra fila.
        var fila=jdbc.queryForMap("SELECT revocado_en,revocado_por_local,motivo_revocacion,motivo FROM concesion_permiso WHERE id=?",m);
        assertThat(fila).containsEntry("revocado_por_local","HTTP_USUARIO:"+admin2).containsEntry("motivo_revocacion","Retiro sintético").containsEntry("motivo","Otorgamiento sintético");
        assertThat(actuaciones(objetivo,"PERMISO_REVOCAR")).isEqualTo(2);
        llamar(admin,"POST",A+"/usuarios/"+objetivo+"/permisos/"+m+"/revocacion",revocar(false,"Repetición"),200);
        assertThat(actuaciones(objetivo,"PERMISO_REVOCAR")).isEqualTo(2);
        UUID nueva=otorgada(admin,objetivo,"JORNADAS_CONSULTAR",null,false);
        assertThat(nueva).isNotEqualTo(m);
        assertThat(jdbc.queryForObject("SELECT count(*) FROM concesion_permiso WHERE usuario_id=? AND permiso='JORNADAS_CONSULTAR'",Integer.class,objetivo)).isEqualTo(2);
        assertThatThrownBy(() -> jdbc.update("DELETE FROM concesion_permiso WHERE id=?",m)).isInstanceOf(DataAccessException.class);
        assertThatThrownBy(() -> jdbc.update("UPDATE concesion_permiso SET revocado_en=NULL,revocado_por_local=NULL,motivo_revocacion=NULL WHERE id=?",m)).as("una revocación no se deshace").isInstanceOf(DataAccessException.class);
        assertThatThrownBy(() -> jdbc.update("DELETE FROM actuacion_administrativa WHERE usuario_objetivo_id=?",objetivo)).isInstanceOf(DataAccessException.class);
        // Revocar PERMISOS_ADMINISTRAR o la facultad del actor corta su capacidad con el JWT vigente.
        String ta=token(admin);
        jdbc.update("UPDATE facultad_delegacion SET revocado_en=clock_timestamp(),revocado_por_local='prueba-sintetica',motivo_revocacion='retiro de facultad sintética' WHERE administrador_id=? AND permiso='JORNADAS_CONSULTAR' AND revocado_en IS NULL",admin);
        llamar(ta,"POST",A+"/usuarios/"+objetivo+"/permisos/"+nueva+"/revocacion",revocar(false,"Sin facultad vigente"),403);
        llamar(ta,"POST",A+"/usuarios/"+segundo+"/permisos",otorgar("JORNADAS_CONSULTAR",null,false,"Sin facultad vigente"),403);
        jdbc.update("UPDATE concesion_permiso SET revocado_en=clock_timestamp(),revocado_por_local='prueba-sintetica',motivo_revocacion='revocación sintética' WHERE usuario_id=? AND permiso='PERMISOS_ADMINISTRAR' AND revocado_en IS NULL",admin);
        llamar(ta,"POST",A+"/usuarios/"+segundo+"/permisos",otorgar("RECLAMO_CONSULTAR",null,false,"Sin PERMISOS_ADMINISTRAR"),403);
        assertThat(llamar(ta,"GET",A+"/opciones",null,200).get("puedeAdministrarPermisos").asBoolean()).isFalse();
        assertThat(vigentes(objetivo,"JORNADAS_CONSULTAR")).isEqualTo(1);
        assertThat(vigentes(segundo,"JORNADAS_CONSULTAR")+vigentes(segundo,"RECLAMO_CONSULTAR")).isZero();
    }

    @Test void cambiosDeEstadoNoRestauranNiEludenPermisos() throws Exception {
        UUID gestor=cuenta("gestor","USUARIOS_CONSULTAR","USUARIOS_GESTIONAR");
        String t=token(objetivo);
        UUID revocada=otorgada(admin,objetivo,"RECLAMO_CONSULTAR",null,false),vigente=otorgada(admin,objetivo,"JORNADAS_CONSULTAR",null,false);
        llamar(admin,"POST",A+"/usuarios/"+objetivo+"/permisos/"+revocada+"/revocacion",revocar(false,"Retiro previo"),200);
        assertThat(estado(t,"GET","/api/jornadas")).isEqualTo(200);
        assertThat(estado(t,"GET","/api/reclamos-institucionales")).isEqualTo(403);
        llamar(gestor,"PATCH",A+"/usuarios/"+objetivo+"/estado",Map.of("activo",false,"motivo","Baja sintética"),200);
        // Inactiva: el JWT deja de servir aunque haya concesión vigente; no recibe nuevos permisos; no se reactiva.
        assertThat(estado(t,"GET","/api/jornadas")).isEqualTo(401);
        llamar(admin,"POST",A+"/usuarios/"+objetivo+"/permisos",otorgar("RECLAMO_CONSULTAR",null,false,"A cuenta inactiva"),409);
        llamar(gestor,"PATCH",A+"/usuarios/"+objetivo+"/estado",Map.of("activo",true,"motivo","Reactivar"),409);
        // La concesión vigente de una cuenta inactiva sí puede retirarse (limpieza auditada).
        llamar(admin,"POST",A+"/usuarios/"+objetivo+"/permisos/"+vigente+"/revocacion",revocar(false,"Retiro tras baja"),200);
        assertThat(jdbc.queryForObject("SELECT revocado_en IS NOT NULL FROM concesion_permiso WHERE id=?",Boolean.class,revocada)).as("la baja no restaura lo revocado").isTrue();
        assertThat(vigentes(objetivo,"RECLAMO_CONSULTAR")+vigentes(objetivo,"JORNADAS_CONSULTAR")).isZero();
        assertThat(jdbc.queryForObject("SELECT activo FROM usuario WHERE id=?",Boolean.class,objetivo)).isFalse();
        // Un cambio de nombre no altera concesiones ni facultades.
        int antes=municipales(segundo);
        otorgada(admin,segundo,"JORNADAS_CONSULTAR",null,false);
        jdbc.update("UPDATE usuario SET nombre_usuario=?,actualizado_en=clock_timestamp() WHERE id=?","p3-renombrado-"+marca,segundo);
        assertThat(municipales(segundo)).isEqualTo(antes+1);
        assertThat(estado(token(segundo),"GET","/api/jornadas")).isEqualTo(200);
    }

    @Test void duplicadosYSolicitudesConcurrentesDejanUnaSolaConcesionYAuditoria() throws Exception {
        otorgada(admin,objetivo,"JORNADAS_CONSULTAR",null,false);
        llamar(admin2,"POST",A+"/usuarios/"+objetivo+"/permisos",otorgar("JORNADAS_CONSULTAR",null,false,"Duplicado"),409);
        otorgada(admin,objetivo,"JORNADA_PROGRAMAR",periodoA,false);
        llamar(admin,"POST",A+"/usuarios/"+objetivo+"/permisos",otorgar("JORNADA_PROGRAMAR",periodoA,true,"Duplicado ampliando histórico"),409);
        assertThat(vigentes(objetivo,"JORNADAS_CONSULTAR")).isEqualTo(1);
        assertThat(vigentes(objetivo,"JORNADA_PROGRAMAR")).isEqualTo(1);
        assertThat(actuaciones(objetivo,"PERMISO_OTORGAR")).isEqualTo(2);
        // Dos administradores otorgan a la vez el mismo permiso a la misma cuenta: uno 200, otro 409.
        doAnswer(i -> { Object r=i.callRealMethod(); Thread.sleep(400); return r; }).when(repositorio).otorgar(any(),any(),any(),anyBoolean(),any(),any());
        var estados=concurrentes(admin,admin2,A+"/usuarios/"+segundo+"/permisos",otorgar("JORNADAS_CONSULTAR",null,false,"Concurrente"));
        assertThat(estados).containsExactly(200,409);
        assertThat(vigentes(segundo,"JORNADAS_CONSULTAR")).isEqualTo(1);
        assertThat(actuaciones(segundo,"PERMISO_OTORGAR")).as("solo el ganador audita").isEqualTo(1);
        reset(repositorio);
        // Dos revocaciones simultáneas de la misma concesión: ambas responden su estado final y se audita una vez.
        UUID c=UUID.fromString(llamar(admin,"GET",A+"/usuarios/"+segundo+"/permisos",null,200).get("registros").get(0).get("id").asText());
        doAnswer(i -> { Object r=i.callRealMethod(); Thread.sleep(400); return r; }).when(repositorio).revocar(any(),any(),any());
        assertThat(concurrentes(admin,admin2,A+"/usuarios/"+segundo+"/permisos/"+c+"/revocacion",revocar(false,"Revocación concurrente"))).containsExactly(200,200);
        assertThat(vigentes(segundo,"JORNADAS_CONSULTAR")).isZero();
        assertThat(actuaciones(segundo,"PERMISO_REVOCAR")).isEqualTo(1);
    }
    List<Integer> concurrentes(UUID a1,UUID a2,String ruta,Object cuerpo) throws Exception {
        var iniciar=new CountDownLatch(1); var estados=new ArrayList<Integer>();
        String t1=token(a1),t2=token(a2),c=json.writeValueAsString(cuerpo);
        try(var pool=Executors.newFixedThreadPool(2)) {
            var f1=pool.submit(() -> { iniciar.await(); return mvc.perform(post(ruta).header("Authorization","Bearer "+t1).contentType("application/json").content(c)).andReturn().getResponse().getStatus(); });
            var f2=pool.submit(() -> { iniciar.await(); return mvc.perform(post(ruta).header("Authorization","Bearer "+t2).contentType("application/json").content(c)).andReturn().getResponse().getStatus(); });
            iniciar.countDown(); estados.add(f1.get(20,TimeUnit.SECONDS)); estados.add(f2.get(20,TimeUnit.SECONDS));
        }
        return estados.stream().sorted().toList();
    }

    @Test void unFalloDePersistenciaResponde503SinConcesionNiRevocacionParciales() throws Exception {
        String t=token(objetivo);
        doAnswer(i -> { i.callRealMethod(); throw new DataAccessResourceFailureException("Fallo inyectado (prueba)."); }).when(repositorio).auditar(any(),any(),any(),any(),any(),any());
        llamar(admin,"POST",A+"/usuarios/"+objetivo+"/permisos",otorgar("JORNADAS_CONSULTAR",null,false,"Con fallo"),503);
        assertThat(municipales(objetivo)+periodicas(objetivo)).as("concesión revertida").isZero();
        assertThat(estado(t,"GET","/api/jornadas")).isEqualTo(403);
        reset(repositorio);
        UUID c=otorgada(admin,objetivo,"JORNADAS_CONSULTAR",null,false);
        doAnswer(i -> { i.callRealMethod(); throw new DataAccessResourceFailureException("Fallo inyectado (prueba)."); }).when(repositorio).revocar(any(),any(),any());
        llamar(admin,"POST",A+"/usuarios/"+objetivo+"/permisos/"+c+"/revocacion",revocar(false,"Con fallo"),503);
        assertThat(vigentes(objetivo,"JORNADAS_CONSULTAR")).as("revocación revertida").isEqualTo(1);
        assertThat(actuaciones(objetivo,"PERMISO_REVOCAR")).isZero();
        assertThat(actuaciones(objetivo,"PERMISO_OTORGAR")).isEqualTo(1);
        reset(repositorio);
        llamar(admin,"POST",A+"/usuarios/"+objetivo+"/permisos/"+c+"/revocacion",revocar(false,"Reintento"),200);
        assertThat(estado(t,"GET","/api/jornadas")).isEqualTo(403);
    }
}
