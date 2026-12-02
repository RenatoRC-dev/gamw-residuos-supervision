package bo.gob.warnes.gamw.residuos.modules.administracion.identidad.gestion.api;

import bo.gob.warnes.gamw.residuos.modules.administracion.identidad.gestion.aplicacion.AprovisionarCuentas;
import bo.gob.warnes.gamw.residuos.modules.administracion.identidad.gestion.aplicacion.AprovisionarCuentas.*;
import bo.gob.warnes.gamw.residuos.shared.security.UsuarioAutenticado;
import java.util.UUID;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

/** V26: alta de cuentas y reemisión de credencial temporal. Respuestas no almacenables (contienen la credencial una sola vez). */
@RestController
public class AprovisionamientoCuentasController {
    private final AprovisionarCuentas servicio;
    public AprovisionamientoCuentasController(AprovisionarCuentas servicio) { this.servicio = servicio; }
    private <T> ResponseEntity<T> privada(T datos) { return ResponseEntity.ok().cacheControl(CacheControl.noStore()).header("Pragma", "no-cache").varyBy("Authorization").body(datos); }

    @PostMapping("/api/administracion/identidad/cuentas")
    public ResponseEntity<CuentaCreada> crear(@AuthenticationPrincipal UsuarioAutenticado a, @RequestBody NuevaCuentaMunicipal e) { return privada(servicio.crearMunicipal(a, e)); }

    @PostMapping("/api/administracion/identidad/usuarios/{id}/credencial-temporal")
    public ResponseEntity<CredencialTemporal> reemitir(@AuthenticationPrincipal UsuarioAutenticado a, @PathVariable UUID id, @RequestBody Reemision e) { return privada(servicio.reemitirMunicipal(a, id, e)); }

    @PostMapping("/api/empresa/periodos/{periodo}/cuentas")
    public ResponseEntity<CuentaCreada> crearEmpresa(@AuthenticationPrincipal UsuarioAutenticado a, @PathVariable UUID periodo, @RequestBody NuevaCuentaEmpresa e) { return privada(servicio.crearEmpresa(a, periodo, e)); }

    @PostMapping("/api/empresa/periodos/{periodo}/cuentas/{id}/credencial-temporal")
    public ResponseEntity<CredencialTemporal> reemitirEmpresa(@AuthenticationPrincipal UsuarioAutenticado a, @PathVariable UUID periodo, @PathVariable UUID id, @RequestBody Reemision e) { return privada(servicio.reemitirEmpresa(a, periodo, id, e)); }
}
