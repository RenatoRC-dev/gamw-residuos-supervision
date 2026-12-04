package bo.gob.warnes.gamw.residuos.modules.planificacion.jornadas.dominio;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface RepositorioJornadas {
    void insertar(Jornada jornada);
    /** CR-JOR-01: la pertenencia a una jornada colectiva se fija al insertar (la programación histórica no admite UPDATE). */
    default void insertarEnColectiva(Jornada jornada,UUID jornadaColectivaId) { throw new UnsupportedOperationException("Repositorio sin soporte de jornada colectiva."); }
    Optional<Jornada> buscar(UUID id,boolean bloquear);
    List<Jornada> listar();
    List<JornadaAsignada> asignadasAPersona(UUID personaId);
    void sustituir(UUID jornadaId,Instant actualizadoEn);
    void insertarAsignacion(AsignacionJornada asignacion);
    Optional<AsignacionJornada> actual(UUID jornadaId);
    Optional<AsignacionJornada> asignacionPorId(UUID id);
    List<AsignacionJornada> asignaciones(UUID jornadaId);
    void cerrarAsignacion(UUID asignacionId,Instant vigenteHasta);
}
