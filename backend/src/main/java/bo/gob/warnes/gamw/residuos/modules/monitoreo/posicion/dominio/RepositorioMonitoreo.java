package bo.gob.warnes.gamw.residuos.modules.monitoreo.posicion.dominio;

import bo.gob.warnes.gamw.residuos.modules.ejecucion.gps.dominio.PosicionGps;
import bo.gob.warnes.gamw.residuos.modules.monitoreo.seguimiento.dominio.RepositorioContextoTrayectoria.Resumen;
import java.time.Instant;
import java.util.*;

public interface RepositorioMonitoreo {
    default List<JornadaActiva> activas(int limite,int desplazamiento) { return activas(limite,desplazamiento,null); }
    /** periodo null = todas (monitoreo municipal); con periodo = solo jornadas de ese período (consulta empresarial V27). */
    List<JornadaActiva> activas(int limite,int desplazamiento,UUID periodo);
    default List<JornadaActiva> activasAutorizadas(int limite,int desplazamiento,UUID periodo,UUID actor) { throw new UnsupportedOperationException(); }
    record JornadaActiva(Resumen contexto,UUID vehiculoId,String placa,Instant inicioRegistrado,
            PosicionGps ultimaPosicion,String referenciaGeojson,String responsable) { }
}
