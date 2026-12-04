package bo.gob.warnes.gamw.residuos.modules.administracion.identidad.rbac;

import bo.gob.warnes.gamw.residuos.shared.security.UsuarioAutenticado;
import java.util.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional(readOnly=true)
public class CapacidadesEfectivas {
    private final JdbcTemplate db;
    public CapacidadesEfectivas(JdbcTemplate db) { this.db=db; }
    public Map<String,Object> consultar(UsuarioAutenticado actor) {
        if(actor==null || !Boolean.TRUE.equals(db.queryForObject("SELECT EXISTS(SELECT 1 FROM usuario WHERE id=? AND activo)",Boolean.class,actor.usuarioId()))) throw new AccessDeniedException("Cuenta activa requerida.");
        var municipales=db.queryForList("SELECT permiso FROM concesion_municipal_efectiva WHERE usuario_id=? AND revocado_en IS NULL ORDER BY permiso",String.class,actor.usuarioId());
        var periodos=db.queryForList("""
            SELECT c.permiso,c.periodo_servicio_id,c.incluye_historico,p.empresa_operadora_id,e.razon_social,p.fecha_inicio,p.fecha_fin
            FROM concesion_periodo_efectiva c JOIN periodo_servicio p ON p.id=c.periodo_servicio_id JOIN empresa_operadora e ON e.id=p.empresa_operadora_id
            WHERE c.usuario_id=? AND c.revocado_en IS NULL ORDER BY p.fecha_inicio,c.permiso
            """,actor.usuarioId());
        var vistas=new LinkedHashMap<String,Boolean>();
        Map<String,String> individuales=Map.ofEntries(
            Map.entry("/administracion/usuarios","USUARIOS_CONSULTAR"),Map.entry("/rutas","RUTAS_CONSULTAR"),Map.entry("/jornadas","JORNADAS_CONSULTAR"),
            Map.entry("/referencias","REFERENCIA_ESPACIAL_CONSULTAR"),Map.entry("/monitoreo","MONITOREO_JORNADA_CONSULTAR"),
            Map.entry("/trayectorias","TRAYECTORIA_JORNADA_CONSULTAR"),Map.entry("/monitoreo/mapa-dia","TRAYECTORIA_JORNADA_CONSULTAR"),Map.entry("/fiscalizacion","FISCALIZACION_CONSULTAR"),
            Map.entry("/correctivas","CORRECTIVA_CONSULTAR"),Map.entry("/historial-servicio","JORNADAS_CONSULTAR"),Map.entry("/reportes-servicio","JORNADAS_CONSULTAR"));
        individuales.forEach((ruta,p)->vistas.put(ruta,municipales.contains(p)));
        vistas.put("/operadores",municipales.stream().anyMatch(Set.of("EMPRESAS_CONSULTAR","PERSONAS_CONSULTAR","VEHICULOS_CONSULTAR","PERIODOS_CONSULTAR")::contains));
        vistas.put("/revision-gps",municipales.stream().anyMatch(Set.of("GPS_INTEGRIDAD_REVISAR","GPS_COINCIDENCIAS_REVISAR","GPS_DESVIOS_REVISAR")::contains));
        vistas.put("/reclamos",municipales.contains("RECLAMO_CONSULTAR") || municipales.contains("PUNTO_CRITICO_CONSULTAR"));
        vistas.put("/bitacora",false); // No existe permiso aprobado; no se inventa por rol QA.
        vistas.put("/empresa/jornadas",periodos.stream().anyMatch(p->Set.of("PLANIFICACION_CONSULTAR","JORNADA_PROGRAMAR","JORNADA_ASIGNAR","JORNADA_REPROGRAMAR").contains(p.get("permiso"))));
        vistas.put("/mi-empresa",Boolean.TRUE.equals(db.queryForObject("""
            SELECT EXISTS(SELECT 1 FROM concesion_periodo_efectiva c JOIN periodo_servicio p ON p.id=c.periodo_servicio_id
             JOIN empresa_operadora e ON e.id=p.empresa_operadora_id WHERE c.usuario_id=? AND c.revocado_en IS NULL
              AND c.permiso IN ('JORNADA_ASIGNAR','PERSONAL_EMPRESA_GESTIONAR','CUENTAS_EMPRESA_APROVISIONAR') AND p.activo AND e.activo AND p.fecha_fin>=(now() AT TIME ZONE 'America/La_Paz')::date)
            """,Boolean.class,actor.usuarioId())));
        vistas.put("/empresa/correctivas",periodos.stream().anyMatch(p->p.get("permiso").equals("CORRECTIVA_CONSULTAR")));
        vistas.put("/empresa/monitoreo",periodos.stream().anyMatch(p->p.get("permiso").equals("GPS_EMPRESA_CONSULTAR")));
        return Map.of("rbacQaHabilitado",db.queryForObject("SELECT rbac_qa_activo()",Boolean.class),"municipales",municipales,"periodos",periodos,"vistas",vistas);
    }
}
