package bo.gob.warnes.gamw.residuos.modules.administracion.identidad.rbac;

import bo.gob.warnes.gamw.residuos.modules.administracion.identidad.gestion.aplicacion.AdministrarIdentidad;
import bo.gob.warnes.gamw.residuos.modules.administracion.identidad.aplicacion.ServicioAutenticacion;
import bo.gob.warnes.gamw.residuos.shared.security.UsuarioAutenticado;
import java.util.*;
import org.junit.jupiter.api.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import static org.assertj.core.api.Assertions.*;

@SpringBootTest(properties={"spring.config.import=","gamw.rbac.qa-habilitado=true","spring.profiles.active=qa-rbac-local","server.address=127.0.0.1","gamw.administracion.provision-manual-habilitada=true","gamw.administracion.referencia-provision=SYNTHETIC QA DATA procedimiento de prueba","debug=false","logging.level.root=ERROR"})
@AutoConfigureMockMvc
class IncorporacionPersonalIT extends RbacQaIT {
 @Autowired AdministrarIdentidad identidad;
 @Autowired ServicioAutenticacion autenticacion;
 String url(){return "/api/incorporacion/empresas/"+empresa;}
 @BeforeEach void permisosPersonal(){for(String p:List.of("EMPRESAS_CONSULTAR","PERSONAS_CONSULTAR","PERSONAS_GESTIONAR","PERIODOS_CONSULTAR","USUARIOS_GESTIONAR"))grant(admin,p);}
 Map<String,Object> alta(UUID solicitud){return Map.of("solicitudId",solicitud,"persona",Map.of("ci","SINTETICO-"+UUID.randomUUID(),"nombres","SYNTHETIC QA DATA alta"),"motivo","SYNTHETIC QA DATA identidad sin cuenta");}
 Map<String,Object> incorporar(UUID solicitud,UUID persona,UUID periodo){return Map.of("solicitudId",solicitud,"personaId",persona,"periodoReferenciaId",periodo,"fechaInicio","2026-01-01","fechaFin","2030-12-31","funcionOperativaIds",List.of("00000000-0000-4000-8000-000000000001"),"motivo","SYNTHETIC QA DATA incorporación");}
 @Test void identidadSinCuentaIncorporacionIdempotenteSinDuplicarFuncionesNiAccesos()throws Exception{
  var s=UUID.randomUUID();var entrada=alta(s);var p=api(jwtAdmin,"POST",url()+"/personas",entrada,200);UUID personaNueva=UUID.fromString(p.get("id").asText());
  assertThat(api(jwtAdmin,"POST",url()+"/personas",entrada,200).get("id").asText()).isEqualTo(personaNueva.toString());
  assertThat(db.queryForObject("SELECT count(*) FROM usuario WHERE persona_natural_id=?",Integer.class,personaNueva)).isZero();
  var vinculo=incorporar(UUID.randomUUID(),personaNueva,periodo);api(jwtAdmin,"POST",url()+"/vinculos",vinculo,200);api(jwtAdmin,"POST",url()+"/vinculos",vinculo,200);
  api(jwtAdmin,"POST",url()+"/vinculos",incorporar(UUID.randomUUID(),personaNueva,periodo),409);
  assertThat(db.queryForObject("SELECT count(*) FROM vinculo_persona_empresa WHERE persona_id=?",Integer.class,personaNueva)).isEqualTo(1);
  assertThat(db.queryForObject("SELECT count(*) FROM actuacion_incorporacion_personal WHERE persona_natural_id=?",Integer.class,personaNueva)).isEqualTo(2);
  assertThat(api(jwtAdmin,"GET",url()+"/personas?buscar=SINTETICO-&desplazamiento=0",null,200).get("registros").toString()).doesNotContain(p.get("ci").asText());
  var alterada=new LinkedHashMap<>(entrada);alterada.put("motivo","otro motivo");api(jwtAdmin,"POST",url()+"/personas",alterada,409);
  assertThatThrownBy(()->db.update("UPDATE actuacion_incorporacion_personal SET motivo='otra' WHERE solicitud_id=?",s)).isInstanceOf(org.springframework.dao.DataAccessException.class);
 }
 @Test void supervisorConsultaSoloSuPeriodoSinIdentidadesGlobalesCuentasNiEscritura()throws Exception{
  UUID r=rol("PERIODO",List.of("JORNADA_ASIGNAR"),periodo);aplicar(lote(0,List.of(),List.of(cambioRol("ASIGNAR",r,periodo))),200);
  var equipo=api(jwtUsuario,"GET","/api/empresa/periodos/"+periodo+"/equipo",null,200);
  assertThat(equipo.toString()).doesNotContain("contrasena","documentoParcial","nombreUsuario","ci\"");
  assertThat(equipo.get("gestionarPersonal").asBoolean()).isFalse();assertThat(equipo.get("gestionarAccesos").asBoolean()).isFalse();
  api(jwtUsuario,"GET","/api/empresa/periodos/"+periodoB+"/equipo",null,403);
  api(jwtUsuario,"GET",url(),null,403);api(jwtUsuario,"GET",url()+"/personas?buscar=",null,403);api(jwtUsuario,"GET","/api/personas",null,403);
  api(jwtUsuario,"POST",url()+"/personas",alta(UUID.randomUUID()),403);api(jwtUsuario,"POST",url()+"/vinculos",incorporar(UUID.randomUUID(),persona,periodo),403);
  api(jwtUsuario,"GET","/api/administracion/identidad/usuarios",null,403);api(jwtUsuario,"GET",BASE+"/roles",null,403);
  assertThat(api(jwtUsuario,"GET","/api/autenticacion/capacidades",null,200).get("vistas").get("/mi-empresa").asBoolean()).isTrue();
  aplicar(lote(1,List.of(cambio("EXCLUIR","JORNADA_ASIGNAR",periodo)),List.of()),200);api(jwtUsuario,"GET","/api/empresa/periodos/"+periodo+"/equipo",null,403);
 }
 @Test void periodoAjenoExpiradoInactivoYCuentaInactivaSeDeniegan()throws Exception{
  UUID r=rol("PERIODO",List.of("JORNADA_ASIGNAR"),periodo);aplicar(lote(0,List.of(),List.of(cambioRol("ASIGNAR",r,periodo))),200);
  api(jwtAdmin,"POST",url()+"/vinculos",incorporar(UUID.randomUUID(),persona,periodoB),400);
  db.update("UPDATE periodo_servicio SET fecha_fin=DATE '2025-12-31' WHERE id=?",periodo);api(jwtUsuario,"GET","/api/empresa/mi-contexto",null,403);
  db.update("UPDATE periodo_servicio SET fecha_fin=DATE '2035-12-31',activo=false WHERE id=?",periodo);api(jwtUsuario,"GET","/api/empresa/mi-contexto",null,403);
  db.update("UPDATE periodo_servicio SET activo=true WHERE id=?",periodo);db.update("UPDATE usuario SET activo=false WHERE id=?",usuario);api(jwtUsuario,"GET","/api/empresa/mi-contexto",null,401);
 }
 @Test void cuentaManualExplicitaNoDuplicaPersonaYBCryptNoSeExpone()throws Exception{
  var nueva=api(jwtAdmin,"POST",url()+"/personas",alta(UUID.randomUUID()),200);UUID p=UUID.fromString(nueva.get("id").asText());
  String clave=UUID.randomUUID().toString();var actor=new UsuarioAutenticado(admin,personaAdmin,"qa-"+admin);
  var c=identidad.crear(actor,new AdministrarIdentidad.NuevaCuenta(p,"cuenta-"+UUID.randomUUID(),clave,"SYNTHETIC QA DATA procedimiento explícito"));
  assertThat(json.writeValueAsString(c)).doesNotContain(clave,"contrasena","hash");
  String hash=db.queryForObject("SELECT contrasena_hash FROM usuario WHERE id=?",String.class,c.id());assertThat(new org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder().matches(clave,hash)).isTrue();
  var sesion=autenticacion.autenticar(c.nombreUsuario(),clave);assertThat(sesion.personaNaturalId()).isEqualTo(p);
  assertThatThrownBy(()->identidad.crear(actor,new AdministrarIdentidad.NuevaCuenta(p,"otra-"+UUID.randomUUID(),clave,"no duplicar"))).isInstanceOf(org.springframework.web.server.ResponseStatusException.class);
  assertThat(db.queryForObject("SELECT count(*) FROM usuario WHERE persona_natural_id=?",Integer.class,p)).isEqualTo(1);
  assertThat(api(sesion.tokenAcceso(),"GET","/api/autenticacion/capacidades",null,200).get("municipales").size()).isZero();
  identidad.estado(actor,c.id(),new AdministrarIdentidad.EstadoCuenta(false,"SYNTHETIC QA DATA desactivar"));api(sesion.tokenAcceso(),"GET","/api/autenticacion/actual",null,401);
  assertThatThrownBy(()->identidad.estado(actor,c.id(),new AdministrarIdentidad.EstadoCuenta(true,"sin política de reactivación"))).isInstanceOf(org.springframework.web.server.ResponseStatusException.class);
 }
}
