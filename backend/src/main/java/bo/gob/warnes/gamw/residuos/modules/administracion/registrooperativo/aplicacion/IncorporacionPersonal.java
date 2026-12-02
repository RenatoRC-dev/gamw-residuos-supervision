package bo.gob.warnes.gamw.residuos.modules.administracion.registrooperativo.aplicacion;

import bo.gob.warnes.gamw.residuos.modules.administracion.identidad.autorizacion.AutorizacionMunicipal;
import bo.gob.warnes.gamw.residuos.modules.administracion.identidad.gestion.aplicacion.AdministrarIdentidad;
import bo.gob.warnes.gamw.residuos.shared.security.UsuarioAutenticado;
import java.util.*;
import java.time.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.http.HttpStatus;
import bo.gob.warnes.gamw.residuos.modules.administracion.registrooperativo.api.ContratosRegistroOperativo.*;
import com.fasterxml.jackson.annotation.JsonAnySetter;
import tools.jackson.databind.ObjectMapper;
import bo.gob.warnes.gamw.residuos.modules.fiscalizacion.aplicacion.PoliticaEvidenciasCampo;

/** CU-02/03/07. Proyecciones autorizadas; identidad, vínculo, función y cuenta permanecen independientes. */
@Service
@Transactional(readOnly=true)
public class IncorporacionPersonal {
 private final JdbcTemplate db;
 private final AutorizacionMunicipal municipal;
 private final AdministrarIdentidad identidad;
 private final GestionarEmpresasOperadoras empresas;
 private final GestionarPeriodosServicio periodos;
 private final GestionarPersonalEmpresa personal;
 private final GestionarPersonas personas;
 private final ObjectMapper json;
 public IncorporacionPersonal(JdbcTemplate db,AutorizacionMunicipal municipal,AdministrarIdentidad identidad,GestionarEmpresasOperadoras empresas,GestionarPeriodosServicio periodos,GestionarPersonalEmpresa personal,GestionarPersonas personas,ObjectMapper json){
  this.db=db;this.municipal=municipal;this.identidad=identidad;this.empresas=empresas;this.periodos=periodos;this.personal=personal;this.personas=personas;this.json=json;
 }
 private void exigir(UsuarioAutenticado a,String permiso,boolean bloquear){
  if(a==null)throw new AccessDeniedException("Identidad requerida.");
  var ids=db.queryForList("""
   SELECT c.id FROM concesion_municipal_efectiva c JOIN usuario u ON u.id=c.usuario_id
   WHERE u.id=? AND u.activo AND c.permiso=? AND c.revocado_en IS NULL AND c.alcance='MUNICIPAL_GAMW'
   """+(bloquear?" FOR SHARE OF c,u":""),UUID.class,a.usuarioId(),permiso);
  if(ids.isEmpty())throw new AccessDeniedException("Permiso municipal explícito requerido.");
 }
 public Map<String,Object> municipal(UsuarioAutenticado a,UUID empresa){
  exigir(a,"EMPRESAS_CONSULTAR",false);exigir(a,"PERSONAS_CONSULTAR",false);
  boolean cuentas=municipal.tiene(a,"USUARIOS_CONSULTAR");
  var opciones=cuentas?identidad.opciones(a):null;
  return Map.of("empresa",empresas.obtener(empresa),"periodos",municipal.tiene(a,"PERIODOS_CONSULTAR")?periodos.listar(empresa):List.of(),"funciones",personal.funciones(),
   "personal",directorio(empresa,null,cuentas,false),"capacidades",Map.of("gestionarPersonal",municipal.tiene(a,"PERSONAS_GESTIONAR"),"consultarCuentas",cuentas,
    "gestionarCuentas",opciones!=null&&opciones.puedeGestionar(),"provisionManual",opciones!=null&&opciones.provisionHabilitada()),
   "historial",db.queryForList("SELECT operacion,motivo,registrada_en AS \"registradaEn\",u.nombre_usuario AS actor FROM actuacion_incorporacion_personal x JOIN usuario u ON u.id=x.actor_usuario_id WHERE empresa_operadora_id=? ORDER BY registrada_en DESC LIMIT 50",empresa));
 }
 public Map<String,Object> buscar(UsuarioAutenticado a,UUID empresa,String buscar,int desde){
  exigir(a,"PERSONAS_CONSULTAR",false);empresas.obtener(empresa);
  if(desde<0||desde>10000000||buscar==null||buscar.length()>200)throw new IllegalArgumentException("Búsqueda o página inválida.");
  var filas=db.queryForList("""
   SELECT p.id,concat_ws(' ',p.nombres,p.apellido_paterno,p.apellido_materno) AS nombre,p.activo,
    '•••' || right(p.ci,3) AS "documentoParcial",
    EXISTS(SELECT 1 FROM vinculo_persona_empresa v WHERE v.persona_id=p.id AND v.empresa_operadora_id=? AND v.activo) AS "yaIncorporada"
   FROM persona_natural p WHERE position(lower(?) in lower(concat_ws(' ',p.nombres,p.apellido_paterno,p.apellido_materno,p.ci)))>0
   ORDER BY p.nombres,p.id LIMIT 11 OFFSET ?
   """,empresa,buscar.strip(),desde);
  var salida=new LinkedHashMap<String,Object>();salida.put("registros",filas.stream().limit(10).toList());salida.put("siguiente",filas.size()>10?desde+10:null);return salida;
 }
 private List<Map<String,Object>> directorio(UUID empresa,Map<String,Object> periodo,boolean cuentas,boolean supervisor){
  var filas=db.queryForList("""
   SELECT v.id,v.persona_id AS "personaId",concat_ws(' ',p.nombres,p.apellido_paterno,p.apellido_materno) AS nombre,
    v.fecha_inicio AS "fechaInicio",v.fecha_fin AS "fechaFin",v.activo,p.activo AS "personaActiva",
    coalesce((SELECT string_agg(f.nombre,', ' ORDER BY f.nombre) FROM vinculo_persona_funcion vf JOIN funcion_operativa f ON f.id=vf.funcion_operativa_id WHERE vf.vinculo_persona_empresa_id=v.id),'') AS funciones
   FROM vinculo_persona_empresa v JOIN persona_natural p ON p.id=v.persona_id
   WHERE v.empresa_operadora_id=? ORDER BY p.nombres,v.fecha_inicio DESC,v.id
   """,empresa);
  if(periodo!=null){LocalDate inicio=((java.sql.Date)periodo.get("fechaInicio")).toLocalDate(),fin=((java.sql.Date)periodo.get("fechaFin")).toLocalDate();
   filas=filas.stream().filter(v->!((java.sql.Date)v.get("fechaInicio")).toLocalDate().isAfter(fin)&&(v.get("fechaFin")==null||!((java.sql.Date)v.get("fechaFin")).toLocalDate().isBefore(inicio))).toList();}
  return directorio(filas,cuentas,supervisor,false);
 }
 private List<Map<String,Object>> directorio(List<Map<String,Object>> filas,boolean cuentas,boolean supervisor,boolean accesosEmpresa){
  for(var f:filas){
   UUID persona=(UUID)f.get("personaId");
   if(cuentas||supervisor){
    f.put("estadoAcceso",estadoAcceso(persona));
    if(cuentas||accesosEmpresa)f.put("cuentas",db.queryForList("SELECT id,nombre_usuario AS \"nombreUsuario\",activo,cambio_contrasena_requerido AS \"primerAcceso\" FROM usuario WHERE persona_natural_id=? ORDER BY creado_en,id",persona));
    // Empresa sin capacidad de cuentas: solo nombre de usuario y estado de su propio personal; sin identificadores, roles ni permisos.
    else f.put("usuarios",db.queryForList("SELECT nombre_usuario FROM usuario WHERE persona_natural_id=? ORDER BY creado_en,id",String.class,persona));
   }else f.put("estadoAcceso","NO_AUTORIZADO");
  }
  return filas;
 }
 private boolean aprovisionaCuentas(UsuarioAutenticado a,UUID periodo){
  return Boolean.TRUE.equals(db.queryForObject("""
   SELECT EXISTS(SELECT 1 FROM concesion_periodo_efectiva c JOIN usuario u ON u.id=c.usuario_id WHERE c.usuario_id=? AND u.activo AND c.revocado_en IS NULL
    AND c.permiso='CUENTAS_EMPRESA_APROVISIONAR' AND c.periodo_servicio_id=?)""",Boolean.class,a.usuarioId(),periodo));
 }
 /** Períodos vigentes en que la empresa opera (asignación de jornadas) o gestiona su personal por concesión explícita. */
 public List<Map<String,Object>> contextos(UsuarioAutenticado a){
  if(a==null)throw new AccessDeniedException("Identidad requerida.");
  var contextos=db.queryForList("""
   SELECT DISTINCT p.id,p.empresa_operadora_id AS "empresaId",e.razon_social AS empresa,p.fecha_inicio AS "fechaInicio",p.fecha_fin AS "fechaFin"
   FROM concesion_periodo_efectiva c JOIN usuario u ON u.id=c.usuario_id JOIN periodo_servicio p ON p.id=c.periodo_servicio_id JOIN empresa_operadora e ON e.id=p.empresa_operadora_id
   WHERE c.usuario_id=? AND u.activo AND c.revocado_en IS NULL AND c.permiso IN ('JORNADA_ASIGNAR','PERSONAL_EMPRESA_GESTIONAR','CUENTAS_EMPRESA_APROVISIONAR') AND p.activo AND e.activo
    AND p.fecha_fin>=(now() AT TIME ZONE 'America/La_Paz')::date ORDER BY p.fecha_inicio,p.id
   """,a.usuarioId());
  if(contextos.isEmpty())throw new AccessDeniedException("Sin período de asignación autorizado vigente.");return contextos;
 }
 public Map<String,Object> equipo(UsuarioAutenticado a,UUID periodo){
  var p=contextos(a).stream().filter(x->periodo.equals(x.get("id"))).findFirst().orElseThrow(()->new AccessDeniedException("Período fuera del alcance vigente."));
  UUID empresa=(UUID)p.get("empresaId");
  var vehiculos=db.queryForList("""
   SELECT v.id,v.placa,v.activo,ve.fecha_inicio AS "fechaInicio",ve.fecha_fin AS "fechaFin",ve.activo AS "vinculoActivo"
   FROM vinculo_vehiculo_empresa ve JOIN vehiculo v ON v.id=ve.vehiculo_id WHERE ve.empresa_operadora_id=?
    AND ve.fecha_inicio<=? AND (ve.fecha_fin IS NULL OR ve.fecha_fin>=?) ORDER BY v.placa,ve.fecha_inicio
   """,empresa,p.get("fechaFin"),p.get("fechaInicio"));
  boolean gestionar=concesionGestion(a,periodo,false).isPresent(),accesos=aprovisionaCuentas(a,periodo);
  // V26: gestionarAccesos solo con CUENTAS_EMPRESA_APROVISIONAR vigente; los perfiles ofrecidos son solo operativos (sin permisos).
  var personalEmpresa=directorio(directorio(empresa,p,false,false),false,true,accesos);
  return Map.of("contexto",p,"personal",personalEmpresa,"vehiculos",vehiculos,"gestionarPersonal",gestionar,"gestionarAccesos",accesos,
   "perfilesOperativos",accesos?db.queryForList("SELECT r.id,r.nombre FROM rol_qa r JOIN version_rol_qa v ON v.rol_id=r.id AND v.numero=r.version_actual WHERE r.alcance='ASIGNACION' AND NOT r.protegido AND cardinality(v.permisos)=0 ORDER BY r.nombre"):List.of(),
   "funciones",gestionar?personal.funciones().stream().filter(f->f.activo()).toList():List.of(),
   "historial",gestionar?db.queryForList("""
    SELECT x.operacion,x.motivo,x.registrada_en AS "registradaEn",u.nombre_usuario AS actor,concat_ws(' ',p.nombres,p.apellido_paterno,p.apellido_materno) AS persona
    FROM actuacion_incorporacion_personal x JOIN usuario u ON u.id=x.actor_usuario_id JOIN persona_natural p ON p.id=x.persona_natural_id
    WHERE x.empresa_operadora_id=? AND x.periodo_referencia_id=? ORDER BY x.registrada_en DESC LIMIT 30
    """,empresa,periodo):List.of());
 }

 // ===== Directorio de «Usuarios y permisos» (UX-02.7). Personas con PERSONAS_CONSULTAR; con solo USUARIOS_CONSULTAR,
 // únicamente personas titulares de cuenta. Cuentas: USUARIOS_CONSULTAR; vínculos/empresas: EMPRESAS_CONSULTAR;
 // perfiles asignados y su ámbito: PERMISOS_ADMINISTRAR. Sin cuenta/vínculo no se infiere ámbito. =====
 private static final Set<String> ACCESOS=Set.of("","SIN_CUENTA","PRIMER_ACCESO","ACTIVA","DESACTIVADA"),ALCANCES=Set.of("","MUNICIPAL","EMPRESA");
 private static final String PERIODO_ACTIVO="SELECT 1 FROM usuario u JOIN asignacion_rol_qa ar ON ar.usuario_id=u.id AND ar.revocado_en IS NULL WHERE u.persona_natural_id=p.id AND ar.periodo_id IS NOT NULL";
 private static final String VINCULO_VIGENTE="SELECT 1 FROM vinculo_persona_empresa v WHERE v.persona_id=p.id AND v.activo";
 private boolean exigirDirectorio(UsuarioAutenticado a){
  boolean personas=municipal.tiene(a,"PERSONAS_CONSULTAR");
  if(!personas&&!municipal.tiene(a,"USUARIOS_CONSULTAR"))throw new AccessDeniedException("Directorio no autorizado.");
  return personas;
 }
 public Map<String,Object> directorioGlobal(UsuarioAutenticado a,String buscar,UUID empresa,UUID funcion,String acceso,int desde){return directorioGlobal(a,buscar,empresa,funcion,acceso,null,"",desde);}
 public Map<String,Object> directorioGlobal(UsuarioAutenticado a,String buscar,UUID empresa,UUID funcion,String acceso,UUID perfil,String alcance,int desde){
  boolean personas=exigirDirectorio(a);
  boolean cuentas=municipal.tiene(a,"USUARIOS_CONSULTAR"),vinculos=municipal.tiene(a,"EMPRESAS_CONSULTAR"),perfiles=municipal.tiene(a,"PERMISOS_ADMINISTRAR");
  String b=buscar==null?"":buscar.strip(),ac=acceso==null?"":acceso.strip(),al=alcance==null?"":alcance.strip();
  if(b.length()>200||desde<0||desde>10000000||!ACCESOS.contains(ac)||!ALCANCES.contains(al))throw new IllegalArgumentException("Búsqueda, filtro o página inválidos.");
  if((!ac.isEmpty()&&!cuentas)||((empresa!=null||funcion!=null)&&!vinculos)||(perfil!=null&&!perfiles)||(!al.isEmpty()&&!(cuentas&&vinculos&&perfiles)))throw new AccessDeniedException("Filtro no autorizado para su cuenta.");
  var where=new StringBuilder(" WHERE (?='' OR position(lower(?) in lower(concat_ws(' ',p.nombres,p.apellido_paterno,p.apellido_materno,p.ci)))>0");
  var args=new ArrayList<Object>(List.of(b,b));
  if(cuentas){where.append(" OR EXISTS(SELECT 1 FROM usuario u WHERE u.persona_natural_id=p.id AND position(lower(?) in lower(u.nombre_usuario))>0)");args.add(b);}
  where.append(")");
  if(!personas)where.append(" AND EXISTS(SELECT 1 FROM usuario u WHERE u.persona_natural_id=p.id)");
  if(perfil!=null){where.append(" AND EXISTS(SELECT 1 FROM usuario u JOIN asignacion_rol_qa ar ON ar.usuario_id=u.id AND ar.revocado_en IS NULL WHERE u.persona_natural_id=p.id AND ar.rol_id=?)");args.add(perfil);}
  // Ámbito: empresa si tiene perfil por período o vínculo vigente; municipal si tiene cuenta y ninguno de ellos.
  if(al.equals("EMPRESA"))where.append(" AND (EXISTS("+PERIODO_ACTIVO+") OR EXISTS("+VINCULO_VIGENTE+"))");
  if(al.equals("MUNICIPAL"))where.append(" AND EXISTS(SELECT 1 FROM usuario u WHERE u.persona_natural_id=p.id) AND NOT EXISTS("+PERIODO_ACTIVO+") AND NOT EXISTS("+VINCULO_VIGENTE+")");
  if(empresa!=null){where.append(" AND (EXISTS(SELECT 1 FROM vinculo_persona_empresa v WHERE v.persona_id=p.id AND v.empresa_operadora_id=?)");args.add(empresa);
   if(perfiles){where.append(" OR EXISTS(SELECT 1 FROM usuario u JOIN asignacion_rol_qa ar ON ar.usuario_id=u.id AND ar.revocado_en IS NULL JOIN periodo_servicio ps ON ps.id=ar.periodo_id WHERE u.persona_natural_id=p.id AND ps.empresa_operadora_id=?)");args.add(empresa);}
   where.append(")");}
  if(funcion!=null){where.append(" AND EXISTS(SELECT 1 FROM vinculo_persona_empresa v JOIN vinculo_persona_funcion f ON f.vinculo_persona_empresa_id=v.id WHERE v.persona_id=p.id AND f.funcion_operativa_id=?"+(empresa!=null?" AND v.empresa_operadora_id=?":"")+")");args.add(funcion);if(empresa!=null)args.add(empresa);}
  switch(ac){
   case "SIN_CUENTA"->where.append(" AND NOT EXISTS(SELECT 1 FROM usuario u WHERE u.persona_natural_id=p.id)");
   case "ACTIVA"->where.append(" AND EXISTS(SELECT 1 FROM usuario u WHERE u.persona_natural_id=p.id AND u.activo AND NOT u.cambio_contrasena_requerido)");
   case "PRIMER_ACCESO"->where.append(" AND EXISTS(SELECT 1 FROM usuario u WHERE u.persona_natural_id=p.id AND u.activo AND u.cambio_contrasena_requerido) AND NOT EXISTS(SELECT 1 FROM usuario u WHERE u.persona_natural_id=p.id AND u.activo AND NOT u.cambio_contrasena_requerido)");
   case "DESACTIVADA"->where.append(" AND EXISTS(SELECT 1 FROM usuario u WHERE u.persona_natural_id=p.id) AND NOT EXISTS(SELECT 1 FROM usuario u WHERE u.persona_natural_id=p.id AND u.activo)");
   default->{}
  }
  int total=db.queryForObject("SELECT count(*) FROM persona_natural p"+where,Integer.class,args.toArray());
  var pagina=new ArrayList<>(args);pagina.add(desde);
  var filas=db.queryForList("SELECT p.id,concat_ws(' ',p.nombres,p.apellido_paterno,p.apellido_materno) AS nombre,p.ci AS documento,p.activo FROM persona_natural p"+where
   +" ORDER BY p.nombres,p.apellido_paterno NULLS FIRST,p.id LIMIT 21 OFFSET ?",pagina.toArray());
  var registros=filas.stream().limit(20).map(f->{var r=new LinkedHashMap<String,Object>(f);UUID id=(UUID)f.get("id");
   if(vinculos)r.put("vinculos",vinculosPersona(id));
   r.put("estadoAcceso",cuentas?estadoAcceso(id):"NO_AUTORIZADO");
   if(cuentas)r.put("cuentas",cuentasPersona(id,perfiles));
   return (Map<String,Object>)r;}).toList();
  var salida=new LinkedHashMap<String,Object>();
  salida.put("registros",registros);salida.put("total",total);salida.put("siguiente",filas.size()>20?desde+20:null);
  salida.put("empresas",vinculos?db.queryForList("SELECT id,razon_social AS \"razonSocial\",activo FROM empresa_operadora ORDER BY razon_social,id"):List.of());
  salida.put("funciones",personal.funciones());
  salida.put("perfiles",perfiles?db.queryForList("SELECT id,nombre,alcance FROM rol_qa ORDER BY nombre,id"):List.of());
  var opciones=cuentas?identidad.opciones(a):null;
  salida.put("capacidades",Map.of("gestionarPersonas",municipal.tiene(a,"PERSONAS_GESTIONAR"),"vincular",municipal.tiene(a,"PERSONAS_GESTIONAR")&&vinculos,
   "consultarCuentas",cuentas,"consultarPeriodos",municipal.tiene(a,"PERIODOS_CONSULTAR"),"provisionManual",opciones!=null&&opciones.puedeGestionar()&&opciones.provisionHabilitada(),
   "consultarPersonas",personas,"administrarPerfiles",perfiles,"filtrarAlcance",cuentas&&vinculos&&perfiles,
   "crearCuentas",cuentas&&municipal.tiene(a,"USUARIOS_GESTIONAR")));
  return salida;
 }
 /** Cuentas de la persona; con PERMISOS_ADMINISTRAR incluye perfiles vigentes y la empresa del período (nunca UUID de período). */
 private List<Map<String,Object>> cuentasPersona(UUID persona,boolean perfiles){
  var cuentas=db.queryForList("SELECT id,nombre_usuario AS \"nombreUsuario\",activo,cambio_contrasena_requerido AS \"primerAcceso\",creado_en AS \"creadoEn\" FROM usuario WHERE persona_natural_id=? ORDER BY creado_en,id",persona);
  if(!perfiles)return cuentas;
  return cuentas.stream().map(c->{var r=new LinkedHashMap<String,Object>(c);r.put("perfiles",db.queryForList("""
   SELECT ar.rol_id AS "rolId",r.nombre,r.alcance,e.razon_social AS empresa FROM asignacion_rol_qa ar JOIN rol_qa r ON r.id=ar.rol_id
   LEFT JOIN periodo_servicio ps ON ps.id=ar.periodo_id LEFT JOIN empresa_operadora e ON e.id=ps.empresa_operadora_id
   WHERE ar.usuario_id=? AND ar.revocado_en IS NULL ORDER BY r.nombre,ar.otorgado_en""",c.get("id")));return (Map<String,Object>)r;}).toList();
 }
 /** Sin cuenta · Primer acceso pendiente (credencial temporal vigente) · Activa · Desactivada (suspendida). */
 private String estadoAcceso(UUID persona){
  var estados=db.queryForList("SELECT activo,cambio_contrasena_requerido AS primer FROM usuario WHERE persona_natural_id=?",persona);
  if(estados.isEmpty())return "SIN_CUENTA";
  if(estados.stream().anyMatch(e->Boolean.TRUE.equals(e.get("activo"))&&!Boolean.TRUE.equals(e.get("primer"))))return "ACTIVA";
  return estados.stream().anyMatch(e->Boolean.TRUE.equals(e.get("activo")))?"PRIMER_ACCESO":"DESACTIVADA";
 }
 private List<Map<String,Object>> vinculosPersona(UUID persona){
  return db.queryForList("""
   SELECT v.id,v.empresa_operadora_id AS "empresaId",e.razon_social AS empresa,v.fecha_inicio AS "fechaInicio",v.fecha_fin AS "fechaFin",v.activo,
    coalesce((SELECT string_agg(f.nombre,', ' ORDER BY f.nombre) FROM vinculo_persona_funcion vf JOIN funcion_operativa f ON f.id=vf.funcion_operativa_id WHERE vf.vinculo_persona_empresa_id=v.id),'') AS funciones
   FROM vinculo_persona_empresa v JOIN empresa_operadora e ON e.id=v.empresa_operadora_id WHERE v.persona_id=? ORDER BY v.activo DESC,v.fecha_inicio DESC,v.id
   """,persona);
 }
 /** Ficha municipal de una persona: identidad, vínculos, cuentas y actuaciones de incorporación. */
 public Map<String,Object> ficha(UsuarioAutenticado a,UUID persona){
  boolean consultaPersonas=exigirDirectorio(a);
  boolean cuentas=municipal.tiene(a,"USUARIOS_CONSULTAR"),vinculos=municipal.tiene(a,"EMPRESAS_CONSULTAR");
  if(!consultaPersonas&&!Boolean.TRUE.equals(db.queryForObject("SELECT EXISTS(SELECT 1 FROM usuario WHERE persona_natural_id=?)",Boolean.class,persona)))
   throw new AccessDeniedException("Persona fuera del alcance de consulta de cuentas.");
  var salida=new LinkedHashMap<String,Object>();
  salida.put("persona",personas.obtener(persona));
  salida.put("vinculos",vinculos?vinculosPersona(persona):List.of());
  salida.put("estadoAcceso",cuentas?estadoAcceso(persona):"NO_AUTORIZADO");
  salida.put("cuentas",cuentas?cuentasPersona(persona,municipal.tiene(a,"PERMISOS_ADMINISTRAR")):List.of());
  salida.put("historial",vinculos?db.queryForList("""
   SELECT x.operacion,x.motivo,x.registrada_en AS "registradaEn",u.nombre_usuario AS actor,e.razon_social AS empresa
   FROM actuacion_incorporacion_personal x JOIN usuario u ON u.id=x.actor_usuario_id JOIN empresa_operadora e ON e.id=x.empresa_operadora_id
   WHERE x.persona_natural_id=? ORDER BY x.registrada_en DESC LIMIT 30
   """,persona):List.of());
  return salida;
 }

 // ===== Gestión empresarial del personal propio (V25: PERSONAL_EMPRESA_GESTIONAR por período) =====
 /** Concesión efectiva vigente del actor sobre el período, con empresa y período activos y no vencidos. */
 private Optional<Map<String,Object>> concesionGestion(UsuarioAutenticado a,UUID periodo,boolean bloquear){
  if(a==null||periodo==null)return Optional.empty();
  return db.queryForList("""
   SELECT c.id AS concesion,p.id,p.empresa_operadora_id AS "empresaId",p.fecha_inicio AS "fechaInicio",p.fecha_fin AS "fechaFin"
   FROM concesion_periodo_efectiva c JOIN usuario u ON u.id=c.usuario_id JOIN periodo_servicio p ON p.id=c.periodo_servicio_id
    JOIN empresa_operadora e ON e.id=p.empresa_operadora_id
   WHERE c.usuario_id=? AND u.activo AND c.revocado_en IS NULL AND c.permiso='PERSONAL_EMPRESA_GESTIONAR' AND p.id=? AND p.activo AND e.activo
    AND p.fecha_fin>=(now() AT TIME ZONE 'America/La_Paz')::date ORDER BY c.otorgado_en,c.id LIMIT 1
   """+(bloquear?" FOR SHARE OF u,p,e":""),a.usuarioId(),periodo).stream().findFirst();
 }
 private Map<String,Object> exigirGestion(UsuarioAutenticado a,UUID periodo,boolean bloquear){
  if(a==null)throw new AccessDeniedException("Identidad requerida.");
  return concesionGestion(a,periodo,bloquear).orElseThrow(()->new AccessDeniedException("Sin autorización para gestionar el personal de este período."));
 }
 private static LocalDate fecha(Object valor){return ((java.sql.Date)valor).toLocalDate();}

 /** Búsqueda por documento completo (no por nombre): la empresa no recorre el registro municipal de personas. */
 public List<Map<String,Object>> buscarDocumento(UsuarioAutenticado a,UUID periodo,String documento){
  var g=exigirGestion(a,periodo,false);
  String d=documento==null?"":documento.strip();
  if(d.length()<4||d.length()>200)throw new IllegalArgumentException("Indique el documento de identidad completo.");
  return db.queryForList("""
   SELECT p.id,concat_ws(' ',p.nombres,p.apellido_paterno,p.apellido_materno) AS nombre,p.activo,'•••' || right(p.ci,3) AS "documentoParcial",
    EXISTS(SELECT 1 FROM vinculo_persona_empresa v WHERE v.persona_id=p.id AND v.empresa_operadora_id=? AND v.activo
     AND v.fecha_inicio<=? AND (v.fecha_fin IS NULL OR v.fecha_fin>=?)) AS "yaIncorporada"
   FROM persona_natural p WHERE lower(btrim(p.ci))=lower(?) ORDER BY p.id LIMIT 5
   """,g.get("empresaId"),g.get("fechaFin"),g.get("fechaInicio"),d);
 }
 public record IncorporarEmpresa(UUID solicitudId,UUID personaId,DatosPersona persona,LocalDate fechaInicio,LocalDate fechaFin,List<UUID> funcionOperativaIds,String motivo){@JsonAnySetter public void desconocido(String k,Object v){throw new IllegalArgumentException("Campo no admitido.");}}
 public record VinculoEmpresa(UUID solicitudId,LocalDate fechaFin,Boolean activo,String motivo){@JsonAnySetter public void desconocido(String k,Object v){throw new IllegalArgumentException("Campo no admitido.");}}
 private Map<String,Object> prepararEmpresa(UsuarioAutenticado a,UUID periodo,UUID solicitud,String motivo){
  var g=exigirGestion(a,periodo,true);
  if(solicitud==null||motivo==null||motivo.isBlank()||motivo.length()>4000)throw new IllegalArgumentException("Solicitud y justificación obligatorias.");
  db.queryForObject("SELECT pg_advisory_xact_lock(hashtextextended(?::text,0))",Object.class,solicitud.toString());
  return g;
 }
 /** Registra una identidad nueva o usa una existente e la incorpora a la empresa del período, en una sola operación. */
 @Transactional public Object incorporarEmpresa(UsuarioAutenticado a,UUID periodo,IncorporarEmpresa e){
  if(e==null||(e.personaId()==null)==(e.persona()==null))throw new IllegalArgumentException("Indique una persona existente o los datos de una nueva identidad.");
  var g=prepararEmpresa(a,periodo,e.solicitudId(),e.motivo());UUID empresa=(UUID)g.get("empresaId");
  String h=PoliticaEvidenciasCampo.huella(json.writeValueAsBytes(e));
  var anterior=previa(a,empresa,e.solicitudId(),h,"vinculo_persona_empresa_id");
  if(anterior.isPresent())return personal.listar(empresa).stream().filter(v->v.vinculo().id().equals(anterior.get())).findFirst().orElseThrow();
  LocalDate inicio=fecha(g.get("fechaInicio")),fin=fecha(g.get("fechaFin"));
  if(e.fechaInicio()==null||e.fechaFin()==null||e.fechaInicio().isBefore(inicio)||e.fechaInicio().isAfter(fin)||e.fechaFin().isBefore(e.fechaInicio())||e.fechaFin().isAfter(fin))
   throw new IllegalArgumentException("El vínculo debe estar dentro del período autorizado ("+inicio+" — "+fin+").");
  if(e.funcionOperativaIds()==null||e.funcionOperativaIds().isEmpty())throw new IllegalArgumentException("Seleccione al menos una función operativa.");
  UUID persona=e.personaId(),concesion=(UUID)g.get("concesion");
  if(persona!=null){
   if(persona.equals(a.personaNaturalId()))throw new AccessDeniedException("No puede gestionar su propio vínculo.");
   if(!personas.obtener(persona).activo())throw new IllegalArgumentException("La identidad está inactiva; coordine su reactivación con la administración municipal.");
  }else{
   var d=e.persona();persona=personas.crear(d.ci(),d.nombres(),d.apellidoPaterno(),d.apellidoMaterno(),d.telefono()).id();
   registrar(a,empresa,UUID.nameUUIDFromBytes(("ALTA:"+e.solicitudId()).getBytes(java.nio.charset.StandardCharsets.UTF_8)),persona,null,periodo,"ALTA_IDENTIDAD",h,e.motivo(),concesion);
  }
  var v=personal.crear(empresa,persona,e.fechaInicio(),e.fechaFin(),true,e.funcionOperativaIds());
  registrar(a,empresa,e.solicitudId(),persona,v.vinculo().id(),periodo,"INCORPORAR",h,e.motivo(),concesion);return v;
 }
 /** Cierre o ajuste de fin/estado de un vínculo de la propia empresa que coincide con el período; el inicio y las funciones no cambian. */
 @Transactional public Object actualizarVinculoEmpresa(UsuarioAutenticado a,UUID periodo,UUID vinculo,VinculoEmpresa e){
  if(e==null||e.activo()==null||e.fechaFin()==null)throw new IllegalArgumentException("Indique la fecha de fin y el estado del vínculo.");
  var g=prepararEmpresa(a,periodo,e.solicitudId(),e.motivo());UUID empresa=(UUID)g.get("empresaId");
  String h=PoliticaEvidenciasCampo.huella(json.writeValueAsBytes(Map.of("vinculo",vinculo,"datos",e)));
  if(previa(a,empresa,e.solicitudId(),h,"vinculo_persona_empresa_id").isPresent())return personal.listar(empresa).stream().filter(v->v.vinculo().id().equals(vinculo)).findFirst().orElseThrow();
  LocalDate inicio=fecha(g.get("fechaInicio")),fin=fecha(g.get("fechaFin"));
  var actual=personal.listar(empresa).stream().filter(v->v.vinculo().id().equals(vinculo)).findFirst()
   .filter(v->!v.vinculo().fechaInicio().isAfter(fin)&&(v.vinculo().fechaFin()==null||!v.vinculo().fechaFin().isBefore(inicio)))
   .orElseThrow(()->new AccessDeniedException("Vínculo fuera de su empresa o del período autorizado."));
  if(actual.vinculo().personaId().equals(a.personaNaturalId()))throw new AccessDeniedException("No puede gestionar su propio vínculo.");
  if(e.fechaFin().isBefore(actual.vinculo().fechaInicio())||e.fechaFin().isAfter(fin))throw new IllegalArgumentException("La fecha de fin debe estar entre el inicio del vínculo y el fin del período ("+fin+").");
  var v=personal.actualizar(empresa,vinculo,actual.vinculo().fechaInicio(),e.fechaFin(),e.activo());
  registrar(a,empresa,e.solicitudId(),actual.vinculo().personaId(),vinculo,periodo,"ACTUALIZAR_VINCULO",h,e.motivo(),(UUID)g.get("concesion"));return v;
 }
 public record Alta(UUID solicitudId,DatosPersona persona,String motivo){@JsonAnySetter public void desconocido(String k,Object v){throw new IllegalArgumentException("Campo no admitido.");}}
 public record Incorporar(UUID solicitudId,UUID personaId,UUID periodoReferenciaId,LocalDate fechaInicio,LocalDate fechaFin,List<UUID> funcionOperativaIds,String motivo){@JsonAnySetter public void desconocido(String k,Object v){throw new IllegalArgumentException("Campo no admitido.");}}
 private String preparar(UsuarioAutenticado a,UUID empresa,UUID solicitud,Object entrada,String motivo){
  exigir(a,"PERSONAS_GESTIONAR",true);empresas.buscar(empresa,true);
  if(solicitud==null||motivo==null||motivo.isBlank()||motivo.length()>4000)throw new IllegalArgumentException("Solicitud y justificación obligatorias.");
  db.queryForObject("SELECT pg_advisory_xact_lock(hashtextextended(?::text,0))",Object.class,solicitud.toString());
  return PoliticaEvidenciasCampo.huella(json.writeValueAsBytes(entrada));
 }
 private Optional<UUID> previa(UsuarioAutenticado a,UUID empresa,UUID solicitud,String huella,String columna){
  var previas=db.queryForList("SELECT * FROM actuacion_incorporacion_personal WHERE solicitud_id=?",solicitud);
  if(previas.isEmpty())return Optional.empty();var p=previas.getFirst();
  if(!a.usuarioId().equals(p.get("actor_usuario_id"))||!empresa.equals(p.get("empresa_operadora_id"))||!huella.equals(p.get("huella")))throw new ResponseStatusException(HttpStatus.CONFLICT,"Solicitud usada con otros datos.");
  return Optional.of((UUID)p.get(columna));
 }
 private void registrar(UsuarioAutenticado a,UUID empresa,UUID solicitud,UUID persona,UUID vinculo,UUID periodo,String operacion,String huella,String motivo){
  registrar(a,empresa,solicitud,persona,vinculo,periodo,operacion,huella,motivo,null);
 }
 private void registrar(UsuarioAutenticado a,UUID empresa,UUID solicitud,UUID persona,UUID vinculo,UUID periodo,String operacion,String huella,String motivo,UUID concesion){
  db.update("INSERT INTO actuacion_incorporacion_personal(solicitud_id,actor_usuario_id,empresa_operadora_id,persona_natural_id,vinculo_persona_empresa_id,periodo_referencia_id,operacion,huella,motivo,concesion_periodo_id) VALUES (?,?,?,?,?,?,?,?,?,?)",solicitud,a.usuarioId(),empresa,persona,vinculo,periodo,operacion,huella,motivo,concesion);
 }
 @Transactional public Object alta(UsuarioAutenticado a,UUID empresa,Alta e){
  if(e==null||e.persona()==null)throw new IllegalArgumentException("Datos personales obligatorios.");
  String h=preparar(a,empresa,e.solicitudId(),e,e.motivo());var anterior=previa(a,empresa,e.solicitudId(),h,"persona_natural_id");if(anterior.isPresent())return personas.obtener(anterior.get());
  var d=e.persona();var p=personas.crear(d.ci(),d.nombres(),d.apellidoPaterno(),d.apellidoMaterno(),d.telefono());registrar(a,empresa,e.solicitudId(),p.id(),null,null,"ALTA_IDENTIDAD",h,e.motivo());return p;
 }
 @Transactional public Object incorporar(UsuarioAutenticado a,UUID empresa,Incorporar e){
  if(e==null||e.personaId()==null||e.periodoReferenciaId()==null||e.fechaInicio()==null)throw new IllegalArgumentException("Persona, período de referencia y fechas obligatorios.");
  String h=preparar(a,empresa,e.solicitudId(),e,e.motivo());var anterior=previa(a,empresa,e.solicitudId(),h,"vinculo_persona_empresa_id");if(anterior.isPresent())return personal.listar(empresa).stream().filter(v->v.vinculo().id().equals(anterior.get())).findFirst().orElseThrow();
  var p=periodos.listar(empresa).stream().filter(x->x.id().equals(e.periodoReferenciaId())&&x.activo()).findFirst().orElseThrow(()->new IllegalArgumentException("Período de referencia de esta empresa requerido."));
  if(e.fechaInicio().isBefore(p.fechaInicio())||e.fechaInicio().isAfter(p.fechaFin())||e.fechaFin()==null||e.fechaFin().isAfter(p.fechaFin()))throw new IllegalArgumentException("El intervalo debe estar dentro del período de referencia.");
  if(!personas.obtener(e.personaId()).activo())throw new IllegalArgumentException("Persona inactiva.");
  var v=personal.crear(empresa,e.personaId(),e.fechaInicio(),e.fechaFin(),true,e.funcionOperativaIds());registrar(a,empresa,e.solicitudId(),e.personaId(),v.vinculo().id(),p.id(),"INCORPORAR",h,e.motivo());return v;
 }
}
