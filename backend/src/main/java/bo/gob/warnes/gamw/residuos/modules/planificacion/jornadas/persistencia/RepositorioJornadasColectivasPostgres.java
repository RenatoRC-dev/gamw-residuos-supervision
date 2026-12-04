package bo.gob.warnes.gamw.residuos.modules.planificacion.jornadas.persistencia;

import java.sql.Timestamp;
import java.time.Instant;
import java.time.LocalDate;
import java.util.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

/** CR-JOR-01: cabecera de jornada colectiva y su relación con los servicios individuales (tabla «jornada»). */
@Repository
public class RepositorioJornadasColectivasPostgres {
    private final JdbcTemplate jdbc;
    public RepositorioJornadasColectivasPostgres(JdbcTemplate jdbc) { this.jdbc = jdbc; }

    public record Cabecera(UUID id, String codigo, String nombre, LocalDate fechaOperativa, Instant inicioGeneral, Instant finGeneral,
            String observaciones, Instant creadoEn) { }
    /** Resumen descriptivo: cuenta servicios vigentes, vehículos DISTINTOS con asignación abierta y registros (sin calificar cumplimiento). */
    public record Resumen(Cabecera cabecera, long servicios, long serviciosSustituidos, long vehiculos, List<String> empresas,
            long conInicio, long conFin, long conGps) { }
    public record Servicio(UUID jornadaId, boolean vigente, Instant inicioProgramado, Instant finProgramado, UUID empresaId, String empresa,
            UUID periodoId, LocalDate periodoInicio, LocalDate periodoFin, UUID rutaId, String codigoRuta, String nombreRuta, UUID rutaVersionId,
            int numeroVersion, UUID vehiculoId, String placa, String responsable, Instant inicioRegistrado, Instant finRegistrado,
            long muestrasGps, Instant ultimaCaptura, long incidencias, UUID jornadaAntecedenteId) { }
    public record Conflicto(String placa, String responsable, Instant inicio, Instant fin, boolean vehiculo) { }
    public record Membresia(UUID jornadaId, UUID colectivaId, String codigo, String nombre) { }

    public void bloquearCodigo(String codigo) {
        jdbc.query("SELECT pg_advisory_xact_lock(hashtextextended(lower(?), 2901))", rs -> { }, codigo);
    }
    public boolean existeCodigo(String codigo) {
        return Boolean.TRUE.equals(jdbc.queryForObject("SELECT EXISTS(SELECT 1 FROM jornada_colectiva WHERE lower(codigo)=lower(?))", Boolean.class, codigo));
    }
    public void insertar(Cabecera c, UUID creadoPor) {
        jdbc.update("""
            INSERT INTO jornada_colectiva(id,codigo,nombre,fecha_operativa,inicio_general,fin_general,observaciones,creado_por,creado_en)
            VALUES (?,?,?,?,?,?,?,?,?)""", c.id(), c.codigo(), c.nombre(), java.sql.Date.valueOf(c.fechaOperativa()), Timestamp.from(c.inicioGeneral()),
            Timestamp.from(c.finGeneral()), c.observaciones(), creadoPor, Timestamp.from(c.creadoEn()));
    }
    /** Serializa planificaciones concurrentes sobre los mismos vehículos y personas (orden estable por id). */
    public void bloquearRecursos(Collection<UUID> vehiculos, Collection<UUID> personas) {
        jdbc.query("SELECT id FROM vehiculo WHERE id = ANY(?) ORDER BY id FOR UPDATE", rs -> { }, (Object) vehiculos.toArray(UUID[]::new));
        jdbc.query("SELECT id FROM persona_natural WHERE id = ANY(?) ORDER BY id FOR UPDATE", rs -> { }, (Object) personas.toArray(UUID[]::new));
    }
    /** Servicios vigentes con asignación abierta del mismo vehículo o persona cuya ventana programada se superpone. */
    public List<Conflicto> conflictos(UUID vehiculoId, UUID personaId, Instant inicio, Instant fin) {
        return jdbc.query("""
            SELECT v.placa, concat_ws(' ', pn.nombres, pn.apellido_paterno) responsable, j.inicio_programado, j.fin_programado, vv.vehiculo_id = ? AS por_vehiculo
              FROM jornada j JOIN asignacion_jornada a ON a.jornada_id=j.id AND a.vigente_hasta IS NULL
              JOIN vinculo_vehiculo_empresa vv ON vv.id=a.vinculo_vehiculo_empresa_id JOIN vehiculo v ON v.id=vv.vehiculo_id
              JOIN vinculo_persona_empresa vp ON vp.id=a.vinculo_persona_empresa_id JOIN persona_natural pn ON pn.id=vp.persona_id
             WHERE j.vigente AND (vv.vehiculo_id=? OR vp.persona_id=?)
               AND j.inicio_programado < ? AND coalesce(j.fin_programado, j.inicio_programado + interval '1 microsecond') > ?
             ORDER BY j.inicio_programado LIMIT 5""",
            (r, i) -> new Conflicto(r.getString(1), r.getString(2), r.getTimestamp(3).toInstant(), r.getTimestamp(4) == null ? null : r.getTimestamp(4).toInstant(), r.getBoolean(5)),
            vehiculoId, vehiculoId, personaId, Timestamp.from(fin), Timestamp.from(inicio));
    }
    public Optional<Cabecera> buscar(UUID id) {
        return jdbc.query("SELECT * FROM jornada_colectiva WHERE id=?", (r, i) -> cabecera(r), id).stream().findFirst();
    }
    public List<Resumen> listar(LocalDate desde, LocalDate hasta, UUID empresa, String buscar, int limite) {
        return buscar(desde,hasta,empresa,buscar,limite,0,null,null);
    }
    public List<Resumen> buscar(LocalDate desde, LocalDate hasta, UUID empresa, String buscar, int limite,int desplazamiento,String ejecucion,Boolean gps) {
        var args = new ArrayList<Object>(List.of(java.sql.Date.valueOf(desde), java.sql.Date.valueOf(hasta)));
        var filtro = new StringBuilder();
        if (empresa != null) { filtro.append(" AND EXISTS(SELECT 1 FROM jornada j2 JOIN periodo_servicio p2 ON p2.id=j2.periodo_servicio_id WHERE j2.jornada_colectiva_id=c.id AND p2.empresa_operadora_id=?)"); args.add(empresa); }
        if (buscar != null && !buscar.isBlank()) {
            filtro.append("""
              AND (c.codigo ILIKE ? OR c.nombre ILIKE ? OR EXISTS(
                SELECT 1 FROM jornada sj JOIN periodo_servicio sp ON sp.id=sj.periodo_servicio_id JOIN empresa_operadora se ON se.id=sp.empresa_operadora_id
                LEFT JOIN asignacion_jornada sa ON sa.jornada_id=sj.id LEFT JOIN vinculo_vehiculo_empresa sv ON sv.id=sa.vinculo_vehiculo_empresa_id
                LEFT JOIN vehiculo v ON v.id=sv.vehiculo_id LEFT JOIN vinculo_persona_empresa vp ON vp.id=sa.vinculo_persona_empresa_id LEFT JOIN persona_natural pn ON pn.id=vp.persona_id
                WHERE sj.jornada_colectiva_id=c.id AND (se.razon_social ILIKE ? OR v.placa ILIKE ? OR concat_ws(' ',pn.nombres,pn.apellido_paterno,pn.apellido_materno) ILIKE ?)))
              """);var b="%"+buscar.strip()+"%";for(int n=0;n<5;n++)args.add(b);
        }
        if(gps!=null)filtro.append(gps?" AND EXISTS(SELECT 1 FROM jornada gj JOIN posicion_gps g ON g.jornada_id=gj.id WHERE gj.jornada_colectiva_id=c.id)":" AND NOT EXISTS(SELECT 1 FROM jornada gj JOIN posicion_gps g ON g.jornada_id=gj.id WHERE gj.jornada_colectiva_id=c.id)");
        if(ejecucion!=null){filtro.append(" AND EXISTS(SELECT 1 FROM jornada ej JOIN evento_ejecucion_jornada ev ON ev.jornada_id=ej.id WHERE ej.jornada_colectiva_id=c.id AND ev.tipo_evento=?)");args.add(ejecucion);}
        args.add(limite);
        args.add(desplazamiento);
        return jdbc.query("""
            SELECT c.*,
              (SELECT count(*) FROM jornada j WHERE j.jornada_colectiva_id=c.id AND j.vigente) servicios,
              (SELECT count(*) FROM jornada j WHERE j.jornada_colectiva_id=c.id AND NOT j.vigente) sustituidos,
              (SELECT count(DISTINCT vv.vehiculo_id) FROM jornada j JOIN asignacion_jornada a ON a.jornada_id=j.id AND a.vigente_hasta IS NULL
                  JOIN vinculo_vehiculo_empresa vv ON vv.id=a.vinculo_vehiculo_empresa_id WHERE j.jornada_colectiva_id=c.id AND j.vigente) vehiculos,
              (SELECT coalesce(array_agg(DISTINCT e.razon_social ORDER BY e.razon_social), '{}') FROM jornada j JOIN periodo_servicio p ON p.id=j.periodo_servicio_id
                  JOIN empresa_operadora e ON e.id=p.empresa_operadora_id WHERE j.jornada_colectiva_id=c.id) empresas,
              (SELECT count(DISTINCT e.jornada_id) FROM evento_ejecucion_jornada e JOIN jornada j ON j.id=e.jornada_id WHERE j.jornada_colectiva_id=c.id AND j.vigente AND e.tipo_evento='INICIO') con_inicio,
              (SELECT count(DISTINCT e.jornada_id) FROM evento_ejecucion_jornada e JOIN jornada j ON j.id=e.jornada_id WHERE j.jornada_colectiva_id=c.id AND j.vigente AND e.tipo_evento='FIN') con_fin,
              (SELECT count(DISTINCT g.jornada_id) FROM posicion_gps g JOIN jornada j ON j.id=g.jornada_id WHERE j.jornada_colectiva_id=c.id AND j.vigente) con_gps
              FROM jornada_colectiva c WHERE c.fecha_operativa BETWEEN ? AND ?""" + " " + filtro + " ORDER BY c.fecha_operativa DESC, c.inicio_general DESC, c.codigo,c.id LIMIT ? OFFSET ?",
            (r, i) -> new Resumen(cabecera(r), r.getLong("servicios"), r.getLong("sustituidos"), r.getLong("vehiculos"),
                List.of((String[]) r.getArray("empresas").getArray()), r.getLong("con_inicio"), r.getLong("con_fin"), r.getLong("con_gps")), args.toArray());
    }
    public List<Servicio> servicios(UUID colectivaId) {
        return jdbc.query("""
            SELECT j.id, j.vigente, j.inicio_programado, j.fin_programado, e.id empresa_id, e.razon_social, p.id periodo_id, p.fecha_inicio, p.fecha_fin,
                   r.id ruta_id, r.codigo, r.nombre, rv.id version_id, rv.numero_version, a.vehiculo_id, a.placa, a.responsable,
                   (SELECT ev.capturado_en FROM evento_ejecucion_jornada ev WHERE ev.jornada_id=j.id AND ev.tipo_evento='INICIO') inicio_reg,
                   (SELECT ev.capturado_en FROM evento_ejecucion_jornada ev WHERE ev.jornada_id=j.id AND ev.tipo_evento='FIN') fin_reg,
                   (SELECT count(*) FROM posicion_gps g WHERE g.jornada_id=j.id) muestras,
                   (SELECT max(g.capturado_en) FROM posicion_gps g WHERE g.jornada_id=j.id) ultima,
                   (SELECT count(*) FROM incidencia_operativa i WHERE i.jornada_id=j.id) incidencias, j.jornada_antecedente_id
              FROM jornada j JOIN periodo_servicio p ON p.id=j.periodo_servicio_id JOIN empresa_operadora e ON e.id=p.empresa_operadora_id
              JOIN ruta_version rv ON rv.id=j.ruta_version_id JOIN ruta r ON r.id=rv.ruta_id
              LEFT JOIN LATERAL (SELECT v.id vehiculo_id, v.placa, concat_ws(' ', pn.nombres, pn.apellido_paterno) responsable
                  FROM asignacion_jornada aj JOIN vinculo_vehiculo_empresa vv ON vv.id=aj.vinculo_vehiculo_empresa_id JOIN vehiculo v ON v.id=vv.vehiculo_id
                  JOIN vinculo_persona_empresa vp ON vp.id=aj.vinculo_persona_empresa_id JOIN persona_natural pn ON pn.id=vp.persona_id
                 WHERE aj.jornada_id=j.id ORDER BY (aj.vigente_hasta IS NULL) DESC, aj.vigente_desde DESC LIMIT 1) a ON true
             WHERE j.jornada_colectiva_id=? ORDER BY j.vigente DESC, j.inicio_programado, a.placa, j.id""",
            (r, i) -> new Servicio(r.getObject("id", UUID.class), r.getBoolean("vigente"), r.getTimestamp("inicio_programado").toInstant(),
                instante(r.getTimestamp("fin_programado")), r.getObject("empresa_id", UUID.class), r.getString("razon_social"), r.getObject("periodo_id", UUID.class),
                r.getObject("fecha_inicio", LocalDate.class), r.getObject("fecha_fin", LocalDate.class), r.getObject("ruta_id", UUID.class), r.getString("codigo"),
                r.getString("nombre"), r.getObject("version_id", UUID.class), r.getInt("numero_version"), r.getObject("vehiculo_id", UUID.class), r.getString("placa"),
                r.getString("responsable"), instante(r.getTimestamp("inicio_reg")), instante(r.getTimestamp("fin_reg")), r.getLong("muestras"),
                instante(r.getTimestamp("ultima")), r.getLong("incidencias"), r.getObject("jornada_antecedente_id", UUID.class)), colectivaId);
    }
    /** Contexto colectivo de servicios concretos (p. ej. trabajo propio del conductor); nunca enumera otros servicios. */
    public Map<UUID, Membresia> membresias(Collection<UUID> jornadas) {
        if (jornadas.isEmpty()) return Map.of();
        var salida = new HashMap<UUID, Membresia>();
        jdbc.query("SELECT j.id, c.id, c.codigo, c.nombre FROM jornada j JOIN jornada_colectiva c ON c.id=j.jornada_colectiva_id WHERE j.id = ANY(?)",
            rs -> { salida.put(rs.getObject(1, UUID.class), new Membresia(rs.getObject(1, UUID.class), rs.getObject(2, UUID.class), rs.getString(3), rs.getString(4))); },
            (Object) jornadas.toArray(UUID[]::new));
        return salida;
    }
    private static Instant instante(Timestamp t) { return t == null ? null : t.toInstant(); }
    private static Cabecera cabecera(java.sql.ResultSet r) throws java.sql.SQLException {
        return new Cabecera(r.getObject("id", UUID.class), r.getString("codigo"), r.getString("nombre"), r.getObject("fecha_operativa", LocalDate.class),
            r.getTimestamp("inicio_general").toInstant(), r.getTimestamp("fin_general").toInstant(), r.getString("observaciones"), r.getTimestamp("creado_en").toInstant());
    }
}
