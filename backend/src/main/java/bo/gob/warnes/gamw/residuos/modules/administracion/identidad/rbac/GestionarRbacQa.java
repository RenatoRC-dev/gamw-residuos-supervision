package bo.gob.warnes.gamw.residuos.modules.administracion.identidad.rbac;

import bo.gob.warnes.gamw.residuos.modules.administracion.identidad.autorizacion.AutorizacionMunicipal;
import bo.gob.warnes.gamw.residuos.modules.administracion.identidad.gestion.dominio.PermisosDelegables;
import bo.gob.warnes.gamw.residuos.modules.administracion.identidad.gestion.dominio.RepositorioAdministracionUsuarios;
import bo.gob.warnes.gamw.residuos.shared.security.UsuarioAutenticado;
import com.fasterxml.jackson.annotation.JsonAnySetter;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.*;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import tools.jackson.databind.ObjectMapper;

@Service
@Transactional(readOnly=true)
public class GestionarRbacQa {
    private final JdbcTemplate db;
    private final AutorizacionMunicipal autorizacion;
    private final RepositorioAdministracionUsuarios cuentas;
    private final ObjectMapper json;
    private final boolean habilitado;
    public GestionarRbacQa(JdbcTemplate db,AutorizacionMunicipal autorizacion,RepositorioAdministracionUsuarios cuentas,ObjectMapper json,
        @Value("${gamw.rbac.qa-habilitado:false}") boolean habilitado) {
        this.db=db;this.autorizacion=autorizacion;this.cuentas=cuentas;this.json=json;this.habilitado=habilitado;
    }
    public interface Estricto { @JsonAnySetter default void desconocido(String k,Object v) { throw new IllegalArgumentException("Campo RBAC no admitido."); } }
    public record Clave(String permiso,UUID periodoServicioId,boolean incluyeHistorico) implements Estricto { }
    public record Cambio(String accion,Clave clave) implements Estricto { }
    public record CambioRol(String accion,UUID rolId,UUID periodoServicioId,boolean incluyeHistorico) implements Estricto { }
    public record Lote(UUID solicitudId,long revision,String motivo,List<Cambio> permisos,List<CambioRol> roles) implements Estricto { }
    public record Definicion(UUID solicitudId,int version,String nombre,String alcance,List<String> permisos,UUID periodoServicioId,String motivo,String confirmacion) implements Estricto { }
    private ResponseStatusException error(int estado,String texto) { return new ResponseStatusException(HttpStatus.valueOf(estado),texto); }
    private void exigir(UsuarioAutenticado actor) {
        if(!habilitado || !Boolean.TRUE.equals(db.queryForObject("SELECT rbac_qa_activo()",Boolean.class))) throw error(409,"RBAC configurable deshabilitado fuera de QA aislado; D1/PENDING-12 pendientes.");
        if(!autorizacion.tiene(actor,"USUARIOS_CONSULTAR") || !autorizacion.tiene(actor,"PERMISOS_ADMINISTRAR")) throw new AccessDeniedException("Administración explícita de permisos requerida.");
    }
    private String motivo(String s) { if(s==null || s.isBlank() || s.length()>4000) throw error(400,"Fundamento obligatorio de hasta 4000 caracteres.");return s.strip(); }
    private void bloqueo() { db.execute("SELECT pg_advisory_xact_lock(220023,1)"); }
    private void objetivo(UsuarioAutenticado actor,UUID usuario) {
        if(usuario==null || usuario.equals(actor.usuarioId())) throw new AccessDeniedException("Auto-administración no habilitada.");
        var c=cuentas.cuenta(usuario,true).orElseThrow(()->error(404,"Cuenta no encontrada."));
        if(c.administracionProtegida()) throw new AccessDeniedException("Cuenta administrativa protegida; provisión controlada requerida.");
        if(!c.activo()) throw error(409,"No se modifica el acceso de una cuenta inactiva.");
    }
    private void delegacion(UsuarioAutenticado actor,Clave c) {
        if(c==null || c.permiso()==null || !PermisosDelegables.admite(c.permiso(),c.periodoServicioId()!=null) || (c.periodoServicioId()==null && c.incluyeHistorico())) throw new AccessDeniedException("Permiso o ámbito no delegable.");
        var f=db.queryForList("""
            SELECT id FROM facultad_delegacion WHERE administrador_id=? AND permiso=? AND periodo_servicio_id IS NOT DISTINCT FROM ?::uuid
             AND revocado_en IS NULL AND (NOT ? OR permite_historico) FOR SHARE
            """,actor.usuarioId(),c.permiso(),c.periodoServicioId(),c.incluyeHistorico());
        if(f.isEmpty()) throw new AccessDeniedException("Falta facultad para cada permiso, período o ampliación histórica solicitada.");
    }
    private List<String> permisosRol(UUID rol) {
        return db.query("SELECT p FROM rol_qa r JOIN version_rol_qa v ON v.rol_id=r.id AND v.numero=r.version_actual CROSS JOIN LATERAL unnest(v.permisos) p WHERE r.id=?",(rs,n)->rs.getString(1),rol);
    }
    private Map<String,Object> rol(UUID id) { var r=db.queryForList("SELECT * FROM rol_qa WHERE id=?",id);if(r.isEmpty()) throw error(404,"Rol QA no encontrado.");return r.getFirst(); }
    private long revision(UUID usuario) { return db.queryForObject("SELECT coalesce((SELECT revision FROM revision_acceso_qa WHERE usuario_id=?),0)",Long.class,usuario); }
    private void avanzar(UUID usuario) { db.update("INSERT INTO revision_acceso_qa VALUES (?,1) ON CONFLICT(usuario_id) DO UPDATE SET revision=revision_acceso_qa.revision+1",usuario); }
    private List<Map<String,Object>> asignaciones(UUID usuario) {
        return db.queryForList("""
            SELECT a.*,r.nombre,r.alcance,r.version_actual,p.fecha_inicio,p.fecha_fin,e.razon_social AS empresa
            FROM asignacion_rol_qa a JOIN rol_qa r ON r.id=a.rol_id LEFT JOIN periodo_servicio p ON p.id=a.periodo_id
            LEFT JOIN empresa_operadora e ON e.id=p.empresa_operadora_id WHERE a.usuario_id=? AND a.revocado_en IS NULL ORDER BY r.nombre
            """,usuario);
    }
    private List<Clave> efectivas(UUID usuario) {
        return db.query("""
            SELECT permiso,NULL::uuid periodo,false historico FROM concesion_municipal_efectiva WHERE usuario_id=? AND revocado_en IS NULL
            UNION ALL SELECT permiso,periodo_servicio_id,incluye_historico FROM concesion_periodo_efectiva WHERE usuario_id=? AND revocado_en IS NULL
            ORDER BY 1,2
            """,(rs,n)->new Clave(rs.getString(1),rs.getObject(2,UUID.class),rs.getBoolean(3)),usuario,usuario);
    }
    public Map<String,Object> cuenta(UsuarioAutenticado actor,UUID usuario) {
        exigir(actor);
        var c=cuentas.cuenta(usuario,false).orElseThrow(()->error(404,"Cuenta no encontrada."));
        var r=new LinkedHashMap<String,Object>();r.put("cuenta",c);r.put("revision",revision(usuario));r.put("roles",asignaciones(usuario));
        r.put("base",db.queryForList("SELECT * FROM base_rol_permiso_qa WHERE usuario_id=? ORDER BY permiso",usuario));
        r.put("adicionales",db.queryForList("""
            SELECT c.id,c.permiso,NULL::uuid periodo_servicio_id,false incluye_historico,c.otorgado_en FROM concesion_permiso c
            WHERE c.usuario_id=? AND c.revocado_en IS NULL AND NOT EXISTS(SELECT 1 FROM soporte_rol_qa s WHERE s.concesion_id=c.id)
            UNION ALL SELECT c.id,c.permiso,c.periodo_servicio_id,c.incluye_historico,c.otorgado_en FROM concesion_periodo_operador c
            WHERE c.usuario_id=? AND c.revocado_en IS NULL AND NOT EXISTS(SELECT 1 FROM soporte_rol_qa s WHERE s.concesion_id=c.id)
            """,usuario,usuario));
        r.put("exclusiones",db.queryForList("SELECT * FROM exclusion_permiso_qa WHERE usuario_id=? AND revocado_en IS NULL ORDER BY permiso",usuario));
        r.put("efectivos",efectivas(usuario));
        r.put("periodosElegibles",db.queryForList("SELECT DISTINCT p.id FROM usuario u JOIN vinculo_persona_empresa v ON v.persona_id=u.persona_natural_id JOIN periodo_servicio p ON p.empresa_operadora_id=v.empresa_operadora_id WHERE u.id=? AND v.activo AND v.fecha_inicio<=p.fecha_fin AND (v.fecha_fin IS NULL OR v.fecha_fin>=p.fecha_inicio)",UUID.class,usuario));
        var historial=db.queryForList("SELECT o.solicitud_id,o.tipo,o.motivo,o.detalle::text,o.registrada_en,u.nombre_usuario AS actor FROM operacion_rbac_qa o JOIN usuario u ON u.id=o.actor_id WHERE o.detalle @> jsonb_build_array(jsonb_build_object('usuarioId',?::text)) ORDER BY o.registrada_en DESC LIMIT 50",usuario.toString());
        for(var h:historial) h.put("detalle",json.readTree((String)h.get("detalle")));
        r.put("historial",historial);
        return r;
    }
    public List<Map<String,Object>> roles(UsuarioAutenticado actor) {
        exigir(actor);var r=db.queryForList("SELECT r.*,v.permisos,(SELECT count(*) FROM asignacion_rol_qa a WHERE a.rol_id=r.id AND a.revocado_en IS NULL) AS cuentas_afectadas FROM rol_qa r JOIN version_rol_qa v ON v.rol_id=r.id AND v.numero=r.version_actual ORDER BY r.nombre");
        // java.sql.Array no se entrega al serializador.
        for(var fila:r) fila.put("permisos",permisosRol((UUID)fila.get("id")));return r;
    }
    private String huella(Object e) {
        try { return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(json.writeValueAsString(e).getBytes(StandardCharsets.UTF_8))); }
        catch(java.security.NoSuchAlgorithmException x) { throw new IllegalStateException(x); }
    }
    @SuppressWarnings("unchecked") private Map<String,Object> reintento(UsuarioAutenticado actor,UUID solicitud,Object entrada) {
        if(solicitud==null) throw error(400,"Identificador de solicitud requerido.");
        var rows=db.queryForList("SELECT actor_id,huella,respuesta::text FROM operacion_rbac_qa WHERE solicitud_id=?",solicitud);
        if(rows.isEmpty()) return null;var r=rows.getFirst();
        if(!actor.usuarioId().equals(r.get("actor_id")) || !huella(entrada).equals(r.get("huella"))) throw error(409,"Solicitud ya utilizada con otro actor o contenido.");
        return json.readValue((String)r.get("respuesta"),Map.class);
    }
    private void auditar(UsuarioAutenticado actor,UUID solicitud,Object entrada,String tipo,String motivo,List<Map<String,Object>> detalle,Map<String,Object> respuesta) {
        db.update("INSERT INTO operacion_rbac_qa(solicitud_id,actor_id,huella,tipo,motivo,detalle,respuesta) VALUES (?,?,?,?,?,?::jsonb,?::jsonb)",solicitud,actor.usuarioId(),huella(entrada),tipo,motivo,json.writeValueAsString(detalle),json.writeValueAsString(respuesta));
    }
    private void retirar(String tabla,UUID id) {
        if(!Set.of("asignacion_rol_qa","exclusion_permiso_qa").contains(tabla)) throw new IllegalArgumentException();
        db.update("UPDATE "+tabla+" SET revocado_en=clock_timestamp() WHERE id=? AND revocado_en IS NULL",id);
    }
    private String tabla(Clave c) { return c.periodoServicioId()==null?"concesion_permiso":"concesion_periodo_operador"; }
    private List<Map<String,Object>> concesion(UUID usuario,Clave c) {
        return db.queryForList("SELECT c.* FROM "+tabla(c)+" c WHERE usuario_id=? AND permiso=? AND revocado_en IS NULL"+(c.periodoServicioId()==null?"":" AND periodo_servicio_id=?"),c.periodoServicioId()==null?new Object[]{usuario,c.permiso()}:new Object[]{usuario,c.permiso(),c.periodoServicioId()});
    }
    private UUID insertar(UUID usuario,Clave c,UUID actor,String motivo,boolean soporte) {
        UUID id=UUID.randomUUID();
        if(c.periodoServicioId()==null) db.update("INSERT INTO concesion_permiso(id,usuario_id,permiso,alcance,operador_local,motivo) VALUES (?,?,?,'MUNICIPAL_GAMW',?,?)",id,usuario,c.permiso(),"HTTP_RBAC_QA:"+actor,motivo);
        else db.update("INSERT INTO concesion_periodo_operador(id,usuario_id,periodo_servicio_id,permiso,incluye_historico,operador_local,motivo) VALUES (?,?,?,?,?,?,?)",id,usuario,c.periodoServicioId(),c.permiso(),c.incluyeHistorico(),"HTTP_RBAC_QA:"+actor,motivo);
        if(soporte) db.update("INSERT INTO soporte_rol_qa(concesion_id,por_periodo,municipal_id,periodo_id) VALUES (?,?,?,?)",id,c.periodoServicioId()!=null,c.periodoServicioId()==null?id:null,c.periodoServicioId()!=null?id:null);
        return id;
    }
    private void revocarGrant(UUID id,Clave c,UUID actor,String motivo) { db.update("UPDATE "+tabla(c)+" SET revocado_en=clock_timestamp(),revocado_por_local=?,motivo_revocacion=? WHERE id=? AND revocado_en IS NULL","HTTP_RBAC_QA:"+actor,motivo,id); }
    private boolean generado(UUID id) { return Boolean.TRUE.equals(db.queryForObject("SELECT EXISTS(SELECT 1 FROM soporte_rol_qa WHERE concesion_id=?)",Boolean.class,id)); }
    private void materializar(UUID usuario,UUID actor,String motivo) {
        var base=db.query("SELECT DISTINCT permiso,periodo_id FROM base_rol_permiso_qa WHERE usuario_id=?",(rs,n)->new Clave(rs.getString(1),rs.getObject(2,UUID.class),true),usuario);
        for(var c:base) if(concesion(usuario,c).isEmpty()) insertar(usuario,c,actor,motivo,true);
    }
    private void exigirVinculo(UUID usuario,UUID periodo) {
        if(periodo!=null && !Boolean.TRUE.equals(db.queryForObject("""
            SELECT EXISTS(SELECT 1 FROM usuario u JOIN vinculo_persona_empresa v ON v.persona_id=u.persona_natural_id
            JOIN periodo_servicio p ON p.empresa_operadora_id=v.empresa_operadora_id WHERE u.id=? AND p.id=? AND v.activo
             AND v.fecha_inicio<=p.fecha_fin AND (v.fecha_fin IS NULL OR v.fecha_fin>=p.fecha_inicio))
            """,Boolean.class,usuario,periodo))) throw new AccessDeniedException("Cuenta sin vínculo operativo elegible con la empresa del período.");
    }
    private void validarRol(UsuarioAutenticado actor,UUID usuario,Map<String,Object> rol,UUID periodo,boolean historico) {
        String alcance=(String)rol.get("alcance");
        if((alcance.equals("MUNICIPAL"))!=(periodo==null) || (periodo==null && historico)) throw error(400,"Ámbito del rol incompatible con el período.");
        if(Boolean.TRUE.equals(rol.get("protegido"))) throw new AccessDeniedException("Plantilla administrativa protegida; solo provisión QA controlada.");
        exigirVinculo(usuario,periodo);
        var permisos=permisosRol((UUID)rol.get("id"));
        if(permisos.isEmpty() && periodo!=null) delegacion(actor,new Clave("PLANIFICACION_CONSULTAR",periodo,historico));
        for(String p:permisos) delegacion(actor,new Clave(p,periodo,historico));
    }
    @Transactional public Map<String,Object> aplicar(UsuarioAutenticado actor,UUID usuario,Lote e) {
        exigir(actor);if(e==null) throw error(400,"Lote requerido.");bloqueo();
        var previo=reintento(actor,e.solicitudId(),List.of(usuario,e));if(previo!=null) return previo;
        objetivo(actor,usuario);if(revision(usuario)!=e.revision()) throw error(409,"Accesos cambiaron; recargue y revise el lote.");String fundamento=motivo(e.motivo());
        var cambios=e.permisos()==null?List.<Cambio>of():e.permisos();var roles=e.roles()==null?List.<CambioRol>of():e.roles();
        if(cambios.size()+roles.size()==0 || cambios.size()+roles.size()>100) throw error(400,"Lote de 1 a 100 cambios requerido.");
        var vistos=new HashSet<String>();var detalle=new ArrayList<Map<String,Object>>();var anteriores=efectivas(usuario);
        for(var c:cambios) {
            if(c==null || c.clave()==null || c.accion()==null || !Set.of("AGREGAR","REVOCAR","EXCLUIR","RETIRAR_EXCLUSION").contains(c.accion())) throw error(400,"Cambio de permiso inválido.");
            var k=c.clave();String clave=k.permiso()+":"+k.periodoServicioId();if(!vistos.add(clave)) throw error(400,"No se admiten cambios contradictorios o duplicados sobre el mismo permiso/ámbito.");
            if(c.accion().equals("AGREGAR")) exigirVinculo(usuario,k.periodoServicioId());
            boolean historico=k.incluyeHistorico() || anteriores.stream().anyMatch(a->Objects.equals(a.periodoServicioId(),k.periodoServicioId()) && a.permiso().equals(k.permiso()) && a.incluyeHistorico());
            if(k.periodoServicioId()!=null) historico |= Boolean.TRUE.equals(db.queryForObject("SELECT EXISTS(SELECT 1 FROM concesion_periodo_operador c WHERE c.usuario_id=? AND c.permiso=? AND c.periodo_servicio_id=? AND c.incluye_historico AND c.revocado_en IS NULL AND NOT EXISTS(SELECT 1 FROM soporte_rol_qa s WHERE s.concesion_id=c.id)) OR EXISTS(SELECT 1 FROM base_rol_permiso_qa b WHERE b.usuario_id=? AND b.permiso=? AND b.periodo_id=? AND b.incluye_historico)",Boolean.class,usuario,k.permiso(),k.periodoServicioId(),usuario,k.permiso(),k.periodoServicioId()));
            delegacion(actor,new Clave(k.permiso(),k.periodoServicioId(),historico));
        }
        for(var c:roles) {
            if(c==null || c.rolId()==null || c.accion()==null || !Set.of("ASIGNAR","RETIRAR").contains(c.accion())) throw error(400,"Cambio de rol inválido.");
            if(!vistos.add("rol:"+c.rolId()+":"+c.periodoServicioId())) throw error(400,"Rol repetido en el lote.");
            var rol=rol(c.rolId());boolean hist=c.incluyeHistorico();
            if(c.accion().equals("RETIRAR")) hist=asignaciones(usuario).stream().anyMatch(a->a.get("rol_id").equals(c.rolId()) && Objects.equals(a.get("periodo_id"),c.periodoServicioId()) && Boolean.TRUE.equals(a.get("incluye_historico")));
            validarRol(actor,usuario,rol,c.periodoServicioId(),hist);
        }
        // Todas las validaciones preceden a cualquier escritura de acceso. Un fallo SQL revierte también auditoría/revisión.
        for(var c:roles) {
            var existentes=db.queryForList("SELECT id FROM asignacion_rol_qa WHERE usuario_id=? AND rol_id=? AND periodo_id IS NOT DISTINCT FROM ?::uuid AND revocado_en IS NULL",usuario,c.rolId(),c.periodoServicioId());
            if(c.accion().equals("ASIGNAR")) {
                if(!existentes.isEmpty()) throw error(409,"Rol ya asignado; revise el estado actual.");
                db.update("INSERT INTO asignacion_rol_qa(id,usuario_id,rol_id,periodo_id,incluye_historico,actor_id,motivo) VALUES (?,?,?,?,?,?,?)",UUID.randomUUID(),usuario,c.rolId(),c.periodoServicioId(),c.incluyeHistorico(),actor.usuarioId(),fundamento);
            } else { if(existentes.isEmpty()) throw error(409,"Asignación no vigente.");retirar("asignacion_rol_qa",(UUID)existentes.getFirst().get("id")); }
            for(String p:permisosRol(c.rolId())) detalle.add(Map.of("usuarioId",usuario,"accion",c.accion()+"_ROL","rolId",c.rolId(),"permiso",p,"ambito",Objects.toString(c.periodoServicioId(),"MUNICIPAL")));
            if(permisosRol(c.rolId()).isEmpty()) detalle.add(Map.of("usuarioId",usuario,"accion",c.accion()+"_ROL","rolId",c.rolId(),"permiso","SIN_PERMISOS_ADICIONALES"));
        }
        for(var c:cambios) {
            var k=c.clave();var grant=concesion(usuario,k);
            if(c.accion().equals("AGREGAR")) {
                if(!grant.isEmpty()) {
                    UUID id=(UUID)grant.getFirst().get("id");if(!generado(id)) throw error(409,"Concesión adicional ya vigente.");revocarGrant(id,k,actor.usuarioId(),fundamento);
                }
                insertar(usuario,k,actor.usuarioId(),fundamento,false);
            } else if(c.accion().equals("REVOCAR")) {
                if(grant.isEmpty() || generado((UUID)grant.getFirst().get("id"))) throw error(409,"No hay concesión adicional vigente; para negar una base use exclusión.");
                revocarGrant((UUID)grant.getFirst().get("id"),k,actor.usuarioId(),fundamento);
            } else {
                var xs=db.queryForList("SELECT id FROM exclusion_permiso_qa WHERE usuario_id=? AND permiso=? AND periodo_id IS NOT DISTINCT FROM ?::uuid AND revocado_en IS NULL",usuario,k.permiso(),k.periodoServicioId());
                if(c.accion().equals("EXCLUIR")) {
                    if(!xs.isEmpty()) throw error(409,"Exclusión ya vigente.");
                    db.update("INSERT INTO exclusion_permiso_qa(id,usuario_id,permiso,periodo_id,actor_id,motivo) VALUES (?,?,?,?,?,?)",UUID.randomUUID(),usuario,k.permiso(),k.periodoServicioId(),actor.usuarioId(),fundamento);
                } else { if(xs.isEmpty()) throw error(409,"Exclusión no vigente.");retirar("exclusion_permiso_qa",(UUID)xs.getFirst().get("id")); }
            }
            detalle.add(Map.of("usuarioId",usuario,"accion",c.accion(),"permiso",k.permiso(),"ambito",Objects.toString(k.periodoServicioId(),"MUNICIPAL")));
        }
        materializar(usuario,actor.usuarioId(),fundamento);avanzar(usuario);
        var respuesta=new LinkedHashMap<String,Object>();respuesta.put("revision",revision(usuario));respuesta.put("anteriores",anteriores);respuesta.put("efectivos",efectivas(usuario));respuesta.put("solicitudId",e.solicitudId());
        auditar(actor,e.solicitudId(),List.of(usuario,e),"LOTE_ACCESO",fundamento,detalle,respuesta);return respuesta;
    }
    private void validarDefinicion(UsuarioAutenticado actor,Definicion e) {
        if(e==null || e.nombre()==null || e.nombre().isBlank() || e.nombre().length()>120 || e.alcance()==null || !Set.of("MUNICIPAL","PERIODO").contains(e.alcance()) || e.permisos()==null || e.permisos().isEmpty() || e.permisos().stream().anyMatch(Objects::isNull) || e.permisos().size()>40 || new HashSet<>(e.permisos()).size()!=e.permisos().size()) throw error(400,"Nombre, ámbito y permisos distintos requeridos para el rol QA.");
        if(e.alcance().equals("MUNICIPAL") != (e.periodoServicioId()==null)) throw error(400,"Período de validación requerido solo para roles empresariales.");
        motivo(e.motivo());for(String p:e.permisos()) delegacion(actor,new Clave(p,e.periodoServicioId(),false));
    }
    private void nuevaVersion(UUID id,int numero,UsuarioAutenticado actor,Definicion e) {
        db.update(con->{var ps=con.prepareStatement("INSERT INTO version_rol_qa(rol_id,numero,nombre,permisos,actor_id,motivo) VALUES (?,?,?,?,?,?)");ps.setObject(1,id);ps.setInt(2,numero);ps.setString(3,e.nombre().strip());ps.setArray(4,con.createArrayOf("text",e.permisos().toArray()));ps.setObject(5,actor.usuarioId());ps.setString(6,e.motivo());return ps;});
    }
    @Transactional public Map<String,Object> crearRol(UsuarioAutenticado actor,Definicion e) {
        exigir(actor);if(e==null) throw error(400,"Definición requerida.");bloqueo();var previo=reintento(actor,e.solicitudId(),e);if(previo!=null) return previo;validarDefinicion(actor,e);
        UUID id=UUID.randomUUID();db.update("INSERT INTO rol_qa VALUES (?,?,?,false,1)",id,e.nombre().strip(),e.alcance());nuevaVersion(id,1,actor,e);
        var r=Map.<String,Object>of("id",id,"version",1);auditar(actor,e.solicitudId(),e,"ROL_CREAR",e.motivo(),List.of(Map.of("rolId",id,"permisos",e.permisos())),r);return r;
    }
    @Transactional public Map<String,Object> previsualizar(UsuarioAutenticado actor,UUID id,Definicion e) {
        exigir(actor);validarDefinicion(actor,e);var r=rol(id);
        if(Boolean.TRUE.equals(r.get("protegido")) || !r.get("alcance").equals(e.alcance())) throw new AccessDeniedException("Rol protegido o cambio de ámbito no permitido.");
        if(((Number)r.get("version_actual")).intValue()!=e.version()) throw error(409,"La versión del rol cambió; recargue.");
        var anteriores=permisosRol(id);var afectados=db.queryForList("SELECT a.usuario_id,a.periodo_id,a.incluye_historico,a.id,u.nombre_usuario,u.activo,u.actualizado_en,coalesce(v.revision,0) AS revision FROM asignacion_rol_qa a JOIN usuario u ON u.id=a.usuario_id LEFT JOIN revision_acceso_qa v ON v.usuario_id=u.id WHERE a.rol_id=? AND a.revocado_en IS NULL ORDER BY a.usuario_id,a.id",id);
        // Antes de mostrar cuentas afectadas, comprobar TODAS las facultades del conjunto viejo y nuevo.
        var union=new HashSet<>(anteriores);union.addAll(e.permisos());
        if(afectados.isEmpty()) for(String p:union) delegacion(actor,new Clave(p,e.periodoServicioId(),false));
        for(var a:afectados) {
            UUID u=(UUID)a.get("usuario_id");if(u.equals(actor.usuarioId()) || cuentas.cuenta(u,false).orElseThrow().administracionProtegida()) throw new AccessDeniedException("El rol afecta su propia cuenta o una cuenta protegida; edición bloqueada.");
            for(String p:union) delegacion(actor,new Clave(p,(UUID)a.get("periodo_id"),Boolean.TRUE.equals(a.get("incluye_historico"))));
        }
        var resultado=new LinkedHashMap<String,Object>();resultado.put("afectados",afectados);
        resultado.put("agregados",e.permisos().stream().filter(p->!anteriores.contains(p)).toList());resultado.put("retirados",anteriores.stream().filter(p->!e.permisos().contains(p)).toList());resultado.put("sinCambios",anteriores.stream().filter(e.permisos()::contains).toList());
        resultado.put("confirmacion",huella(List.of(id,e.version(),e.nombre(),e.alcance(),e.permisos(),afectados)));return resultado;
    }
    @Transactional public Map<String,Object> editarRol(UsuarioAutenticado actor,UUID id,Definicion e) {
        exigir(actor);if(e==null) throw error(400,"Definición requerida.");bloqueo();var previo=reintento(actor,e.solicitudId(),List.of(id,e));if(previo!=null) return previo;
        // Coordina el cambio de base con escrituras operativas que retienen FOR SHARE sobre la cuenta.
        db.queryForList("SELECT u.id FROM usuario u WHERE EXISTS(SELECT 1 FROM asignacion_rol_qa a WHERE a.usuario_id=u.id AND a.rol_id=? AND a.revocado_en IS NULL) ORDER BY u.id FOR UPDATE OF u",UUID.class,id);
        var preview=previsualizar(actor,id,e);if(!Objects.equals(preview.get("confirmacion"),e.confirmacion())) throw error(409,"Revise nuevamente las cuentas afectadas antes de confirmar.");
        nuevaVersion(id,e.version()+1,actor,e);db.update("UPDATE rol_qa SET nombre=?,version_actual=version_actual+1 WHERE id=? AND version_actual=?",e.nombre().strip(),id,e.version());
        var afectados=db.queryForList("SELECT DISTINCT usuario_id FROM asignacion_rol_qa WHERE rol_id=? AND revocado_en IS NULL",UUID.class,id);
        var detalle=new ArrayList<Map<String,Object>>();
        for(UUID u:afectados) { materializar(u,actor.usuarioId(),e.motivo());avanzar(u);
            for(var a:asignaciones(u).stream().filter(a->a.get("rol_id").equals(id)).toList()) {
            for(String p:e.permisos()) detalle.add(Map.of("usuarioId",u,"rolId",id,"permiso",p,"accion","BASE_ROL_ACTUALIZADA","ambito",Objects.toString(a.get("periodo_id"),"MUNICIPAL"),"incluyeHistorico",a.get("incluye_historico")));
            @SuppressWarnings("unchecked") var retirados=(List<String>)preview.get("retirados");
            for(String p:retirados) detalle.add(Map.of("usuarioId",u,"rolId",id,"permiso",p,"accion","BASE_ROL_RETIRADA","ambito",Objects.toString(a.get("periodo_id"),"MUNICIPAL"),"incluyeHistorico",a.get("incluye_historico")));
            }
        }
        var r=Map.<String,Object>of("id",id,"version",e.version()+1,"impacto",preview);auditar(actor,e.solicitudId(),List.of(id,e),"ROL_EDITAR",e.motivo(),detalle,r);return r;
    }
}
