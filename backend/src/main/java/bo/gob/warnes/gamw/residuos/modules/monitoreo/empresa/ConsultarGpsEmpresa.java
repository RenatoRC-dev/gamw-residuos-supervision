package bo.gob.warnes.gamw.residuos.modules.monitoreo.empresa;

import bo.gob.warnes.gamw.residuos.modules.monitoreo.posicion.aplicacion.ConsultarMonitoreo;
import bo.gob.warnes.gamw.residuos.modules.monitoreo.posicion.dominio.RepositorioMonitoreo;
import bo.gob.warnes.gamw.residuos.modules.monitoreo.seguimiento.aplicacion.ConsultarSeguimientoGps;
import bo.gob.warnes.gamw.residuos.modules.monitoreo.seguimiento.aplicacion.ConsultarTrayectoriasAutorizadas;
import bo.gob.warnes.gamw.residuos.modules.monitoreo.seguimiento.dominio.RepositorioContextoTrayectoria;
import bo.gob.warnes.gamw.residuos.modules.planificacion.rutas.dominio.RepositorioRuta;
import bo.gob.warnes.gamw.residuos.shared.security.UsuarioAutenticado;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.*;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.authentication.InsufficientAuthenticationException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import tools.jackson.databind.ObjectMapper;

/**
 * V27 · consulta empresarial de evidencia GPS con concesión explícita POR PERÍODO (GPS_EMPRESA_CONSULTAR).
 * Solo jornadas del período concedido (y por tanto de su empresa). No concede monitoreo municipal, otras empresas,
 * revisión técnica, fiscalización ni conclusiones de cumplimiento. D1 sigue pendiente para producción.
 */
@Service
@Transactional(readOnly = true)
public class ConsultarGpsEmpresa {
    public static final String PERMISO = "GPS_EMPRESA_CONSULTAR";
    private final JdbcTemplate jdbc;
    private final RepositorioMonitoreo monitoreo;
    private final RepositorioContextoTrayectoria contextos;
    private final ConsultarSeguimientoGps seguimiento;
    private final RepositorioRuta rutas;
    private final ObjectMapper json;
    private final long umbral;
    public ConsultarGpsEmpresa(JdbcTemplate jdbc, RepositorioMonitoreo monitoreo, RepositorioContextoTrayectoria contextos, ConsultarSeguimientoGps seguimiento,
            RepositorioRuta rutas, ObjectMapper json, @Value("${gamw.monitoreo.antiguedad-segundos:120}") long umbral) {
        this.jdbc = jdbc; this.monitoreo = monitoreo; this.contextos = contextos; this.seguimiento = seguimiento; this.rutas = rutas; this.json = json; this.umbral = umbral;
    }

    private void exigirPeriodo(UsuarioAutenticado actor, UUID periodo) {
        if (actor == null) throw new InsufficientAuthenticationException("Identidad autenticada requerida.");
        if (!Boolean.TRUE.equals(jdbc.queryForObject("""
            SELECT EXISTS(SELECT 1 FROM concesion_periodo_efectiva c JOIN usuario u ON u.id=c.usuario_id
             WHERE u.id=? AND u.activo AND c.periodo_servicio_id=? AND c.permiso=? AND c.revocado_en IS NULL)""",
            Boolean.class, actor.usuarioId(), periodo, PERMISO))) throw new AccessDeniedException("Sin concesión de evidencia GPS para este período.");
    }
    /** La jornada debe pertenecer a un período concedido y estar dentro del alcance temporal de la concesión. */
    private void exigirJornada(UsuarioAutenticado actor, UUID jornada) {
        if (actor == null) throw new InsufficientAuthenticationException("Identidad autenticada requerida.");
        if (!Boolean.TRUE.equals(jdbc.queryForObject("""
            SELECT EXISTS(SELECT 1 FROM concesion_periodo_efectiva c JOIN usuario u ON u.id=c.usuario_id JOIN jornada j ON j.periodo_servicio_id=c.periodo_servicio_id
             WHERE u.id=? AND u.activo AND j.id=? AND c.permiso=? AND c.revocado_en IS NULL
              AND (c.incluye_historico OR (j.inicio_programado>=c.otorgado_en AND j.creado_en>=c.otorgado_en)))""",
            Boolean.class, actor.usuarioId(), jornada, PERMISO))) throw new AccessDeniedException("Jornada fuera del período o alcance concedido.");
    }
    private static void pagina(int limite, int desplazamiento, int maximo) {
        if (limite < 1 || limite > maximo || desplazamiento < 0 || desplazamiento > 10_000_000)
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Paginación fuera de límites.");
    }

    /** Disponibilidad de la vista empresarial (para la navegación): 403 si la cuenta no tiene ninguna concesión V27 vigente. */
    public void exigirAlguna(UsuarioAutenticado actor) {
        if (actor == null) throw new InsufficientAuthenticationException("Identidad autenticada requerida.");
        if (!Boolean.TRUE.equals(jdbc.queryForObject("""
            SELECT EXISTS(SELECT 1 FROM concesion_periodo_efectiva c JOIN usuario u ON u.id=c.usuario_id
             WHERE u.id=? AND u.activo AND c.permiso=? AND c.revocado_en IS NULL)""", Boolean.class, actor.usuarioId(), PERMISO)))
            throw new AccessDeniedException("Sin concesión de evidencia GPS empresarial.");
    }

    public ConsultarMonitoreo.Vista monitoreo(UsuarioAutenticado actor, UUID periodo, int limite, int desplazamiento) {
        exigirPeriodo(actor, periodo);
        pagina(limite, desplazamiento, 100);
        var filas = monitoreo.activasAutorizadas(limite + 1, desplazamiento, periodo, actor.usuarioId());
        return new ConsultarMonitoreo.Vista(Instant.now(), umbral, filas.stream().limit(limite).map(j -> new ConsultarMonitoreo.Jornada(j.contexto(), j.vehiculoId(),
            j.placa(), j.inicioRegistrado(), j.ultimaPosicion(), json.readTree(j.referenciaGeojson()), j.responsable())).toList(), filas.size() > limite ? desplazamiento + limite : null);
    }
    public ConsultarTrayectoriasAutorizadas.ListaJornadas jornadas(UsuarioAutenticado actor, UUID periodo, int limite, int desplazamiento) {
        exigirPeriodo(actor, periodo);
        pagina(limite, desplazamiento, 100);
        var filas = contextos.listarPeriodoAutorizado(periodo, limite + 1, desplazamiento, actor.usuarioId());
        return new ConsultarTrayectoriasAutorizadas.ListaJornadas(filas.stream().limit(limite).toList(), filas.size() > limite ? desplazamiento + limite : null);
    }
    /** Campo aditivo: identifica evidencia propia sin abrir el directorio municipal. */
    public record Responsabilidad(String placa,String responsable,String periodo,String fuente) { }
    public record DetalleEmpresa(RepositorioContextoTrayectoria.Resumen contexto,ConsultarTrayectoriasAutorizadas.LineaReferencia rutaReferencia,ConsultarSeguimientoGps.Pagina seguimiento,Responsabilidad responsabilidad) { }
    public DetalleEmpresa trayectoria(UsuarioAutenticado actor, UUID jornada, int limite, int desplazamiento, Instant corte) {
        exigirJornada(actor, jornada); // Antes de revelar existencia o metadatos.
        pagina(limite, desplazamiento, 1000);
        Instant ahora = Instant.now();
        if (corte != null && corte.isAfter(ahora)) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Corte de recepción futuro.");
        if (corte == null) corte = ahora.truncatedTo(ChronoUnit.MICROS);
        var contexto = contextos.obtener(jornada).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Jornada no disponible."));
        var version = rutas.versionPorId(contexto.rutaVersionId()).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Referencia no disponible."));
        var responsabilidad=jdbc.queryForObject("""
            SELECT a.placa,a.responsable,ps.fecha_inicio::text||' — '||ps.fecha_fin::text periodo,
              CASE WHEN gp.asignacion_jornada_id IS NULL THEN 'programacion' ELSE 'evidencia' END fuente
            FROM jornada j JOIN periodo_servicio ps ON ps.id=j.periodo_servicio_id
            LEFT JOIN LATERAL (SELECT g.asignacion_jornada_id FROM posicion_gps g WHERE g.jornada_id=j.id AND g.recibido_en<=?
              ORDER BY g.capturado_en DESC,g.captura_id DESC,g.id DESC LIMIT 1) gp ON true
            LEFT JOIN LATERAL (SELECT v.placa,concat_ws(' ',p.nombres,p.apellido_paterno,p.apellido_materno) responsable
              FROM asignacion_jornada aj JOIN vinculo_vehiculo_empresa vv ON vv.id=aj.vinculo_vehiculo_empresa_id JOIN vehiculo v ON v.id=vv.vehiculo_id
              JOIN vinculo_persona_empresa vp ON vp.id=aj.vinculo_persona_empresa_id JOIN persona_natural p ON p.id=vp.persona_id
              WHERE aj.jornada_id=j.id ORDER BY (aj.id=gp.asignacion_jornada_id) DESC NULLS LAST,(aj.vigente_hasta IS NULL) DESC,aj.vigente_desde DESC LIMIT 1) a ON true
            WHERE j.id=?
            """,(r,n)->new Responsabilidad(r.getString("placa"),r.getString("responsable"),r.getString("periodo"),r.getString("fuente")),java.sql.Timestamp.from(corte),jornada);
        return new DetalleEmpresa(contexto, new ConsultarTrayectoriasAutorizadas.LineaReferencia("LineString", version.geometria().coordenadas()),
            seguimiento.consultarPagina(jornada, limite, desplazamiento, corte),responsabilidad);
    }
}
