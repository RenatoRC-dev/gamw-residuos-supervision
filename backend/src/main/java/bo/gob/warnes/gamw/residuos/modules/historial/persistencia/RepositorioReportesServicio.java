package bo.gob.warnes.gamw.residuos.modules.historial.persistencia;

import java.sql.Timestamp;
import java.time.Instant;
import java.time.LocalDate;
import java.util.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

/**
 * CU-30: recuentos descriptivos de solo lectura sobre registros conservados. El alcance de jornadas es el mismo de CU-29: fecha de servicio
 * (inicio programado en America/La_Paz) dentro del rango, con filtros opcionales de periodo y empresa. Sin escrituras, porcentajes ni fórmulas
 * contractuales.
 */
@Repository
public class RepositorioReportesServicio {
    private final JdbcTemplate jdbc;
    public RepositorioReportesServicio(JdbcTemplate jdbc) { this.jdbc = jdbc; }

    /** Recuento y fecha del último registro (o null si no hay registros). */
    public record Conteo(long cantidad, Instant ultimoRegistro) { }

    private record Alcance(String sql, Object[] args) { }
    private static Alcance alcance(LocalDate desde, LocalDate hasta, UUID periodo, UUID empresa) {
        var sql = new StringBuilder("""
            SELECT j.id FROM jornada j JOIN periodo_servicio ps ON ps.id=j.periodo_servicio_id
             WHERE (j.inicio_programado AT TIME ZONE 'America/La_Paz')::date BETWEEN ? AND ?""");
        var args = new ArrayList<Object>(List.of(java.sql.Date.valueOf(desde), java.sql.Date.valueOf(hasta)));
        if (periodo != null) { sql.append(" AND ps.id=?"); args.add(periodo); }
        if (empresa != null) { sql.append(" AND ps.empresa_operadora_id=?"); args.add(empresa); }
        return new Alcance(sql.toString(), args.toArray());
    }
    private Conteo contar(String sql, Object... args) {
        return jdbc.queryForObject(sql, (r, n) -> {
            Timestamp t = r.getTimestamp(2);
            return new Conteo(r.getLong(1), t == null ? null : t.toInstant());
        }, args);
    }

    public Conteo jornadas(LocalDate desde, LocalDate hasta, UUID periodo, UUID empresa) {
        var a = alcance(desde, hasta, periodo, empresa);
        return contar("SELECT count(*),max(j.actualizado_en) FROM jornada j WHERE j.id IN (" + a.sql() + ")", a.args());
    }
    /** CR-JOR-01: jornadas colectivas REGISTRADAS con al menos un servicio en el alcance (cada una se cuenta una vez). */
    public Conteo jornadasColectivas(LocalDate desde, LocalDate hasta, UUID periodo, UUID empresa) {
        var a = alcance(desde, hasta, periodo, empresa);
        return contar("SELECT count(DISTINCT j.jornada_colectiva_id),max(jc.creado_en) FROM jornada j JOIN jornada_colectiva jc ON jc.id=j.jornada_colectiva_id WHERE j.id IN (" + a.sql() + ")", a.args());
    }
    /** Vehículos DISTINTOS con asignación vigente en servicios vigentes del alcance (un vehículo con varios servicios cuenta una vez). */
    public Conteo vehiculosAsignados(LocalDate desde, LocalDate hasta, UUID periodo, UUID empresa) {
        var a = alcance(desde, hasta, periodo, empresa);
        return contar("""
            SELECT count(DISTINCT vv.vehiculo_id),max(aj.creado_en) FROM asignacion_jornada aj JOIN jornada j ON j.id=aj.jornada_id
              JOIN vinculo_vehiculo_empresa vv ON vv.id=aj.vinculo_vehiculo_empresa_id
             WHERE aj.vigente_hasta IS NULL AND j.vigente AND j.id IN (""" + a.sql() + ")", a.args());
    }
    /** Jornadas del alcance sustituidas por una reprogramación (vigente=false). */
    public Conteo jornadasSustituidas(LocalDate desde, LocalDate hasta, UUID periodo, UUID empresa) {
        var a = alcance(desde, hasta, periodo, empresa);
        return contar("SELECT count(*),max(j.actualizado_en) FROM jornada j WHERE NOT j.vigente AND j.id IN (" + a.sql() + ")", a.args());
    }
    /** Jornadas del alcance con al menos un registro de asignación (vigente o histórico). */
    public Conteo jornadasConAsignacion(LocalDate desde, LocalDate hasta, UUID periodo, UUID empresa) {
        var a = alcance(desde, hasta, periodo, empresa);
        return contar("""
            SELECT count(DISTINCT a.jornada_id),max(a.creado_en) FROM asignacion_jornada a WHERE a.jornada_id IN (""" + a.sql() + ")", a.args());
    }
    public Conteo posicionesGps(LocalDate desde, LocalDate hasta, UUID periodo, UUID empresa) {
        var a = alcance(desde, hasta, periodo, empresa);
        return contar("SELECT count(*),max(p.recibido_en) FROM posicion_gps p WHERE p.jornada_id IN (" + a.sql() + ")", a.args());
    }
    public Conteo jornadasConGps(LocalDate desde, LocalDate hasta, UUID periodo, UUID empresa) {
        var a = alcance(desde, hasta, periodo, empresa);
        return contar("SELECT count(DISTINCT p.jornada_id),max(p.recibido_en) FROM posicion_gps p WHERE p.jornada_id IN (" + a.sql() + ")", a.args());
    }
    public Conteo incidencias(LocalDate desde, LocalDate hasta, UUID periodo, UUID empresa) {
        var a = alcance(desde, hasta, periodo, empresa);
        return contar("SELECT count(*),max(i.registrada_en) FROM incidencia_operativa i WHERE i.jornada_id IN (" + a.sql() + ")", a.args());
    }
    public Conteo inspecciones(LocalDate desde, LocalDate hasta, UUID periodo, UUID empresa) {
        var a = alcance(desde, hasta, periodo, empresa);
        return contar("SELECT count(*),max(n.registrada_en) FROM inspeccion n WHERE n.jornada_id IN (" + a.sql() + ")", a.args());
    }
    public Conteo reclamosVinculados(LocalDate desde, LocalDate hasta, UUID periodo, UUID empresa) {
        var a = alcance(desde, hasta, periodo, empresa);
        return contar("SELECT count(*),max(r.registrado_en) FROM reclamo_institucional r WHERE r.jornada_id IN (" + a.sql() + ")", a.args());
    }
    /** Reclamos recibidos (fecha de recepción declarada, America/La_Paz) en el rango, con o sin jornada. No admite filtro de empresa. */
    public Conteo reclamosRecibidos(LocalDate desde, LocalDate hasta) {
        return contar("""
            SELECT count(*),max(r.registrado_en) FROM reclamo_institucional r
             WHERE (r.recibido_en AT TIME ZONE 'America/La_Paz')::date BETWEEN ? AND ?""",
            java.sql.Date.valueOf(desde), java.sql.Date.valueOf(hasta));
    }
    /** Fila descriptiva por jornada (programación, asignación, registros conservados). Sin cálculo de cumplimiento. */
    public record FilaJornada(UUID id, Instant inicioProgramado, Instant finProgramado, boolean vigente, UUID empresaId, String empresa,
            UUID periodoId, String codigoRuta, String nombreRuta, int numeroVersion, String placa, Instant inicioRegistrado, Instant finRegistrado,
            long muestrasGps, Instant ultimaCaptura, long incidencias, long inspecciones, boolean fiscalizada,
            long correctivas, long correctivasRespondidas, long correctivasVerificadas) { }

    public List<FilaJornada> filasJornadas(LocalDate desde, LocalDate hasta, UUID periodo, UUID empresa, int limite) {
        var a = alcance(desde, hasta, periodo, empresa);
        var args = new ArrayList<Object>(Arrays.asList(a.args())); args.add(limite);
        return jdbc.query("""
            SELECT j.id, j.inicio_programado, j.fin_programado, j.vigente, eo.id, eo.razon_social, ps.id, r.codigo, r.nombre, rv.numero_version,
                   (SELECT v.placa FROM asignacion_jornada aj JOIN vinculo_vehiculo_empresa vv ON vv.id=aj.vinculo_vehiculo_empresa_id
                      JOIN vehiculo v ON v.id=vv.vehiculo_id WHERE aj.jornada_id=j.id ORDER BY (aj.vigente_hasta IS NULL) DESC, aj.vigente_desde DESC LIMIT 1),
                   (SELECT e.capturado_en FROM evento_ejecucion_jornada e WHERE e.jornada_id=j.id AND e.tipo_evento='INICIO'),
                   (SELECT e.capturado_en FROM evento_ejecucion_jornada e WHERE e.jornada_id=j.id AND e.tipo_evento='FIN'),
                   (SELECT count(*) FROM posicion_gps p WHERE p.jornada_id=j.id), (SELECT max(p.capturado_en) FROM posicion_gps p WHERE p.jornada_id=j.id),
                   (SELECT count(*) FROM incidencia_operativa i WHERE i.jornada_id=j.id), (SELECT count(*) FROM inspeccion n WHERE n.jornada_id=j.id),
                   EXISTS(SELECT 1 FROM fiscalizacion f WHERE f.jornada_id=j.id),
                   (SELECT count(*) FROM accion_correctiva c WHERE c.jornada_id=j.id),
                   (SELECT count(DISTINCT c.id) FROM accion_correctiva c JOIN respuesta_correctiva rc ON rc.accion_id=c.id WHERE c.jornada_id=j.id),
                   (SELECT count(DISTINCT vc.accion_id) FROM verificacion_correctiva vc WHERE vc.jornada_id=j.id)
              FROM jornada j JOIN periodo_servicio ps ON ps.id=j.periodo_servicio_id JOIN empresa_operadora eo ON eo.id=ps.empresa_operadora_id
              JOIN ruta_version rv ON rv.id=j.ruta_version_id JOIN ruta r ON r.id=rv.ruta_id
             WHERE j.id IN (""" + a.sql() + ") ORDER BY j.inicio_programado DESC, j.id LIMIT ?", (s, n) -> new FilaJornada(
            s.getObject(1, UUID.class), instante(s.getTimestamp(2)), instante(s.getTimestamp(3)), s.getBoolean(4), s.getObject(5, UUID.class), s.getString(6),
            s.getObject(7, UUID.class), s.getString(8), s.getString(9), s.getInt(10), s.getString(11), instante(s.getTimestamp(12)), instante(s.getTimestamp(13)),
            s.getLong(14), instante(s.getTimestamp(15)), s.getLong(16), s.getLong(17), s.getBoolean(18), s.getLong(19), s.getLong(20), s.getLong(21)), args.toArray());
    }
    private static Instant instante(Timestamp t) { return t == null ? null : t.toInstant(); }

    public boolean periodoExiste(UUID periodo, UUID empresa) {
        return Boolean.TRUE.equals(jdbc.queryForObject("SELECT EXISTS(SELECT 1 FROM periodo_servicio WHERE id=? AND (?::uuid IS NULL OR empresa_operadora_id=?))",
            Boolean.class, periodo, empresa, empresa));
    }
    public boolean empresaExiste(UUID empresa) {
        return Boolean.TRUE.equals(jdbc.queryForObject("SELECT EXISTS(SELECT 1 FROM empresa_operadora WHERE id=?)", Boolean.class, empresa));
    }
}
