package bo.gob.warnes.gamw.residuos.modules.administracion.identidad.gestion.api;

import bo.gob.warnes.gamw.residuos.modules.administracion.identidad.gestion.dominio.RepositorioAdministracionUsuarios;
import bo.gob.warnes.gamw.residuos.shared.config.IntegracionPostgresV8;
import bo.gob.warnes.gamw.residuos.shared.security.EmisorTokensJwt;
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
 * CU-02 / RF-02: administración de cuentas (consulta, PersonaNatural, cambio de nombre de acceso y desactivación) con JWT real y PostgreSQL
 * aislado. Configuración por defecto: provisión manual deshabilitada; reactivación y gestión de administradores bloqueadas (D1/PENDING-12).
 * Cuentas sintéticas; la BD efímera se comparte: solo se afirman IDs propios.
 */
@SpringBootTest(properties="spring.config.import=")
@AutoConfigureMockMvc
class AdministracionCuentasIT extends IntegracionPostgresV8 {
    @Autowired MockMvc mvc;
    @Autowired ObjectMapper json;
    @Autowired JdbcTemplate jdbc;
    @Autowired PasswordEncoder codificador;
    @Autowired EmisorTokensJwt emisor;
    @MockitoSpyBean RepositorioAdministracionUsuarios repositorio;
    static final String A="/api/administracion/identidad",CLAVE="clave-sintetica-larga";
    private final String marca=UUID.randomUUID().toString().substring(0,8);
    private UUID gestor,consulta,sinPermisos,otroGestor,objetivo,personaObjetivo,segundo;

    @BeforeEach void fixtures() {
        gestor=cuenta("gestor","USUARIOS_CONSULTAR","USUARIOS_GESTIONAR");
        otroGestor=cuenta("gestor2","USUARIOS_CONSULTAR","USUARIOS_GESTIONAR");
        consulta=cuenta("consulta","USUARIOS_CONSULTAR");
        sinPermisos=cuenta("sinpermisos","RECLAMO_CONSULTAR");
        objetivo=cuenta("objetivo","RECLAMO_CONSULTAR");
        personaObjetivo=jdbc.queryForObject("SELECT persona_natural_id FROM usuario WHERE id=?",UUID.class,objetivo);
        segundo=cuenta("segundo","RECLAMO_CONSULTAR");
    }
    @AfterEach void restaurar() { reset(repositorio); }
    UUID cuenta(String etiqueta,String... permisos) {
        UUID persona=UUID.randomUUID(),id=UUID.randomUUID();
        jdbc.update("INSERT INTO persona_natural VALUES (?,?,?,'Paterno','Materno',NULL,true,now(),now())",persona,"AC-"+persona,"Persona "+etiqueta);
        jdbc.update("INSERT INTO usuario VALUES (?,?,?,?,true,now(),now())",id,persona,"ac-"+etiqueta+"-"+marca,codificador.encode(CLAVE));
        for(String p:permisos) jdbc.update("INSERT INTO concesion_permiso(id,usuario_id,permiso,alcance,operador_local,motivo) VALUES (?,?,?,'MUNICIPAL_GAMW','prueba-sintetica','fixture sintético')",UUID.randomUUID(),id,p);
        return id;
    }
    String nombre(UUID u) { return jdbc.queryForObject("SELECT nombre_usuario FROM usuario WHERE id=?",String.class,u); }
    String token(UUID u) { return emisor.emitir(u,UUID.randomUUID(),"no-confiable").token(); }
    JsonNode llamar(UUID u,String metodo,String ruta,Object cuerpo,int estado) throws Exception { return llamar(token(u),metodo,ruta,cuerpo,estado); }
    JsonNode llamar(String t,String metodo,String ruta,Object cuerpo,int estado) throws Exception {
        MockHttpServletRequestBuilder b=switch(metodo) { case "GET"->get(ruta); case "PUT"->put(ruta); case "PATCH"->patch(ruta); default->post(ruta); };
        if(t!=null) b=b.header("Authorization","Bearer "+t);
        if(cuerpo!=null) b=b.contentType("application/json").content(cuerpo instanceof String s?s:json.writeValueAsString(cuerpo));
        var r=mvc.perform(b).andReturn().getResponse();
        assertThat(r.getStatus()).as("%s %s → %s",metodo,ruta,r.getContentAsString()).isEqualTo(estado);
        assertThat(r.getContentAsString()).as("sin credenciales en la respuesta").doesNotContain("$2a$","$2b$","$2y$","contrasena_hash","contrasenaHash",CLAVE);
        return r.getContentAsString().isBlank()?null:json.readTree(r.getContentAsString());
    }
    int login(String nombre,String clave) throws Exception {
        return mvc.perform(post("/api/autenticacion/login").contentType("application/json").content(json.writeValueAsString(Map.of("nombreUsuario",nombre,"contrasena",clave))))
            .andReturn().getResponse().getStatus();
    }
    static Map<String,Object> renombrar(String nombre,String motivo) { var m=new LinkedHashMap<String,Object>(); m.put("nombreUsuario",nombre); m.put("motivo",motivo); return m; }
    static Map<String,Object> estado(Boolean activo,String motivo) { var m=new LinkedHashMap<String,Object>(); m.put("activo",activo); m.put("motivo",motivo); return m; }
    int actuaciones(UUID u,String tipo) { return jdbc.queryForObject("SELECT count(*) FROM actuacion_administrativa WHERE usuario_objetivo_id=? AND tipo=?",Integer.class,u,tipo); }

    @Test void consultaCuentaYPersonaNaturalSinExponerCredenciales() throws Exception {
        var c=llamar(consulta,"GET",A+"/usuarios/"+objetivo,null,200);
        assertThat(c.get("id").asText()).isEqualTo(objetivo.toString());
        assertThat(c.get("personaNaturalId").asText()).isEqualTo(personaObjetivo.toString());
        assertThat(c.get("nombreUsuario").asText()).isEqualTo(nombre(objetivo));
        assertThat(c.get("nombres").asText()).isEqualTo("Persona objetivo");
        assertThat(c.get("activo").asBoolean()).isTrue();
        assertThat(c.get("administracionProtegida").asBoolean()).isFalse();
        assertThat(llamar(consulta,"GET",A+"/usuarios/"+gestor,null,200).get("administracionProtegida").asBoolean()).as("cuenta administrativa protegida").isTrue();
        var campos=new HashSet<String>(); c.propertyNames().forEach(campos::add);
        assertThat(campos).doesNotContain("contrasena","contrasenaHash","hash","password");
        // Personas por CI textual exacto (sin búsqueda difusa).
        String ci=jdbc.queryForObject("SELECT ci FROM persona_natural WHERE id=?",String.class,personaObjetivo);
        var p=llamar(consulta,"GET",A+"/personas?ci="+ci,null,200);
        assertThat(p).hasSize(1); assertThat(p.get(0).get("id").asText()).isEqualTo(personaObjetivo.toString());
        assertThat(llamar(consulta,"GET",A+"/personas?ci="+ci.substring(0,6),null,200)).isEmpty();
        llamar(consulta,"GET",A+"/personas?ci="+"9".repeat(201),null,400);
        // Listado paginado: contiene las cuentas, sin credenciales; página inválida 400; cuenta inexistente 404.
        var lista=llamar(consulta,"GET",A+"/usuarios",null,200);
        assertThat(lista.get("registros").size()).isBetween(1,50);
        llamar(consulta,"GET",A+"/usuarios?desplazamiento=-1",null,400);
        llamar(consulta,"GET",A+"/usuarios/"+UUID.randomUUID(),null,404);
        var opciones=llamar(consulta,"GET",A+"/opciones",null,200);
        assertThat(opciones.get("puedeGestionar").asBoolean()).isFalse();
        assertThat(opciones.get("provisionHabilitada").asBoolean()).as("D1/PENDING-12: provisión deshabilitada por defecto").isFalse();
        // Sin USUARIOS_CONSULTAR: 403; anónimo 401/403.
        llamar(sinPermisos,"GET",A+"/usuarios",null,403);
        llamar(sinPermisos,"GET",A+"/usuarios/"+objetivo,null,403);
        assertThat(mvc.perform(get(A+"/usuarios")).andReturn().getResponse().getStatus()).isIn(401,403);
    }

    @Test void cambioDeNombreConservaIdentidadPersonaEHistoriaYExigeUnicidad() throws Exception {
        String antes=nombre(objetivo),nuevo="ac-renombrada-"+marca;
        var fila=jdbc.queryForMap("SELECT id,persona_natural_id,contrasena_hash,creado_en,activo FROM usuario WHERE id=?",objetivo);
        String tokenObjetivo=token(objetivo);
        var c=llamar(gestor,"PUT",A+"/usuarios/"+objetivo,renombrar(nuevo,"Corrección administrativa sintética"),200);
        assertThat(c.get("nombreUsuario").asText()).isEqualTo(nuevo);
        assertThat(c.get("id").asText()).isEqualTo(objetivo.toString());
        assertThat(c.get("personaNaturalId").asText()).isEqualTo(personaObjetivo.toString());
        var despues=jdbc.queryForMap("SELECT id,persona_natural_id,contrasena_hash,creado_en,activo FROM usuario WHERE id=?",objetivo);
        assertThat(despues).as("identidad, persona, credencial y alta sin cambios").isEqualTo(fila);
        // Actuación auditada con actor, motivo y estados anterior/posterior sin credenciales.
        var act=jdbc.queryForMap("SELECT actor_usuario_id,motivo,anterior::text a,posterior::text p FROM actuacion_administrativa WHERE usuario_objetivo_id=? AND tipo='CUENTA_ACTUALIZAR'",objetivo);
        assertThat(act).containsEntry("actor_usuario_id",gestor).containsEntry("motivo","Corrección administrativa sintética");
        assertThat(act.get("a").toString()).contains(antes).doesNotContain("$2");
        assertThat(act.get("p").toString()).contains(nuevo).doesNotContain("$2");
        assertThat(llamar(consulta,"GET",A+"/usuarios/"+objetivo+"/actuaciones",null,200).get("registros").get(0).get("tipo").asText()).isEqualTo("CUENTA_ACTUALIZAR");
        // El acceso usa el nombre nuevo; el JWT vigente sigue identificando a la misma cuenta.
        assertThat(login(nuevo,CLAVE)).isEqualTo(200);
        assertThat(login(antes,CLAVE)).isEqualTo(401);
        llamar(tokenObjetivo,"GET","/api/reclamos-institucionales",null,200);
        // Entradas inválidas, unicidad y campos ajenos: sin cambios ni auditoría.
        for(String invalido:new String[]{""," ","  con-espacios ","x".repeat(101),"con\u0007control"})
            llamar(gestor,"PUT",A+"/usuarios/"+segundo,renombrar(invalido,"motivo"),400);
        llamar(gestor,"PUT",A+"/usuarios/"+segundo,renombrar("ac-valido-"+marca," "),400);
        llamar(gestor,"PUT",A+"/usuarios/"+segundo,renombrar("ac-valido-"+marca,"x".repeat(4001)),400);
        llamar(gestor,"PUT",A+"/usuarios/"+segundo,renombrar(nuevo,"Duplicado"),409);
        for(String campo:List.of("activo","personaNaturalId","contrasena","usuarioId")) {
            var e=renombrar("ac-valido-"+marca,"motivo"); e.put(campo,campo.equals("activo")?false:UUID.randomUUID().toString());
            llamar(gestor,"PUT",A+"/usuarios/"+segundo,e,400);
        }
        llamar(gestor,"PUT",A+"/usuarios/"+segundo,"{malformado",400);
        llamar(gestor,"PUT",A+"/usuarios/"+UUID.randomUUID(),renombrar("ac-x-"+marca,"motivo"),404);
        assertThat(nombre(segundo)).isEqualTo("ac-segundo-"+marca);
        assertThat(actuaciones(segundo,"CUENTA_ACTUALIZAR")).isZero();
        // Sin facultad de gestión, auto-administración y cuentas administrativas protegidas: 403.
        llamar(consulta,"PUT",A+"/usuarios/"+segundo,renombrar("ac-y-"+marca,"motivo"),403);
        llamar(sinPermisos,"PUT",A+"/usuarios/"+segundo,renombrar("ac-y-"+marca,"motivo"),403);
        llamar(gestor,"PUT",A+"/usuarios/"+gestor,renombrar("ac-yo-"+marca,"motivo"),403);
        llamar(gestor,"PUT",A+"/usuarios/"+otroGestor,renombrar("ac-otro-"+marca,"motivo"),403);
        assertThat(nombre(otroGestor)).isEqualTo("ac-gestor2-"+marca);
        // Usuario no se borra (historia conservada).
        assertThatThrownBy(() -> jdbc.update("DELETE FROM usuario WHERE id=?",objetivo)).isInstanceOf(DataAccessException.class);
    }

    @Test void desactivacionInvalidaElAccesoYLosJwtVigentesSinBorrarPersonaNiHistoria() throws Exception {
        String t=token(objetivo),nombreObjetivo=nombre(objetivo);
        llamar(t,"GET","/api/reclamos-institucionales",null,200);
        var persona=jdbc.queryForMap("SELECT * FROM persona_natural WHERE id=?",personaObjetivo);
        int concesiones=jdbc.queryForObject("SELECT count(*) FROM concesion_permiso WHERE usuario_id=?",Integer.class,objetivo);
        llamar(gestor,"PATCH",A+"/usuarios/"+objetivo+"/estado",estado(null,"motivo"),400);
        llamar(gestor,"PATCH",A+"/usuarios/"+objetivo+"/estado",estado(false," "),400);
        llamar(consulta,"PATCH",A+"/usuarios/"+objetivo+"/estado",estado(false,"Sin facultad"),403);
        llamar(gestor,"PATCH",A+"/usuarios/"+otroGestor+"/estado",estado(false,"Administrador protegido"),403);
        llamar(gestor,"PATCH",A+"/usuarios/"+gestor+"/estado",estado(false,"Auto-desactivación"),403);
        var c=llamar(gestor,"PATCH",A+"/usuarios/"+objetivo+"/estado",estado(false,"Baja administrativa sintética"),200);
        assertThat(c.get("activo").asBoolean()).isFalse();
        // El JWT emitido antes deja de servir de inmediato; el acceso con credenciales correctas se rechaza.
        assertThat(mvc.perform(get("/api/reclamos-institucionales").header("Authorization","Bearer "+t)).andReturn().getResponse().getStatus()).isEqualTo(401);
        assertThat(login(nombreObjetivo,CLAVE)).isEqualTo(401);
        // Persona, concesiones e identidad conservadas; actuación registrada una vez; repetir no duplica; reactivar bloqueado.
        assertThat(jdbc.queryForMap("SELECT * FROM persona_natural WHERE id=?",personaObjetivo)).isEqualTo(persona);
        assertThat(jdbc.queryForObject("SELECT count(*) FROM concesion_permiso WHERE usuario_id=?",Integer.class,objetivo)).isEqualTo(concesiones);
        assertThat(actuaciones(objetivo,"CUENTA_DESACTIVAR")).isEqualTo(1);
        llamar(gestor,"PATCH",A+"/usuarios/"+objetivo+"/estado",estado(false,"Repetición"),200);
        assertThat(actuaciones(objetivo,"CUENTA_DESACTIVAR")).isEqualTo(1);
        llamar(gestor,"PATCH",A+"/usuarios/"+objetivo+"/estado",estado(true,"Reactivación"),409);
        assertThat(jdbc.queryForObject("SELECT activo FROM usuario WHERE id=?",Boolean.class,objetivo)).isFalse();
        assertThat(llamar(consulta,"GET",A+"/usuarios/"+objetivo,null,200).get("activo").asBoolean()).isFalse();
    }

    @Test void revocacionInmediataDelGestorYCambiosConcurrentesSinDuplicarNombre() throws Exception {
        String t=token(gestor);
        llamar(t,"PUT",A+"/usuarios/"+objetivo,renombrar("ac-antes-"+marca,"Antes de revocar"),200);
        jdbc.update("UPDATE concesion_permiso SET revocado_en=clock_timestamp(),revocado_por_local='prueba-sintetica',motivo_revocacion='revocación sintética' WHERE usuario_id=? AND permiso='USUARIOS_GESTIONAR' AND revocado_en IS NULL",gestor);
        llamar(t,"PUT",A+"/usuarios/"+objetivo,renombrar("ac-tras-"+marca,"Tras revocar"),403);
        llamar(t,"PATCH",A+"/usuarios/"+objetivo+"/estado",estado(false,"Tras revocar"),403);
        assertThat(llamar(t,"GET",A+"/opciones",null,200).get("puedeGestionar").asBoolean()).isFalse();
        assertThat(nombre(objetivo)).isEqualTo("ac-antes-"+marca);
        // Dos gestores asignan simultáneamente el mismo nombre a dos cuentas distintas: uno 200, otro 409.
        String disputado="ac-disputado-"+marca;
        doAnswer(i -> { i.callRealMethod(); Thread.sleep(400); return null; }).when(repositorio).renombrar(any(),any());
        var iniciar=new CountDownLatch(1); var estados=new ArrayList<Integer>();
        try(var pool=Executors.newFixedThreadPool(2)) {
            String t2=token(otroGestor),t3=token(cuenta("gestor3","USUARIOS_CONSULTAR","USUARIOS_GESTIONAR"));
            var f1=pool.submit(() -> { iniciar.await(); return mvc.perform(put(A+"/usuarios/"+objetivo).header("Authorization","Bearer "+t2).contentType("application/json").content(json.writeValueAsString(renombrar(disputado,"Concurrente A")))).andReturn().getResponse().getStatus(); });
            var f2=pool.submit(() -> { iniciar.await(); return mvc.perform(put(A+"/usuarios/"+segundo).header("Authorization","Bearer "+t3).contentType("application/json").content(json.writeValueAsString(renombrar(disputado,"Concurrente B")))).andReturn().getResponse().getStatus(); });
            iniciar.countDown(); estados.add(f1.get(20,TimeUnit.SECONDS)); estados.add(f2.get(20,TimeUnit.SECONDS));
        }
        assertThat(estados.stream().sorted().toList()).containsExactly(200,409);
        assertThat(jdbc.queryForObject("SELECT count(*) FROM usuario WHERE nombre_usuario=?",Integer.class,disputado)).isEqualTo(1);
        assertThat(jdbc.queryForObject("SELECT count(*) FROM actuacion_administrativa WHERE usuario_objetivo_id IN (?,?) AND motivo IN ('Concurrente A','Concurrente B')",Integer.class,objetivo,segundo)).as("solo el ganador audita").isEqualTo(1);
    }

    @Test void unFalloDePersistenciaResponde503SinCambiosNiAuditoria() throws Exception {
        String antes=nombre(objetivo);
        doAnswer(i -> { i.callRealMethod(); throw new DataAccessResourceFailureException("Fallo inyectado (prueba)."); }).when(repositorio).renombrar(any(),any());
        llamar(gestor,"PUT",A+"/usuarios/"+objetivo,renombrar("ac-fallo-"+marca,"Con fallo"),503);
        assertThat(nombre(objetivo)).as("cambio revertido").isEqualTo(antes);
        doAnswer(i -> { i.callRealMethod(); throw new DataAccessResourceFailureException("Fallo inyectado (prueba)."); }).when(repositorio).desactivar(any());
        llamar(gestor,"PATCH",A+"/usuarios/"+objetivo+"/estado",estado(false,"Con fallo"),503);
        assertThat(jdbc.queryForObject("SELECT activo FROM usuario WHERE id=?",Boolean.class,objetivo)).isTrue();
        assertThat(jdbc.queryForObject("SELECT count(*) FROM actuacion_administrativa WHERE usuario_objetivo_id=?",Integer.class,objetivo)).isZero();
        reset(repositorio);
        llamar(gestor,"PUT",A+"/usuarios/"+objetivo,renombrar("ac-fallo-"+marca,"Reintento"),200);
    }

    @Test void provisionDeshabilitadaPorDefectoNoCreaCuentas() throws Exception {
        UUID persona=UUID.randomUUID(); String nuevo="ac-nueva-"+marca;
        jdbc.update("INSERT INTO persona_natural VALUES (?,?,?,NULL,NULL,NULL,true,now(),now())",persona,"AC-"+persona,"Persona sin cuenta");
        var m=Map.of("personaNaturalId",persona,"nombreUsuario",nuevo,"contrasena","otra-clave-sintetica-larga","motivo","Alta sintética");
        llamar(gestor,"POST",A+"/usuarios",m,409);
        llamar(consulta,"POST",A+"/usuarios",m,403);
        assertThat(jdbc.queryForObject("SELECT count(*) FROM usuario WHERE nombre_usuario=?",Integer.class,nuevo)).isZero();
    }
}
