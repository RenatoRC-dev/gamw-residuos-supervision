package bo.gob.warnes.gamw.residuos.modules.administracion.identidad.rbac;

import java.util.*;
import org.junit.jupiter.api.*;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import static org.assertj.core.api.Assertions.*;

/** UX-02.6: directorio y ficha municipal global de personal; la empresa no accede a él. */
@SpringBootTest(properties={"spring.config.import=","gamw.rbac.qa-habilitado=true","spring.profiles.active=qa-rbac-local","server.address=127.0.0.1","debug=false","logging.level.root=ERROR"})
@AutoConfigureMockMvc
class DirectorioPersonalMunicipalIT extends RbacQaIT {
 static final String URL="/api/incorporacion/personal";
 @Test void administradorBuscaPorPersonaDocumentoUsuarioYFiltraPorEmpresaYAcceso()throws Exception{
  for(String p:List.of("PERSONAS_CONSULTAR","EMPRESAS_CONSULTAR"))grant(admin,p);
  String usuarioDestino=db.queryForObject("SELECT nombre_usuario FROM usuario WHERE id=?",String.class,usuario);
  var porUsuario=api(jwtAdmin,"GET",URL+"?buscar="+usuarioDestino,null,200);
  assertThat(porUsuario.get("total").asInt()).isEqualTo(1);
  var fila=porUsuario.get("registros").get(0);
  assertThat(fila.get("id").asText()).isEqualTo(persona.toString());assertThat(fila.get("estadoAcceso").asText()).isEqualTo("ACTIVA");
  assertThat(fila.get("vinculos").get(0).get("empresaId").asText()).isEqualTo(empresa.toString());
  assertThat(fila.toString()).doesNotContain("contrasena","hash");
  assertThat(api(jwtAdmin,"GET",URL+"?buscar=QA-"+persona,null,200).get("total").asInt()).isEqualTo(1);
  assertThat(api(jwtAdmin,"GET",URL+"?empresa="+empresa+"&acceso=ACTIVA",null,200).get("registros").toString()).contains(persona.toString());
  assertThat(api(jwtAdmin,"GET",URL+"?buscar="+usuarioDestino+"&acceso=SIN_CUENTA",null,200).get("total").asInt()).isZero();
  var ficha=api(jwtAdmin,"GET","/api/incorporacion/personas/"+persona,null,200);
  assertThat(ficha.get("cuentas").size()).isEqualTo(1);assertThat(ficha.get("vinculos").size()).isEqualTo(1);
  api(jwtAdmin,"GET",URL+"?acceso=OTRO",null,400);
 }
 @Test void sinPermisoDeCuentasNoSeExponenNiFiltranCuentas()throws Exception{
  grant(otro,"PERSONAS_CONSULTAR");
  String jwtOtro=token(otro,db.queryForObject("SELECT persona_natural_id FROM usuario WHERE id=?",UUID.class,otro));
  var r=api(jwtOtro,"GET",URL,null,200);
  assertThat(r.toString()).doesNotContain("nombreUsuario","\"cuentas\"");
  assertThat(r.get("registros").get(0).get("estadoAcceso").asText()).isEqualTo("NO_AUTORIZADO");
  api(jwtOtro,"GET",URL+"?acceso=ACTIVA",null,403);api(jwtOtro,"GET",URL+"?empresa="+empresa,null,403);
 }
 @Test void laEmpresaNoAccedeAlDirectorioMunicipal()throws Exception{
  UUID r=rol("PERIODO",List.of("JORNADA_ASIGNAR"),periodo);aplicar(lote(0,List.of(),List.of(cambioRol("ASIGNAR",r,periodo))),200);
  api(jwtUsuario,"GET",URL,null,403);api(jwtUsuario,"GET","/api/incorporacion/personas/"+persona,null,403);
  assertThat(api(jwtUsuario,"GET","/api/autenticacion/capacidades",null,200).get("vistas").has("/personal")).isFalse();
 }
 @Test void conSoloConsultaDeCuentasSeListanTitularesDeCuentaYNoPersonasSinCuenta()throws Exception{
  UUID sinCuenta=UUID.randomUUID();
  db.update("INSERT INTO persona_natural(id,ci,nombres,activo,creado_en,actualizado_en) VALUES (?,?,'SYNTHETIC QA DATA sin cuenta',true,now(),now())",sinCuenta,"QA-SC-"+sinCuenta);
  var r=api(jwtAdmin,"GET",URL+"?buscar=SYNTHETIC",null,200);
  assertThat(r.toString()).doesNotContain(sinCuenta.toString());
  r.get("registros").forEach(f->assertThat(f.get("cuentas").size()).isPositive());
  api(jwtAdmin,"GET","/api/incorporacion/personas/"+sinCuenta,null,403);
  grant(admin,"PERSONAS_CONSULTAR");
  assertThat(api(jwtAdmin,"GET",URL+"?buscar=QA-SC-"+sinCuenta,null,200).get("registros").get(0).get("estadoAcceso").asText()).isEqualTo("SIN_CUENTA");
 }
 @Test void perfilYAmbitoFiltranYMuestranLaEmpresaSinIdentificadorDePeriodo()throws Exception{
  for(String p:List.of("PERSONAS_CONSULTAR","EMPRESAS_CONSULTAR"))grant(admin,p);
  UUID r=rol("PERIODO",List.of("JORNADA_ASIGNAR"),periodo);aplicar(lote(0,List.of(),List.of(cambioRol("ASIGNAR",r,periodo))),200);
  var porPerfil=api(jwtAdmin,"GET",URL+"?perfil="+r,null,200);
  assertThat(porPerfil.get("total").asInt()).isEqualTo(1);
  var perfil=porPerfil.get("registros").get(0).get("cuentas").get(0).get("perfiles").get(0);
  assertThat(perfil.get("empresa").asText()).contains("SYNTHETIC QA DATA");assertThat(porPerfil.toString()).doesNotContain(periodo.toString());
  String ciPersona=db.queryForObject("SELECT ci FROM persona_natural WHERE id=?",String.class,persona),ciAdmin=db.queryForObject("SELECT ci FROM persona_natural WHERE id=?",String.class,personaAdmin);
  assertThat(api(jwtAdmin,"GET",URL+"?alcance=EMPRESA&buscar="+ciPersona,null,200).get("registros").toString()).contains(persona.toString());
  var municipales=api(jwtAdmin,"GET",URL+"?alcance=MUNICIPAL&buscar="+ciAdmin,null,200).get("registros").toString();
  assertThat(municipales).contains(personaAdmin.toString()).doesNotContain(persona.toString());
  assertThat(api(jwtAdmin,"GET",URL+"?alcance=MUNICIPAL&buscar="+ciPersona,null,200).get("total").asInt()).isZero();
  api(jwtAdmin,"GET",URL+"?alcance=OTRO",null,400);
  String jwtOtro=token(otro,db.queryForObject("SELECT persona_natural_id FROM usuario WHERE id=?",UUID.class,otro));grant(otro,"PERSONAS_CONSULTAR");
  api(jwtOtro,"GET",URL+"?perfil="+r,null,403);api(jwtOtro,"GET",URL+"?alcance=MUNICIPAL",null,403);
 }
}
