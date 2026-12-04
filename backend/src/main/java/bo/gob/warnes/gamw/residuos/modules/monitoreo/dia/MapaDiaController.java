package bo.gob.warnes.gamw.residuos.modules.monitoreo.dia;

import bo.gob.warnes.gamw.residuos.shared.security.UsuarioAutenticado;
import java.time.LocalDate;
import java.util.UUID;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

/** Mapa operativo del día: jornadas, rutas históricas y evidencia GPS reducida para dibujo. Solo lectura. */
@RestController
@RequestMapping("/api/monitoreo/mapa-dia")
public class MapaDiaController {
    private final ConsultarMapaDia consulta;
    public MapaDiaController(ConsultarMapaDia consulta) { this.consulta = consulta; }
    @GetMapping
    public ResponseEntity<?> obtener(@AuthenticationPrincipal UsuarioAutenticado actor,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate fecha,
            @RequestParam(required = false) UUID empresaId, @RequestParam(required = false) UUID periodoId,
            @RequestParam(defaultValue = "120") int huecoSegundos, @RequestParam(required = false) UUID jornadaColectivaId) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).varyBy("Authorization").body(consulta.consultar(actor, fecha, empresaId, periodoId, huecoSegundos, jornadaColectivaId));
    }
}
