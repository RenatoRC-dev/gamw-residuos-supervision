package bo.gob.warnes.gamw.residuos.modules.monitoreo.seguimiento.dominio;

import java.time.Instant;
import java.util.*;

public interface RepositorioContextoTrayectoria {
    List<Resumen> listar(int limite,int desplazamiento);
    Optional<Resumen> obtener(UUID jornadaId);
    /** Jornadas de un único período (consulta empresarial V27). */
    default List<Resumen> listarPeriodo(UUID periodo,int limite,int desplazamiento) { throw new UnsupportedOperationException(); }
    default List<Resumen> listarPeriodoAutorizado(UUID periodo,int limite,int desplazamiento,UUID actor) { throw new UnsupportedOperationException(); }
    record Resumen(UUID jornadaId,Instant inicioProgramado,Instant finProgramado,UUID periodoServicioId,
            String empresaOperadora,UUID rutaId,String codigoRuta,String nombreRuta,UUID rutaVersionId,int numeroVersion) { }
}
