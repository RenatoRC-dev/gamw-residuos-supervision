package bo.gob.warnes.gamw.residuos.modules.administracion.identidad.rbac;

import java.util.*;
import org.junit.jupiter.api.*;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import tools.jackson.databind.JsonNode;
import static org.assertj.core.api.Assertions.*;

/** V26: alta de cuentas con correo, credencial temporal, primer acceso obligatorio y límites del supervisor. */
@SpringBootTest(properties={"spring.config.import=","gamw.rbac.qa-habilitado=true","spring.profiles.active=qa-rbac-local","server.address=127.0.0.1","debug=false","logging.level.root=ERROR"})
@AutoConfigureMockMvc
class AprovisionamientoCuentasIT extends RbacQaIT {
 static final String CUENTAS="/api/administracion/identidad/cuentas";
 UUID persona(String etiqueta,UUID empresaVinculo){
  UUID p=UUID.randomUUID();db.update("INSERT INTO persona_natural VALUES (?,?,?,NULL,NULL,NULL,true,now(),now())",p,"CI-"+p.toString().substring(0,8),"SYNTHETIC QA DATA "+etiqueta);
  if(empresaVinculo!=null)db.update("INSERT INTO vinculo_persona_empresa VALUES (?,?,?,DATE '2020-01-01',NULL,true,now(),now())",UUID.randomUUID(),p,empresaVinculo);
  return p;
 }
 UUID conductor(){
  UUID r=UUID.randomUUID();
  db.queryForList("WITH a AS (INSERT INTO rol_qa VALUES (?,'Conductor sintético','ASIGNACION',false,1) RETURNING id) INSERT INTO version_rol_qa(rol_id,numero,nombre,permisos,actor_id,motivo) SELECT id,1,'Conductor sintético',ARRAY[]::text[],?,'fixture' FROM a RETURNING rol_id",r,admin);
  return r;
 }
 UUID empresaDe(UUID periodo){return db.queryForObject("SELECT empresa_operadora_id FROM periodo_servicio WHERE id=?",UUID.class,periodo);}
 Map<String,Object> alta(UUID personaId,String correo,UUID rol,UUID periodo){
  var m=new LinkedHashMap<String,Object>();m.put("solicitudId",UUID.randomUUID());m.put("personaId",personaId);m.put("correo",correo);m.put("rolId",rol);
  if(periodo!=null)m.put("periodoServicioId",periodo);m.put("motivo","SYNTHETIC QA DATA alta");return m;
 }
 JsonNode login(String usuario,String clave,int esperado)throws Exception{return api(null,"POST","/api/autenticacion/login",Map.of("nombreUsuario",usuario,"contrasena",clave),esperado);}
 Map<String,String> cambio(String actual,String nueva,String confirmacion){return Map.of("contrasenaActual",actual,"contrasenaNueva",nueva,"confirmacion",confirmacion);}

 @Test void municipalCreaCuentaConCorreoYElPrimerAccesoQuedaRestringidoHastaCambiarLaContrasena()throws Exception{
  grant(admin,"USUARIOS_GESTIONAR");
  UUID perfil=rol("MUNICIPAL",List.of("JORNADAS_CONSULTAR"),null),p=persona("inspectora",null);
  var cuerpo=alta(p,"  Inspectora.Uno@Warnes.GOB.bo ",perfil,null);
  var creada=api(jwtAdmin,"POST",CUENTAS,cuerpo,200);
  String temporal=creada.get("contrasenaTemporal").asText(),correo="inspectora.uno@warnes.gob.bo";
  assertThat(creada.get("nombreUsuario").asText()).isEqualTo(correo);assertThat(creada.get("estado").asText()).isEqualTo("PRIMER_ACCESO_PENDIENTE");
  assertThat(temporal).hasSize(16).doesNotContain(db.queryForObject("SELECT ci FROM persona_natural WHERE id=?",String.class,p));
  UUID id=UUID.fromString(creada.get("id").asText());
  var fila=db.queryForMap("SELECT contrasena_hash,correo,cambio_contrasena_requerido FROM usuario WHERE id=?",id);
  assertThat((String)fila.get("contrasena_hash")).startsWith("$2").doesNotContain(temporal);assertThat(fila.get("cambio_contrasena_requerido")).isEqualTo(true);
  assertThat(db.queryForObject("SELECT count(*) FROM asignacion_rol_qa WHERE usuario_id=? AND rol_id=? AND periodo_id IS NULL AND revocado_en IS NULL",Integer.class,id,perfil)).isEqualTo(1);
  assertThat(db.queryForObject("SELECT count(*) FROM actuacion_administrativa WHERE usuario_objetivo_id=? AND tipo='CUENTA_CREAR' AND posterior::text NOT LIKE ?",Integer.class,id,"%"+temporal+"%")).isEqualTo(1);
  // Reintento idempotente: no crea otra cuenta ni revela la credencial.
  var repetida=api(jwtAdmin,"POST",CUENTAS,cuerpo,200);assertThat(repetida.get("reintento").asBoolean()).isTrue();assertThat(repetida.get("contrasenaTemporal").isNull()).isTrue();
  api(jwtAdmin,"POST",CUENTAS,alta(p,"otro@warnes.gob.bo",null,null),409);
  api(jwtAdmin,"POST",CUENTAS,alta(persona("otra",null),"INSPECTORA.UNO@warnes.gob.bo",null,null),409);
  api(jwtAdmin,"POST",CUENTAS,alta(persona("mal",null),"sin-arroba",null,null),400);
  // Primer acceso: el correo (en cualquier mayúscula) es el usuario; solo identidad, cambio y cierre.
  var sesion=login("INSPECTORA.UNO@warnes.gob.bo",temporal,200);String temporalJwt=sesion.get("tokenAcceso").asText();
  assertThat(sesion.get("cambioContrasenaRequerido").asBoolean()).isTrue();
  assertThat(api(temporalJwt,"GET","/api/autenticacion/actual",null,200).get("cambioContrasenaRequerido").asBoolean()).isTrue();
  assertThat(api(temporalJwt,"GET","/api/jornadas",null,403).get("codigo").asText()).isEqualTo("CAMBIO_CONTRASENA_REQUERIDO");
  api(temporalJwt,"GET","/api/autenticacion/capacidades",null,403);
  api(temporalJwt,"POST","/api/autenticacion/contrasena",cambio("incorrecta-12345",  "NuevaClaveSegura#2026","NuevaClaveSegura#2026"),400);
  api(temporalJwt,"POST","/api/autenticacion/contrasena",cambio(temporal,"NuevaClaveSegura#2026","Distinta#2026xxxx"),400);
  api(temporalJwt,"POST","/api/autenticacion/contrasena",cambio(temporal,"corta","corta"),400);
  var nueva=api(temporalJwt,"POST","/api/autenticacion/contrasena",cambio(temporal,"NuevaClaveSegura#2026","NuevaClaveSegura#2026"),200);
  assertThat(nueva.get("cambioContrasenaRequerido").asBoolean()).isFalse();
  api(temporalJwt,"GET","/api/autenticacion/actual",null,401); // token temporal revocado
  api(nueva.get("tokenAcceso").asText(),"GET","/api/autenticacion/capacidades",null,200);
  login(correo,temporal,401);
  assertThat(login(correo,"NuevaClaveSegura#2026",200).get("cambioContrasenaRequerido").asBoolean()).isFalse();
  api(jwtAdmin,"POST","/api/administracion/identidad/usuarios/"+id+"/credencial-temporal",Map.of("motivo","SYNTHETIC QA DATA"),409);
  assertThat(db.queryForObject("SELECT count(*) FROM actuacion_administrativa WHERE usuario_objetivo_id=? AND tipo='CONTRASENA_CAMBIAR'",Integer.class,id)).isEqualTo(1);
 }

 @Test void laReemisionInvalidaLaCredencialYLasSesionesTemporalesAnteriores()throws Exception{
  grant(admin,"USUARIOS_GESTIONAR");
  var creada=api(jwtAdmin,"POST",CUENTAS,alta(persona("reemision",null),"reemision@warnes.gob.bo",null,null),200);
  String id=creada.get("id").asText(),primera=creada.get("contrasenaTemporal").asText();
  String jwtTemporal=login("reemision@warnes.gob.bo",primera,200).get("tokenAcceso").asText();
  var reemitida=api(jwtAdmin,"POST","/api/administracion/identidad/usuarios/"+id+"/credencial-temporal",Map.of("motivo","SYNTHETIC QA DATA pérdida"),200);
  String segunda=reemitida.get("contrasenaTemporal").asText();assertThat(segunda).isNotEqualTo(primera).hasSize(16);
  api(jwtTemporal,"GET","/api/autenticacion/actual",null,401);
  login("reemision@warnes.gob.bo",primera,401);
  assertThat(login("reemision@warnes.gob.bo",segunda,200).get("cambioContrasenaRequerido").asBoolean()).isTrue();
  api(jwtAdmin,"POST","/api/administracion/identidad/usuarios/"+admin+"/credencial-temporal",Map.of("motivo","x"),403);
  assertThat(db.queryForObject("SELECT count(*) FROM actuacion_administrativa WHERE usuario_objetivo_id=?::uuid AND tipo='CREDENCIAL_REEMITIR'",Integer.class,id)).isEqualTo(1);
 }

 @Test void perfilDeEmpresaExigePeriodoYVinculo()throws Exception{
  grant(admin,"USUARIOS_GESTIONAR");UUID cond=conductor();
  api(jwtAdmin,"POST",CUENTAS,alta(persona("sin periodo",empresaDe(periodo)),"sinperiodo@warnes.gob.bo",cond,null),400);
  api(jwtAdmin,"POST",CUENTAS,alta(persona("sin vinculo",null),"sinvinculo@warnes.gob.bo",cond,periodo),403);
  var ok=api(jwtAdmin,"POST",CUENTAS,alta(persona("conductor municipal",empresaDe(periodo)),"conductor.a@warnes.gob.bo",cond,periodo),200);
  assertThat(db.queryForObject("SELECT count(*) FROM asignacion_rol_qa WHERE usuario_id=?::uuid AND periodo_id=?",Integer.class,ok.get("id").asText(),periodo)).isEqualTo(1);
  // Las validaciones fallidas no dejaron cuentas parciales.
  assertThat(db.queryForObject("SELECT count(*) FROM usuario WHERE correo IN ('sinperiodo@warnes.gob.bo','sinvinculo@warnes.gob.bo')",Integer.class)).isZero();
 }

 @Test void supervisorSoloCreaConductoresDeSuEmpresaYPeriodo()throws Exception{
  UUID cond=conductor(),municipalRol=rol("MUNICIPAL",List.of("JORNADAS_CONSULTAR"),null);
  UUID personaSup=UUID.randomUUID(),sup=usuario(personaSup,"supervisor");
  db.update("INSERT INTO vinculo_persona_empresa VALUES (?,?,?,DATE '2020-01-01',NULL,true,now(),now())",UUID.randomUUID(),personaSup,empresa);
  String jwtSup=token(sup,personaSup);
  String url="/api/empresa/periodos/"+periodo+"/cuentas";
  var cuerpo=new LinkedHashMap<>(alta(persona("chofer",empresa),"chofer.uno@operadora.bo",cond,null));
  api(jwtSup,"POST",url,cuerpo,403); // sin la capacidad acotada
  db.update("INSERT INTO concesion_periodo_operador(id,usuario_id,periodo_servicio_id,permiso,incluye_historico,operador_local,motivo) VALUES (?,?,?,'CUENTAS_EMPRESA_APROVISIONAR',false,'SYNTHETIC QA DATA','fixture')",UUID.randomUUID(),sup,periodo);
  var creada=api(jwtSup,"POST",url,cuerpo,200);
  UUID cuenta=UUID.fromString(creada.get("id").asText());
  assertThat(creada.get("contrasenaTemporal").asText()).hasSize(16);
  assertThat(db.queryForObject("SELECT count(*) FROM asignacion_rol_qa WHERE usuario_id=? AND rol_id=? AND periodo_id=?",Integer.class,cuenta,cond,periodo)).isEqualTo(1);
  assertThat(db.queryForObject("SELECT count(*) FROM concesion_permiso WHERE usuario_id=?",Integer.class,cuenta)).isZero();
  // Escalamiento y cruce de empresa/período denegados.
  api(jwtSup,"POST",url,alta(persona("chofer dos",empresa),"chofer.dos@operadora.bo",municipalRol,null),403);
  UUID empresaB=empresaDe(periodoB);
  api(jwtSup,"POST",url,alta(persona("ajeno",empresaB),"ajeno@operadora.bo",cond,null),403);
  api(jwtSup,"POST",url,alta(persona("sin vinculo",null),"suelto@operadora.bo",cond,null),403);
  api(jwtSup,"POST","/api/empresa/periodos/"+periodoB+"/cuentas",alta(persona("otro periodo",empresaB),"b@operadora.bo",cond,null),403);
  api(jwtSup,"POST",CUENTAS,alta(persona("municipal",null),"muni@warnes.gob.bo",null,null),403);
  api(jwtSup,"POST","/api/administracion/rbac-qa/cuentas/"+cuenta+"/lotes",lote(1,List.of(),List.of(cambioRol("ASIGNAR",municipalRol,null))),403);
  // Reemisión solo sobre cuentas operativas propias con primer acceso pendiente.
  api(jwtSup,"POST",url+"/"+cuenta+"/credencial-temporal",Map.of("motivo","SYNTHETIC QA DATA"),200);
  api(jwtSup,"POST",url+"/"+usuario+"/credencial-temporal",Map.of("motivo","SYNTHETIC QA DATA"),403); // cuenta del fixture sin perfil operativo propio y con historial ajeno
  api(jwtSup,"POST","/api/empresa/periodos/"+periodoB+"/cuentas/"+cuenta+"/credencial-temporal",Map.of("motivo","x"),403);
  assertThat(db.queryForObject("SELECT count(*) FROM usuario WHERE correo IN ('chofer.dos@operadora.bo','ajeno@operadora.bo','suelto@operadora.bo','b@operadora.bo','muni@warnes.gob.bo')",Integer.class)).isZero();
 }

 @Test void lasCuentasHeredadasConservanSuUsuarioYAccesoSinCambioObligatorio()throws Exception{
  var sesion=login("qa-"+admin,"12345678",200);
  assertThat(sesion.get("cambioContrasenaRequerido").asBoolean()).isFalse();
  api(sesion.get("tokenAcceso").asText(),"GET","/api/autenticacion/capacidades",null,200);
  api(jwtAdmin,"GET","/api/autenticacion/capacidades",null,200); // token previo a V26 (sin versión) sigue válido
  assertThat(mvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post("/api/autenticacion/cierre").header("Authorization","Bearer "+jwtAdmin)).andReturn().getResponse().getStatus()).isEqualTo(204);
  // HAL-01 (V30): el cierre revoca el token que lo solicita; las otras sesiones de la cuenta siguen vigentes.
  api(jwtAdmin,"GET","/api/autenticacion/capacidades",null,401);
  api(sesion.get("tokenAcceso").asText(),"GET","/api/autenticacion/capacidades",null,200);
 }
}
