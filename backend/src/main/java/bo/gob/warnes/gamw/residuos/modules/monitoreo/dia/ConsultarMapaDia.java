package bo.gob.warnes.gamw.residuos.modules.monitoreo.dia;

import bo.gob.warnes.gamw.residuos.modules.administracion.identidad.autorizacion.AutorizacionMunicipal;
import bo.gob.warnes.gamw.residuos.shared.security.UsuarioAutenticado;
import java.sql.Timestamp;
import java.time.Instant;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.*;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

/**
 * Mapa operativo de un día (CU-15/16, RF-12): todas las jornadas autorizadas cuya FECHA DE SERVICIO (inicio programado en
 * America/La_Paz) es la fecha indicada —mismo criterio que historial y reportes; una jornada nocturna pertenece al día en que
 * empieza—, con la VERSIÓN HISTÓRICA de ruta de cada jornada y su evidencia GPS. Solo lectura y acotado (máx. 200 jornadas).
 * Las trayectorias se REDUCEN solo para dibujar (cada k-ésima muestra), conservando primera/última y los dos extremos de cada
 * intervalo sin muestras; las muestras originales no se modifican. La distancia es una ESTIMACIÓN por tramos entre muestras
 * consecutivas separadas como máximo por {@code huecoSegundos} (parámetro técnico provisional, no contractual). Nada de esto
 * expresa recolección ni cumplimiento.
 */
@Service
@Transactional(readOnly = true)
public class ConsultarMapaDia {
    public static final int LIMITE_JORNADAS = 200, PUNTOS_POR_JORNADA = 400;
    private final AutorizacionMunicipal permisos;
    private final JdbcTemplate jdbc;
    private final ObjectMapper json;
    public ConsultarMapaDia(AutorizacionMunicipal permisos, JdbcTemplate jdbc, ObjectMapper json) { this.permisos = permisos; this.jdbc = jdbc; this.json = json; }

    public record Muestra(double lon, double lat, Instant capturadoEn) { }
    public record ResumenGps(long muestras, Instant primera, Instant ultima, long intervalosSinMuestras, double distanciaEstimadaMetros,
            List<List<Muestra>> tramos, Muestra ultimaPosicion, Instant ultimaRecepcion, Double ultimaPrecisionMetros) { }
    /** Responsable = persona del vínculo de la ASIGNACIÓN histórica de la jornada (no el personal vigente). Incidencias: solo con CORRECTIVA_CONSULTAR. */
    public record JornadaDia(UUID id, Instant inicioProgramado, Instant finProgramado, boolean vigente, UUID empresaId, String empresa, UUID periodoId,
            java.time.LocalDate periodoInicio, java.time.LocalDate periodoFin, Long incidencias,
            UUID rutaId, String codigoRuta, String nombreRuta, UUID rutaVersionId, int numeroVersion, double longitudPlanificadaMetros, JsonNode rutaPlanificada,
            UUID vehiculoId, String placa, String conductor, String ejecucion, Instant inicioRegistrado, Instant finRegistrado, ResumenGps gps,
            UUID jornadaColectivaId, String codigoColectiva, String nombreColectiva) { }
    /** CR-JOR-01: jornadas colectivas REGISTRADAS con servicios en la fecha (nunca agrupaciones inferidas por fecha). */
    public record ColectivaDia(UUID id, String codigo, String nombre, Instant inicioGeneral, Instant finGeneral, long servicios) { }
    public record MapaDia(LocalDate fecha, String criterio, int huecoSegundos, boolean truncado, boolean ejecucionVisible, List<JornadaDia> jornadas,
            List<ColectivaDia> colectivas, UUID colectivaSeleccionada) { }

    public MapaDia consultar(UsuarioAutenticado actor, LocalDate fecha, UUID empresa, UUID periodo, int huecoSegundos) {
        return consultar(actor, fecha, empresa, periodo, huecoSegundos, null);
    }
    public MapaDia consultar(UsuarioAutenticado actor, LocalDate fecha, UUID empresa, UUID periodo, int huecoSegundos, UUID colectiva) {
        permisos.exigirConsultaTrayectoria(actor); // antes de revelar existencia de jornadas
        if (fecha == null) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Indique la fecha (AAAA-MM-DD).");
        if (huecoSegundos < 10 || huecoSegundos > 3600) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "huecoSegundos fuera de 10–3600.");
        boolean ejec = permisos.tiene(actor, "MONITOREO_JORNADA_CONSULTAR"), corr = permisos.tiene(actor, "CORRECTIVA_CONSULTAR");
        var args = new ArrayList<Object>(List.of(java.sql.Date.valueOf(fecha)));
        var filtro = new StringBuilder();
        if (empresa != null) { filtro.append(" AND ps.empresa_operadora_id=?"); args.add(empresa); }
        if (periodo != null) { filtro.append(" AND ps.id=?"); args.add(periodo); }
        // Directorio de jornadas colectivas del día con los MISMOS filtros (antes de aplicar la selección).
        var argsColectivas = new ArrayList<Object>(args);
        var colectivas = jdbc.query("""
            SELECT jc.id, jc.codigo, jc.nombre, jc.inicio_general, jc.fin_general, count(*) servicios
              FROM jornada j JOIN jornada_colectiva jc ON jc.id=j.jornada_colectiva_id JOIN periodo_servicio ps ON ps.id=j.periodo_servicio_id
             WHERE j.vigente AND (j.inicio_programado AT TIME ZONE 'America/La_Paz')::date = ?""" + filtro + " GROUP BY jc.id ORDER BY jc.inicio_general, jc.codigo", (r, i) -> new ColectivaDia(r.getObject(1, UUID.class), r.getString(2), r.getString(3),
                r.getTimestamp(4).toInstant(), r.getTimestamp(5).toInstant(), r.getLong(6)), argsColectivas.toArray());
        if (colectiva != null) { filtro.append(" AND j.jornada_colectiva_id=?"); args.add(colectiva); }
        args.add(LIMITE_JORNADAS + 1);
        args.add(0, ejec); // No derivar el contexto de eventos cuya consulta no está autorizada.
        var filas = jdbc.queryForList("""
            SELECT j.id, j.inicio_programado, j.fin_programado, j.vigente, eo.id empresa_id, eo.razon_social, ps.id periodo_id, ps.fecha_inicio, ps.fecha_fin,
                   j.jornada_colectiva_id, (SELECT jc.codigo FROM jornada_colectiva jc WHERE jc.id=j.jornada_colectiva_id) codigo_colectiva,
                   (SELECT jc.nombre FROM jornada_colectiva jc WHERE jc.id=j.jornada_colectiva_id) nombre_colectiva,
                   (SELECT count(*) FROM incidencia_operativa i WHERE i.jornada_id=j.id) incidencias, r.id ruta_id, r.codigo, r.nombre,
                   rv.id version_id, rv.numero_version, ST_Length(rv.geometria::geography) longitud, ST_AsGeoJSON(rv.geometria,7) geojson,
                   a.vehiculo_id, a.placa, a.conductor,
                   (SELECT e.capturado_en FROM evento_ejecucion_jornada e WHERE e.jornada_id=j.id AND e.tipo_evento='INICIO') inicio_reg,
                   (SELECT e.capturado_en FROM evento_ejecucion_jornada e WHERE e.jornada_id=j.id AND e.tipo_evento='FIN') fin_reg
              FROM jornada j JOIN periodo_servicio ps ON ps.id=j.periodo_servicio_id JOIN empresa_operadora eo ON eo.id=ps.empresa_operadora_id
              JOIN ruta_version rv ON rv.id=j.ruta_version_id JOIN ruta r ON r.id=rv.ruta_id
              LEFT JOIN LATERAL (SELECT v.id vehiculo_id, v.placa, concat_ws(' ', pn.nombres, pn.apellido_paterno) conductor
                  FROM asignacion_jornada aj JOIN vinculo_vehiculo_empresa vv ON vv.id=aj.vinculo_vehiculo_empresa_id JOIN vehiculo v ON v.id=vv.vehiculo_id
                  JOIN vinculo_persona_empresa vp ON vp.id=aj.vinculo_persona_empresa_id JOIN persona_natural pn ON pn.id=vp.persona_id
                 WHERE aj.jornada_id=j.id ORDER BY (aj.id = coalesce(
                    (SELECT pg.asignacion_jornada_id FROM posicion_gps pg WHERE pg.jornada_id=j.id ORDER BY pg.capturado_en DESC,pg.captura_id DESC,pg.id DESC LIMIT 1),
                    (SELECT ev.asignacion_jornada_id FROM evento_ejecucion_jornada ev WHERE ev.jornada_id=j.id AND ? ORDER BY ev.capturado_en DESC,ev.recibido_en DESC,ev.id DESC LIMIT 1)
                 )) DESC NULLS LAST, (aj.vigente_hasta IS NULL) DESC, aj.vigente_desde DESC LIMIT 1) a ON true
             WHERE (j.inicio_programado AT TIME ZONE 'America/La_Paz')::date = ?""" + filtro + " ORDER BY j.inicio_programado, j.id LIMIT ?", args.toArray());
        boolean truncado = filas.size() > LIMITE_JORNADAS;
        var ids = filas.stream().limit(LIMITE_JORNADAS).map(f -> (UUID) f.get("id")).toArray(UUID[]::new);
        Map<UUID, ResumenGps> gps = ids.length == 0 ? Map.of() : gps(ids, huecoSegundos);
        var jornadas = filas.stream().limit(LIMITE_JORNADAS).map(f -> {
            Instant ini = instante(f.get("inicio_reg")), fin = instante(f.get("fin_reg"));
            return new JornadaDia((UUID) f.get("id"), instante(f.get("inicio_programado")), instante(f.get("fin_programado")), (Boolean) f.get("vigente"),
                (UUID) f.get("empresa_id"), (String) f.get("razon_social"), (UUID) f.get("periodo_id"),
                ((java.sql.Date) f.get("fecha_inicio")).toLocalDate(), ((java.sql.Date) f.get("fecha_fin")).toLocalDate(), corr ? ((Number) f.get("incidencias")).longValue() : null,
                (UUID) f.get("ruta_id"), (String) f.get("codigo"), (String) f.get("nombre"),
                (UUID) f.get("version_id"), ((Number) f.get("numero_version")).intValue(), ((Number) f.get("longitud")).doubleValue(), json.readTree((String) f.get("geojson")),
                (UUID) f.get("vehiculo_id"), (String) f.get("placa"), (String) f.get("conductor"),
                !ejec ? null : fin != null ? "FIN_REGISTRADO" : ini != null ? "INICIO_REGISTRADO" : "SIN_INICIO_REGISTRADO", ejec ? ini : null, ejec ? fin : null,
                gps.getOrDefault((UUID) f.get("id"), new ResumenGps(0, null, null, 0, 0, List.of(), null, null, null)),
                (UUID) f.get("jornada_colectiva_id"), (String) f.get("codigo_colectiva"), (String) f.get("nombre_colectiva"));
        }).toList();
        return new MapaDia(fecha, "Fecha de servicio = inicio programado en America/La_Paz (una jornada nocturna pertenece al día en que empieza)",
            huecoSegundos, truncado, ejec, jornadas, colectivas, colectiva);
    }

    private Map<UUID, ResumenGps> gps(UUID[] ids, int hueco) {
        var porJornada = new LinkedHashMap<UUID, List<Object[]>>();
        jdbc.query("""
            SELECT p.jornada_id, ST_X(p.geometria), ST_Y(p.geometria), p.capturado_en,
                   extract(epoch FROM p.capturado_en - lag(p.capturado_en) OVER w),
                   ST_Distance(p.geometria::geography, (lag(p.geometria) OVER w)::geography), p.recibido_en, p.precision_metros,
                   lag(p.asignacion_jornada_id) OVER w IS DISTINCT FROM p.asignacion_jornada_id AS cambio_asignacion
              FROM posicion_gps p WHERE p.jornada_id = ANY(?)
            WINDOW w AS (PARTITION BY p.jornada_id ORDER BY p.capturado_en, p.captura_id, p.id)
             ORDER BY p.jornada_id, p.capturado_en, p.captura_id, p.id""", rs -> {
            porJornada.computeIfAbsent(rs.getObject(1, UUID.class), k -> new ArrayList<>()).add(new Object[] {
                rs.getDouble(2), rs.getDouble(3), rs.getTimestamp(4).toInstant(), rs.getObject(5) == null ? null : rs.getDouble(5), rs.getObject(6) == null ? null : rs.getDouble(6),
                rs.getTimestamp(7).toInstant(), rs.getDouble(8), rs.getBoolean(9) });
        }, (Object) ids);
        var salida = new HashMap<UUID, ResumenGps>();
        porJornada.forEach((id, m) -> {
            int n = m.size(), k = Math.max(1, (int) Math.ceil(n / (double) PUNTOS_POR_JORNADA));
            double distancia = 0; long huecos = 0;
            var tramos = new ArrayList<List<Muestra>>(); var actual = new ArrayList<Muestra>();
            for (int i = 0; i < n; i++) {
                Object[] r = m.get(i); Double dt = (Double) r[3], d = (Double) r[4];
                boolean huecoTemporal = dt != null && dt > hueco;
                boolean corte = huecoTemporal || (Boolean) r[7];
                if (huecoTemporal) huecos++;
                if (!corte && d != null) distancia += d;
                boolean antesDeHueco = i + 1 < n && ((Boolean) m.get(i + 1)[7] || m.get(i + 1)[3] != null && (Double) m.get(i + 1)[3] > hueco);
                if (corte && !actual.isEmpty()) { tramos.add(actual); actual = new ArrayList<>(); }
                if (i == 0 || i == n - 1 || corte || antesDeHueco || i % k == 0) actual.add(new Muestra((Double) r[0], (Double) r[1], (Instant) r[2]));
            }
            if (!actual.isEmpty()) tramos.add(actual);
            Object[] u = m.get(n - 1);
            salida.put(id, new ResumenGps(n, (Instant) m.get(0)[2], (Instant) u[2], huecos, Math.round(distancia), tramos, new Muestra((Double) u[0], (Double) u[1], (Instant) u[2]), (Instant) u[5], (Double) u[6]));
        });
        return salida;
    }
    private static Instant instante(Object o) { return o instanceof Timestamp t ? t.toInstant().truncatedTo(ChronoUnit.MICROS) : o instanceof java.time.OffsetDateTime od ? od.toInstant() : null; }
}
