package bo.gob.warnes.gamw.residuos.modules.administracion.identidad.rbac;

import java.util.*;
import org.junit.jupiter.api.*;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import static org.assertj.core.api.Assertions.*;

/**
 * UX-02.5 / CU-07: la empresa gestiona su propio personal con PERSONAL_EMPRESA_GESTIONAR por período (V25).
 * Autorización en servidor: identidad, período vigente concedido, empresa del período y concesión explícita.
 */
@SpringBootTest(properties={"spring.config.import=","gamw.rbac.qa-habilitado=true","spring.profiles.active=qa-rbac-local","server.address=127.0.0.1","debug=false","logging.level.root=ERROR"})
@AutoConfigureMockMvc
class PersonalEmpresaSupervisorIT extends RbacQaIT {
 static final String CONDUCTOR="00000000-0000-4000-8000-000000000001";
 String base(UUID p){return "/api/empresa/periodos/"+p;}
 void supervisor(List<String> permisos)throws Exception{
  facultad("PERSONAL_EMPRESA_GESTIONAR",periodo);
  UUID r=rol("PERIODO",permisos,periodo);aplicar(lote(0,List.of(),List.of(cambioRol("ASIGNAR",r,periodo))),200);
 }
 Map<String,Object> nueva(UUID solicitud,String ci){
  var d=new LinkedHashMap<String,Object>();d.put("solicitudId",solicitud);d.put("persona",Map.of("ci",ci,"nombres","SYNTHETIC QA DATA trabajador"));
  d.put("fechaInicio","2026-01-01");d.put("fechaFin","2030-12-31");d.put("funcionOperativaIds",List.of(CONDUCTOR));d.put("motivo","Incorporación de personal de la empresa");return d;
 }
 Map<String,Object> existente(UUID persona,String inicio,String fin){
  var d=new LinkedHashMap<String,Object>();d.put("solicitudId",UUID.randomUUID());d.put("personaId",persona);d.put("fechaInicio",inicio);d.put("fechaFin",fin);
  d.put("funcionOperativaIds",List.of(CONDUCTOR));d.put("motivo","Incorporación de persona existente");return d;
 }
 Map<String,Object> cierre(String fin,boolean activo){return Map.of("solicitudId",UUID.randomUUID(),"fechaFin",fin,"activo",activo,"motivo","Cierre del vínculo");}

 @Test void supervisorRegistraIncorporaBuscaYCierraSoloEnSuEmpresaYPeriodo()throws Exception{
  supervisor(List.of("JORNADA_ASIGNAR","PERSONAL_EMPRESA_GESTIONAR"));
  var equipo=api(jwtUsuario,"GET",base(periodo)+"/equipo",null,200);
  assertThat(equipo.get("gestionarPersonal").asBoolean()).isTrue();assertThat(equipo.get("gestionarAccesos").asBoolean()).isFalse();
  assertThat(equipo.get("funciones").size()).isPositive();
  assertThat(equipo.toString()).doesNotContain("contrasena","hash","cuentas\"");

  // Alta + incorporación atómica e idempotente; sin cuenta creada.
  String ci="EMP-"+UUID.randomUUID();var s=UUID.randomUUID();var entrada=nueva(s,ci);
  var v1=api(jwtUsuario,"POST",base(periodo)+"/personal",entrada,200);var v2=api(jwtUsuario,"POST",base(periodo)+"/personal",entrada,200);
  assertThat(v2.get("vinculo").get("id").asText()).isEqualTo(v1.get("vinculo").get("id").asText());
  UUID nuevaPersona=UUID.fromString(v1.get("vinculo").get("personaId").asText());UUID vinculo=UUID.fromString(v1.get("vinculo").get("id").asText());
  assertThat(db.queryForObject("SELECT count(*) FROM persona_natural WHERE ci=?",Integer.class,ci)).isEqualTo(1);
  assertThat(db.queryForObject("SELECT count(*) FROM usuario WHERE persona_natural_id=?",Integer.class,nuevaPersona)).isZero();
  assertThat(db.queryForObject("SELECT count(*) FROM actuacion_incorporacion_personal WHERE persona_natural_id=? AND concesion_periodo_id IS NOT NULL",Integer.class,nuevaPersona)).isEqualTo(2);
  var alterada=new LinkedHashMap<>(entrada);alterada.put("motivo","otro");api(jwtUsuario,"POST",base(periodo)+"/personal",alterada,409);

  // Búsqueda solo por documento completo; nombre o fragmento no recorren el registro municipal.
  assertThat(api(jwtUsuario,"GET",base(periodo)+"/personas?documento="+ci,null,200).get(0).get("yaIncorporada").asBoolean()).isTrue();
  assertThat(api(jwtUsuario,"GET",base(periodo)+"/personas?documento="+ci.substring(0,6),null,200).size()).isZero();
  assertThat(api(jwtUsuario,"GET",base(periodo)+"/personas?documento=SYNTHETIC",null,200).size()).isZero();
  api(jwtUsuario,"GET",base(periodo)+"/personas?documento=ab",null,400);
  assertThat(api(jwtUsuario,"GET",base(periodo)+"/personas?documento="+ci,null,200).toString()).doesNotContain(ci);

  // Fechas fuera del período y funciones vacías se rechazan.
  var fuera=nueva(UUID.randomUUID(),"EMP-"+UUID.randomUUID());fuera.put("fechaFin","2036-01-01");api(jwtUsuario,"POST",base(periodo)+"/personal",fuera,400);
  var sinFuncion=nueva(UUID.randomUUID(),"EMP-"+UUID.randomUUID());sinFuncion.put("funcionOperativaIds",List.of());api(jwtUsuario,"POST",base(periodo)+"/personal",sinFuncion,400);

  // Cierre del vínculo de su empresa: auditado, inicio y funciones intactos.
  var cerrado=api(jwtUsuario,"PUT",base(periodo)+"/personal/"+vinculo,cierre("2029-12-31",false),200);
  assertThat(cerrado.get("vinculo").get("fechaInicio").asText()).isEqualTo("2026-01-01");assertThat(cerrado.get("vinculo").get("activo").asBoolean()).isFalse();
  assertThat(db.queryForObject("SELECT count(*) FROM actuacion_incorporacion_personal WHERE vinculo_persona_empresa_id=? AND operacion='ACTUALIZAR_VINCULO'",Integer.class,vinculo)).isEqualTo(1);
  api(jwtUsuario,"PUT",base(periodo)+"/personal/"+vinculo,cierre("2036-01-01",true),400);

  // Su propio vínculo: denegado. Vínculo de otra empresa: denegado sin revelar datos.
  UUID propio=db.queryForObject("SELECT id FROM vinculo_persona_empresa WHERE persona_id=? AND empresa_operadora_id=?",UUID.class,persona,empresa);
  api(jwtUsuario,"PUT",base(periodo)+"/personal/"+propio,cierre("2029-12-31",true),403);
  api(jwtUsuario,"POST",base(periodo)+"/personal",existente(persona,"2026-01-01","2030-12-31"),403);
  UUID empresaB=db.queryForObject("SELECT empresa_operadora_id FROM periodo_servicio WHERE id=?",UUID.class,periodoB);
  UUID ajeno=UUID.randomUUID();db.update("INSERT INTO vinculo_persona_empresa VALUES (?,?,?,DATE '2026-01-01',NULL,true,now(),now())",ajeno,nuevaPersona,empresaB);
  api(jwtUsuario,"PUT",base(periodo)+"/personal/"+ajeno,cierre("2029-12-31",false),403);
  assertThat(db.queryForObject("SELECT activo FROM vinculo_persona_empresa WHERE id=?",Boolean.class,ajeno)).isTrue();

  // Otro período/empresa y superficies municipales: denegados.
  api(jwtUsuario,"POST",base(periodoB)+"/personal",nueva(UUID.randomUUID(),"EMP-"+UUID.randomUUID()),403);
  api(jwtUsuario,"GET",base(periodoB)+"/personas?documento="+ci,null,403);
  api(jwtUsuario,"GET","/api/personas",null,403);api(jwtUsuario,"GET","/api/administracion/identidad/usuarios",null,403);
  api(jwtUsuario,"GET","/api/incorporacion/empresas/"+empresa,null,403);api(jwtUsuario,"GET",BASE+"/roles",null,403);

  // Exclusión del permiso: la gestión se retira de inmediato con el mismo JWT.
  aplicar(lote(1,List.of(cambio("EXCLUIR","PERSONAL_EMPRESA_GESTIONAR",periodo)),List.of()),200);
  api(jwtUsuario,"POST",base(periodo)+"/personal",nueva(UUID.randomUUID(),"EMP-"+UUID.randomUUID()),403);
  assertThat(api(jwtUsuario,"GET",base(periodo)+"/equipo",null,200).get("gestionarPersonal").asBoolean()).isFalse();
 }

 @Test void sinConcesionExplicitaLaEmpresaSoloConsulta()throws Exception{
  supervisor(List.of("JORNADA_ASIGNAR"));
  assertThat(api(jwtUsuario,"GET",base(periodo)+"/equipo",null,200).get("gestionarPersonal").asBoolean()).isFalse();
  api(jwtUsuario,"POST",base(periodo)+"/personal",nueva(UUID.randomUUID(),"EMP-"+UUID.randomUUID()),403);
  api(jwtUsuario,"GET",base(periodo)+"/personas?documento=EMP-0000",null,403);
  api(jwtAdmin,"POST",base(periodo)+"/personal",nueva(UUID.randomUUID(),"EMP-"+UUID.randomUUID()),403);
 }

 @Test void soloLaGestionDePersonalHabilitaMiEmpresaSinOtrasCapacidades()throws Exception{
  supervisor(List.of("PERSONAL_EMPRESA_GESTIONAR"));
  assertThat(api(jwtUsuario,"GET","/api/autenticacion/capacidades",null,200).get("vistas").get("/mi-empresa").asBoolean()).isTrue();
  assertThat(api(jwtUsuario,"GET",base(periodo)+"/equipo",null,200).get("gestionarPersonal").asBoolean()).isTrue();
  api(jwtUsuario,"GET","/api/empresa/jornadas",null,403);
 }
}
