package bo.gob.warnes.gamw.residuos.modules.planificacion.jornadas.persistencia;

import bo.gob.warnes.gamw.residuos.modules.planificacion.jornadas.dominio.*;
import java.sql.*;
import java.time.Instant;
import java.util.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

@Repository
public class RepositorioJornadasPostgres implements RepositorioJornadas {
    private final JdbcTemplate jdbc;
    private final tools.jackson.databind.ObjectMapper json;
    public RepositorioJornadasPostgres(JdbcTemplate jdbc, tools.jackson.databind.ObjectMapper json) { this.jdbc = jdbc; this.json = json; }
    public void insertar(Jornada j) {
        jdbc.update("""
                INSERT INTO jornada(id,periodo_servicio_id,ruta_version_id,inicio_programado,fin_programado,jornada_antecedente_id,motivo_reprogramacion,vigente,creado_en,actualizado_en)
                VALUES (?,?,?,?,?,?,?,?,?,?)
                """,j.id(),j.periodoServicioId(),j.rutaVersionId(),Timestamp.from(j.inicioProgramado()),tiempo(j.finProgramado()),j.jornadaAntecedenteId(),
                j.motivoReprogramacion(),j.vigente(),Timestamp.from(j.creadoEn()),Timestamp.from(j.actualizadoEn()));
    }
    @Override
    public void insertarEnColectiva(Jornada j,UUID colectiva) {
        jdbc.update("""
                INSERT INTO jornada(id,periodo_servicio_id,ruta_version_id,inicio_programado,fin_programado,jornada_antecedente_id,motivo_reprogramacion,vigente,creado_en,actualizado_en,jornada_colectiva_id)
                VALUES (?,?,?,?,?,?,?,?,?,?,?)
                """,j.id(),j.periodoServicioId(),j.rutaVersionId(),Timestamp.from(j.inicioProgramado()),tiempo(j.finProgramado()),j.jornadaAntecedenteId(),
                j.motivoReprogramacion(),j.vigente(),Timestamp.from(j.creadoEn()),Timestamp.from(j.actualizadoEn()),colectiva);
    }
    public Optional<Jornada> buscar(UUID id,boolean bloquear) {
        return jdbc.query("SELECT * FROM jornada WHERE id=?" + (bloquear ? " FOR UPDATE" : ""),this::leerJornada,id).stream().findFirst();
    }
    public List<Jornada> listar() { return jdbc.query("SELECT * FROM jornada ORDER BY inicio_programado,id",this::leerJornada); }
    public List<JornadaAsignada> asignadasAPersona(UUID personaId) {
        return jdbc.query("""
                SELECT j.id AS jornada_id,a.id AS asignacion_id,j.inicio_programado,j.fin_programado,
                       j.vigente,a.vigente_desde,a.vigente_hasta,
                       ps.id AS periodo_id,ps.fecha_inicio,ps.fecha_fin,ps.empresa_operadora_id,e.razon_social,
                       r.id AS ruta_id,r.codigo,r.nombre,rv.id AS ruta_version_id,rv.numero_version,ST_AsGeoJSON(rv.geometria) AS geometria_ruta,
                       ve.id AS vehiculo_id,ve.placa,ve.anio,a.vinculo_persona_empresa_id,a.vinculo_vehiculo_empresa_id
                FROM asignacion_jornada a JOIN jornada j ON j.id=a.jornada_id
                JOIN vinculo_persona_empresa v ON v.id=a.vinculo_persona_empresa_id
                JOIN periodo_servicio ps ON ps.id=j.periodo_servicio_id
                JOIN empresa_operadora e ON e.id=ps.empresa_operadora_id
                JOIN ruta_version rv ON rv.id=j.ruta_version_id
                JOIN ruta r ON r.id=rv.ruta_id
                JOIN vinculo_vehiculo_empresa vv ON vv.id=a.vinculo_vehiculo_empresa_id
                JOIN vehiculo ve ON ve.id=vv.vehiculo_id
                WHERE v.persona_id=? ORDER BY j.inicio_programado,j.id,a.vigente_desde,a.id
                """, (r,i) -> new JornadaAsignada(r.getObject("jornada_id",UUID.class),r.getObject("asignacion_id",UUID.class),
                instante(r,"inicio_programado"),instante(r,"fin_programado"),r.getBoolean("vigente"),
                instante(r,"vigente_desde"),instante(r,"vigente_hasta"),
                new ContextoOperativoJornada(
                    new ContextoOperativoJornada.Periodo(r.getObject("periodo_id",UUID.class),r.getObject("fecha_inicio",java.time.LocalDate.class),
                        r.getObject("fecha_fin",java.time.LocalDate.class),r.getObject("empresa_operadora_id",UUID.class),r.getString("razon_social")),
                    new ContextoOperativoJornada.RutaReferencia(r.getObject("ruta_id",UUID.class),r.getString("codigo"),r.getString("nombre"),
                        r.getObject("ruta_version_id",UUID.class),r.getInt("numero_version"),json.readTree(r.getString("geometria_ruta"))),
                    new ContextoOperativoJornada.VehiculoAsignado(r.getObject("vehiculo_id",UUID.class),r.getString("placa"),r.getObject("anio",Integer.class)),
                    r.getObject("vinculo_persona_empresa_id",UUID.class),r.getObject("vinculo_vehiculo_empresa_id",UUID.class))),personaId);
    }
    public void sustituir(UUID id,Instant actualizadoEn) {
        jdbc.update("UPDATE jornada SET vigente=false,actualizado_en=? WHERE id=? AND vigente=true",Timestamp.from(actualizadoEn),id);
    }
    public void insertarAsignacion(AsignacionJornada a) {
        jdbc.update("""
                INSERT INTO asignacion_jornada(id,jornada_id,vinculo_vehiculo_empresa_id,vinculo_persona_empresa_id,vigente_desde,vigente_hasta,motivo_cambio,creado_en)
                VALUES (?,?,?,?,?,?,?,?)
                """,a.id(),a.jornadaId(),a.vinculoVehiculoEmpresaId(),a.vinculoPersonaEmpresaId(),Timestamp.from(a.vigenteDesde()),tiempo(a.vigenteHasta()),a.motivoCambio(),Timestamp.from(a.creadoEn()));
    }
    public Optional<AsignacionJornada> actual(UUID id) {
        return jdbc.query("SELECT * FROM asignacion_jornada WHERE jornada_id=? AND vigente_hasta IS NULL",this::leerAsignacion,id).stream().findFirst();
    }
    public List<AsignacionJornada> asignaciones(UUID id) {
        return jdbc.query("SELECT * FROM asignacion_jornada WHERE jornada_id=? ORDER BY vigente_desde,creado_en,id",this::leerAsignacion,id);
    }
    public Optional<AsignacionJornada> asignacionPorId(UUID id) {
        return jdbc.query("SELECT * FROM asignacion_jornada WHERE id=?",this::leerAsignacion,id).stream().findFirst();
    }
    public void cerrarAsignacion(UUID id,Instant hasta) {
        jdbc.update("UPDATE asignacion_jornada SET vigente_hasta=? WHERE id=? AND vigente_hasta IS NULL",Timestamp.from(hasta),id);
    }
    private Timestamp tiempo(Instant instante) { return instante == null ? null : Timestamp.from(instante); }
    private Instant instante(ResultSet r,String columna) throws SQLException {
        var t = r.getTimestamp(columna); return t == null ? null : t.toInstant();
    }
    private Jornada leerJornada(ResultSet r,int i) throws SQLException {
        return new Jornada(r.getObject("id",UUID.class),r.getObject("periodo_servicio_id",UUID.class),r.getObject("ruta_version_id",UUID.class),
                instante(r,"inicio_programado"),instante(r,"fin_programado"),r.getObject("jornada_antecedente_id",UUID.class),
                r.getString("motivo_reprogramacion"),r.getBoolean("vigente"),instante(r,"creado_en"),instante(r,"actualizado_en"));
    }
    private AsignacionJornada leerAsignacion(ResultSet r,int i) throws SQLException {
        return new AsignacionJornada(r.getObject("id",UUID.class),r.getObject("jornada_id",UUID.class),r.getObject("vinculo_vehiculo_empresa_id",UUID.class),
                r.getObject("vinculo_persona_empresa_id",UUID.class),instante(r,"vigente_desde"),instante(r,"vigente_hasta"),r.getString("motivo_cambio"),instante(r,"creado_en"));
    }
}
