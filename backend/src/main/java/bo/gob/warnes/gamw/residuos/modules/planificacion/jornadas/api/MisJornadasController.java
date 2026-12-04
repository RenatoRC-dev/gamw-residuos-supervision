package bo.gob.warnes.gamw.residuos.modules.planificacion.jornadas.api;

import bo.gob.warnes.gamw.residuos.modules.planificacion.jornadas.aplicacion.ConsultarMisJornadas;
import bo.gob.warnes.gamw.residuos.modules.planificacion.jornadas.dominio.ContextoOperativoJornada;
import bo.gob.warnes.gamw.residuos.shared.security.UsuarioAutenticado;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import java.util.stream.Collectors;
import bo.gob.warnes.gamw.residuos.modules.planificacion.jornadas.persistencia.RepositorioJornadasColectivasPostgres;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
public class MisJornadasController {
    private final ConsultarMisJornadas jornadas;
    private final RepositorioJornadasColectivasPostgres colectivas;
    public MisJornadasController(ConsultarMisJornadas jornadas,RepositorioJornadasColectivasPostgres colectivas) { this.jornadas=jornadas;this.colectivas=colectivas; }

    @GetMapping("/api/mis-jornadas")
    public List<RespuestaJornadaAsignada> consultar(@AuthenticationPrincipal UsuarioAutenticado actor) {
        if (actor == null) throw new ResponseStatusException(HttpStatus.UNAUTHORIZED,"Se requiere identidad GAMW autenticada.");
        var propias = jornadas.consultar(actor);
        // CR-JOR-01 (aditivo): solo código y nombre de la jornada colectiva del servicio PROPIO; nunca otros servicios ni vehículos.
        var membresias = colectivas.membresias(propias.stream().map(j -> j.jornadaId()).collect(Collectors.toSet()));
        return propias.stream().map(j -> new RespuestaJornadaAsignada(
                j.jornadaId(),j.asignacionJornadaId(),j.inicioProgramado(),j.finProgramado(),j.vigente(),j.vigenteDesde(),j.vigenteHasta(),j.contextoOperativo(),
                membresias.containsKey(j.jornadaId()) ? new ContextoColectivo(membresias.get(j.jornadaId()).codigo(),membresias.get(j.jornadaId()).nombre()) : null)).toList();
    }
    public record ContextoColectivo(String codigo,String nombre) { }
    public record RespuestaJornadaAsignada(UUID jornadaId,UUID asignacionJornadaId,Instant inicioProgramado,
            Instant finProgramado,boolean vigente,Instant vigenteDesde,Instant vigenteHasta,ContextoOperativoJornada contextoOperativo,ContextoColectivo jornadaColectiva) { }
}
