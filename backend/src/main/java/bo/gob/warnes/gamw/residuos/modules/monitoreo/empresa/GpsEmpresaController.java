package bo.gob.warnes.gamw.residuos.modules.monitoreo.empresa;

import bo.gob.warnes.gamw.residuos.shared.security.UsuarioAutenticado;
import java.time.Instant;
import java.util.UUID;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

/** V27: evidencia GPS de la propia empresa por período concedido. Solo lectura. */
@RestController
@RequestMapping("/api/empresa")
public class GpsEmpresaController {
    private final ConsultarGpsEmpresa consulta;
    public GpsEmpresaController(ConsultarGpsEmpresa consulta) { this.consulta = consulta; }
    private static <T> ResponseEntity<T> privada(T datos) { return ResponseEntity.ok().cacheControl(CacheControl.noStore()).varyBy("Authorization").body(datos); }

    @GetMapping("/monitoreo/disponible")
    public ResponseEntity<?> disponible(@AuthenticationPrincipal UsuarioAutenticado actor) {
        consulta.exigirAlguna(actor);
        return privada(java.util.Map.of("disponible", true));
    }
    @GetMapping("/periodos/{periodoId}/monitoreo")
    public ResponseEntity<?> monitoreo(@AuthenticationPrincipal UsuarioAutenticado actor, @PathVariable UUID periodoId,
            @RequestParam(defaultValue = "50") int limite, @RequestParam(defaultValue = "0") int desplazamiento) {
        return privada(consulta.monitoreo(actor, periodoId, limite, desplazamiento));
    }
    @GetMapping("/periodos/{periodoId}/trayectorias")
    public ResponseEntity<?> jornadas(@AuthenticationPrincipal UsuarioAutenticado actor, @PathVariable UUID periodoId,
            @RequestParam(defaultValue = "50") int limite, @RequestParam(defaultValue = "0") int desplazamiento) {
        return privada(consulta.jornadas(actor, periodoId, limite, desplazamiento));
    }
    @GetMapping("/jornadas/{jornadaId}/trayectoria")
    public ResponseEntity<?> trayectoria(@AuthenticationPrincipal UsuarioAutenticado actor, @PathVariable UUID jornadaId,
            @RequestParam(defaultValue = "500") int limite, @RequestParam(defaultValue = "0") int desplazamiento,
            @RequestParam(required = false) Instant corteRecepcion) {
        return privada(consulta.trayectoria(actor, jornadaId, limite, desplazamiento, corteRecepcion));
    }
}
