package bo.gob.warnes.gamw.residuos.modules.correctivas.api;

import bo.gob.warnes.gamw.residuos.modules.correctivas.dominio.RepositorioActuaciones;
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
import org.springframework.dao.DataAccessResourceFailureException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.bean.override.mockito.MockitoSpyBean;
import org.springframework.test.web.servlet.MockMvc;
import tools.jackson.databind.ObjectMapper;
import static org.assertj.core.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;

/**
 * CU-22 / RF-19: atención empresarial (A4, concesión por periodo) con JWT real y PostgreSQL/PostGIS aislados: 409 definitivo, 503 con reversión,
 * réplicas concurrentes, aislamiento por periodo, revocación y ausencia de verificación municipal automática. La BD efímera se comparte.
 */
@SpringBootTest(properties="spring.config.import=")
@AutoConfigureMockMvc
class RespuestaEmpresaIT extends IntegracionPostgresV8 {
    @Autowired MockMvc mvc;
    @Autowired ObjectMapper json;
    @Autowired JdbcTemplate jdbc;
    @Autowired PasswordEncoder codificador;
    @Autowired EmisorTokensJwt emisor;
    @MockitoSpyBean RepositorioActuaciones repositorio;
    private final UUID empresa=UUID.randomUUID(),empresaB=UUID.randomUUID(),periodo=UUID.randomUUID(),periodoB=UUID.randomUUID(),ruta=UUID.randomUUID(),
        version=UUID.randomUUID(),vehiculo=UUID.randomUUID(),vv=UUID.randomUUID(),personaC=UUID.randomUUID(),vp=UUID.randomUUID(),jornada=UUID.randomUUID(),asignacion=UUID.randomUUID();
    private final Instant inicio=Instant.now().minus(40,ChronoUnit.MINUTES).truncatedTo(ChronoUnit.SECONDS);
    private UUID conductor,solicitante,operador,otroOperador,operadorB,municipal,accion;

    @BeforeEach void fixtures() throws Exception {
        jdbc.update("INSERT INTO empresa_operadora VALUES (?,NULL,?,NULL,true,now(),now())",empresa,"Empresa sintética CU-22");
        jdbc.update("INSERT INTO empresa_operadora VALUES (?,NULL,?,NULL,true,now(),now())",empresaB,"Otra empresa sintética CU-22");
        jdbc.update("INSERT INTO periodo_servicio VALUES (?,?,DATE '2026-01-01',DATE '2035-12-31',true,now(),now())",periodo,empresa);
        jdbc.update("INSERT INTO periodo_servicio VALUES (?,?,DATE '2026-01-01',DATE '2035-12-31',true,now(),now())",periodoB,empresaB);
        jdbc.update("INSERT INTO ruta VALUES (?,?,?,true,now(),now())",ruta,"RE-"+ruta,"Ruta sintética no oficial");
        jdbc.update("INSERT INTO ruta_version VALUES (?,?,1,ST_GeomFromText('LINESTRING(-10 20,-11 21)',4326),'2025-01-01T00:00:00Z',NULL,NULL,now())",version,ruta);
        jdbc.update("INSERT INTO vehiculo VALUES (?,?,NULL,NULL,NULL,NULL,NULL,true,now(),now())",vehiculo,"RE-"+vehiculo.toString().substring(0,8).toUpperCase(Locale.ROOT));
        jdbc.update("INSERT INTO vinculo_vehiculo_empresa VALUES (?,?,?,DATE '2026-01-01',NULL,true,now(),now())",vv,vehiculo,empresa);
        jdbc.update("INSERT INTO persona_natural VALUES (?,?,?,NULL,NULL,NULL,true,now(),now())",personaC,"RE-"+personaC,"Conductor sintético");
        jdbc.update("INSERT INTO vinculo_persona_empresa VALUES (?,?,?,DATE '2026-01-01',NULL,true,now(),now())",vp,personaC,empresa);
        jdbc.update("INSERT INTO vinculo_persona_funcion VALUES (?,'00000000-0000-4000-8000-000000000002')",vp);
        jdbc.update("INSERT INTO jornada VALUES (?,?,?,'2026-11-08T12:00:00Z',NULL,NULL,NULL,true,now(),now())",jornada,periodo,version);
        jdbc.update("INSERT INTO asignacion_jornada VALUES (?,?,?,?,?,NULL,NULL,now())",asignacion,jornada,vv,vp,Timestamp.from(inicio.minus(1,ChronoUnit.HOURS)));
        conductor=UUID.randomUUID();
        jdbc.update("INSERT INTO usuario VALUES (?,?,?,?,true,now(),now())",conductor,personaC,"re-"+conductor,codificador.encode("clave-sintetica"));
        solicitante=cuenta("CORRECTIVA_CONSULTAR","CORRECTIVA_SOLICITAR");
        municipal=cuenta("CORRECTIVA_CONSULTAR","CORRECTIVA_SOLICITAR","CORRECTIVA_VERIFICAR");
        operador=cuenta(); periodoOperador(operador,periodo,"CORRECTIVA_CONSULTAR","CORRECTIVA_RESPONDER");
        otroOperador=cuenta(); periodoOperador(otroOperador,periodo,"CORRECTIVA_CONSULTAR","CORRECTIVA_RESPONDER");
        operadorB=cuenta(); periodoOperador(operadorB,periodoB,"CORRECTIVA_CONSULTAR","CORRECTIVA_RESPONDER");
        llamar(conductor,"POST","/api/jornadas/"+jornada+"/ejecucion/inicio",Map.of("eventoClienteId",UUID.randomUUID(),"asignacionJornadaId",asignacion,"capturadoEn",inicio.toString()),201);
        UUID incidencia=UUID.fromString(llamar(conductor,"POST","/api/jornadas/"+jornada+"/incidencias",Map.of("solicitudId",UUID.randomUUID(),"asignacionJornadaId",asignacion,
            "ocurridaEn",inicio.plusSeconds(300).toString(),"descripcion","Contenedor bloqueado (sintético)","evidenciaDeclarada","","lugarDescripcion","Tramo sintético"),200).get("id").asText());
        llamar(conductor,"POST","/api/jornadas/"+jornada+"/ejecucion/fin",Map.of("eventoClienteId",UUID.randomUUID(),"asignacionJornadaId",asignacion,"capturadoEn",inicio.plusSeconds(1200).toString()),201);
        var c=new LinkedHashMap<String,Object>(); c.put("solicitudId",UUID.randomUUID()); c.put("incidenciaId",incidencia); c.put("inspeccionId",null); c.put("fiscalizacionId",null);
        c.put("descripcion","Retirar el bloqueo (solicitud municipal sintética)");
        accion=UUID.fromString(llamar(solicitante,"POST","/api/correctivas/jornadas/"+jornada+"/acciones",c,200).get("accion").get("id").asText());
    }
    @AfterEach void restaurar() { reset(repositorio); }
    private UUID cuenta(String... permisos) {
        UUID persona=UUID.randomUUID(),id=UUID.randomUUID();
        jdbc.update("INSERT INTO persona_natural VALUES (?,?,?,NULL,NULL,NULL,true,now(),now())",persona,"RE-"+persona,"Persona sintética");
        jdbc.update("INSERT INTO usuario VALUES (?,?,?,?,true,now(),now())",id,persona,"re-"+id,codificador.encode("clave-sintetica"));
        for(String p:permisos) jdbc.update("INSERT INTO concesion_permiso(id,usuario_id,permiso,alcance,operador_local,motivo) VALUES (?,?,?,'MUNICIPAL_GAMW','prueba-sintetica','fixture sintético')",UUID.randomUUID(),id,p);
        return id;
    }
    private void periodoOperador(UUID u,UUID p,String... permisos) {
        for(String permiso:permisos)
            jdbc.update("INSERT INTO concesion_periodo_operador(id,usuario_id,periodo_servicio_id,permiso,incluye_historico,operador_local,motivo) VALUES (?,?,?,?,true,'prueba-sintetica','fixture sintético')",UUID.randomUUID(),u,p,permiso);
    }
    private String token(UUID u) { return emisor.emitir(u,UUID.randomUUID(),"no-confiable").token(); }
    private tools.jackson.databind.JsonNode llamar(UUID u,String metodo,String ruta,Object cuerpo,int estado) throws Exception { return llamar(token(u),metodo,ruta,cuerpo,estado); }
    private tools.jackson.databind.JsonNode llamar(String t,String metodo,String ruta,Object cuerpo,int estado) throws Exception {
        var b=metodo.equals("GET")?get(ruta):post(ruta);
        b=b.header("Authorization","Bearer "+t);
        if(cuerpo!=null) b=b.contentType("application/json").content(json.writeValueAsString(cuerpo));
        var r=mvc.perform(b).andReturn().getResponse();
        assertThat(r.getStatus()).as("%s %s → %s",metodo,ruta,r.getContentAsString()).isEqualTo(estado);
        return r.getContentAsString().isBlank()?null:json.readTree(r.getContentAsString());
    }
    private Map<String,Object> respuesta(UUID solicitud,String observaciones) {
        var m=new LinkedHashMap<String,Object>(); m.put("solicitudId",solicitud); m.put("comunicadaEn",Instant.now().minusSeconds(120).truncatedTo(ChronoUnit.SECONDS).toString());
        m.put("observaciones",observaciones); m.put("evidenciaDeclarada",""); m.put("evidenciasReferenciadas",List.of()); return m;
    }
    private String R() { return "/api/empresa/correctivas/"+accion+"/respuestas"; }
    private int respuestas() { return jdbc.queryForObject("SELECT count(*) FROM respuesta_correctiva WHERE accion_id=?",Integer.class,accion); }
    private Map<String,Object> solicitudMunicipal() { return jdbc.queryForMap("SELECT descripcion,creada_en,usuario_id,huella_solicitud FROM accion_correctiva WHERE id=?",accion); }

    @Test void rechazoDefinitivoReplicasConcurrentesYSinVerificacionAutomatica() throws Exception {
        var antes=solicitudMunicipal();
        UUID s=UUID.randomUUID();
        var primera=llamar(operador,"POST",R(),respuesta(s,"Bloqueo retirado"),200);
        assertThat(primera.get("usuarioId").asText()).isEqualTo(operador.toString());
        // Misma solicitud con otro contenido u otro actor: 409 definitivo, sin sustituir.
        llamar(operador,"POST",R(),respuesta(s,"Otro contenido"),409);
        llamar(otroOperador,"POST",R(),respuesta(s,"Bloqueo retirado"),409);
        assertThat(respuestas()).isEqualTo(1);
        // Réplicas concurrentes idénticas (inserción retenida para superponerlas): una sola respuesta.
        doAnswer(i -> { i.callRealMethod(); Thread.sleep(400); return null; }).when(repositorio).responder(any(),any(),any(),any(),any(),any(),any(),any(),any(),any());
        String t=token(operador),cuerpo=json.writeValueAsString(respuesta(UUID.randomUUID(),"Segunda atención con réplicas"));
        var iniciar=new CountDownLatch(1);
        try(var pool=Executors.newFixedThreadPool(4)) {
            List<Future<Integer>> f=new ArrayList<>();
            for(int i=0;i<4;i++) f.add(pool.submit(() -> { iniciar.await();
                return mvc.perform(post(R()).header("Authorization","Bearer "+t).contentType("application/json").content(cuerpo)).andReturn().getResponse().getStatus(); }));
            iniciar.countDown();
            for(var x:f) assertThat(x.get(20,TimeUnit.SECONDS)).isEqualTo(200);
        }
        assertThat(respuestas()).isEqualTo(2);
        // Ninguna verificación, cierre ni fiscalización derivados; solicitud municipal intacta.
        assertThat(jdbc.queryForObject("SELECT count(*) FROM verificacion_correctiva WHERE accion_id=?",Integer.class,accion)).isZero();
        assertThat(jdbc.queryForObject("SELECT count(*) FROM fiscalizacion WHERE jornada_id=?",Integer.class,jornada)).isZero();
        assertThat(solicitudMunicipal()).isEqualTo(antes);
        assertThat(llamar(municipal,"GET","/api/correctivas/jornadas/"+jornada,null,200).toString()).doesNotContain("\"verificaciones\":[{");
    }

    @Test void unFalloDePersistenciaResponde503SinRastroYElReintentoConfirma() throws Exception {
        doAnswer(i -> { i.callRealMethod(); throw new DataAccessResourceFailureException("Fallo inyectado (prueba)."); })
            .when(repositorio).responder(any(),any(),any(),any(),any(),any(),any(),any(),any(),any());
        var cuerpo=respuesta(UUID.randomUUID(),"Atención con fallo de guardado");
        llamar(operador,"POST",R(),cuerpo,503);
        assertThat(respuestas()).as("sin falso éxito").isZero();
        reset(repositorio);
        llamar(operador,"POST",R(),cuerpo,200);
        llamar(operador,"POST",R(),cuerpo,200);
        assertThat(respuestas()).isEqualTo(1);
    }

    @Test void soloA4DelPeriodoResponde_aislamientoYRevocacion() throws Exception {
        for(UUID u:new UUID[]{operadorB,municipal,solicitante,conductor}) llamar(u,"POST",R(),respuesta(UUID.randomUUID(),"Sin facultad"),403);
        assertThat(mvc.perform(get("/api/empresa/correctivas/"+accion).header("Authorization","Bearer "+token(operadorB))).andReturn().getResponse().getStatus()).isIn(403,404);
        assertThat(respuestas()).isZero();
        // Revocar CORRECTIVA_RESPONDER del periodo sobre el mismo token: no responde, pero conserva la consulta.
        String t=token(operador);
        assertThat(llamar(t,"GET","/api/empresa/correctivas/"+accion,null,200).get("puedeResponder").asBoolean()).isTrue();
        jdbc.update("UPDATE concesion_periodo_operador SET revocado_en=clock_timestamp(),revocado_por_local='prueba-sintetica',motivo_revocacion='revocación sintética' WHERE usuario_id=? AND permiso='CORRECTIVA_RESPONDER' AND revocado_en IS NULL",operador);
        llamar(t,"POST",R(),respuesta(UUID.randomUUID(),"Tras revocar"),403);
        assertThat(llamar(t,"GET","/api/empresa/correctivas/"+accion,null,200).get("puedeResponder").asBoolean()).isFalse();
        assertThat(respuestas()).isZero();
    }
}
