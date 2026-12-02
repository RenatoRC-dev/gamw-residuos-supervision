package bo.gob.warnes.gamw.residuos.modules.administracion.identidad.rbac;

import bo.gob.warnes.gamw.residuos.shared.security.UsuarioAutenticado;
import java.util.UUID;
import org.springframework.http.*;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
public class RbacQaController {
    private final GestionarRbacQa rbac;
    private final CapacidadesEfectivas capacidades;
    public RbacQaController(GestionarRbacQa rbac,CapacidadesEfectivas capacidades) { this.rbac=rbac;this.capacidades=capacidades; }
    private ResponseEntity<?> privada(Object datos) { return ResponseEntity.ok().cacheControl(CacheControl.noStore()).varyBy("Authorization").body(datos); }
    @GetMapping("/api/autenticacion/capacidades") public ResponseEntity<?> capacidades(@AuthenticationPrincipal UsuarioAutenticado a) { return privada(capacidades.consultar(a)); }
    @GetMapping("/api/administracion/rbac-qa/roles") public ResponseEntity<?> roles(@AuthenticationPrincipal UsuarioAutenticado a) { return privada(rbac.roles(a)); }
    @PostMapping("/api/administracion/rbac-qa/roles") public ResponseEntity<?> crear(@AuthenticationPrincipal UsuarioAutenticado a,@RequestBody GestionarRbacQa.Definicion e) { return privada(rbac.crearRol(a,e)); }
    @PostMapping("/api/administracion/rbac-qa/roles/{id}/previsualizacion") public ResponseEntity<?> preview(@AuthenticationPrincipal UsuarioAutenticado a,@PathVariable UUID id,@RequestBody GestionarRbacQa.Definicion e) { return privada(rbac.previsualizar(a,id,e)); }
    @PutMapping("/api/administracion/rbac-qa/roles/{id}") public ResponseEntity<?> editar(@AuthenticationPrincipal UsuarioAutenticado a,@PathVariable UUID id,@RequestBody GestionarRbacQa.Definicion e) { return privada(rbac.editarRol(a,id,e)); }
    @GetMapping("/api/administracion/rbac-qa/cuentas/{id}") public ResponseEntity<?> cuenta(@AuthenticationPrincipal UsuarioAutenticado a,@PathVariable UUID id) { return privada(rbac.cuenta(a,id)); }
    @PostMapping("/api/administracion/rbac-qa/cuentas/{id}/lotes") public ResponseEntity<?> lote(@AuthenticationPrincipal UsuarioAutenticado a,@PathVariable UUID id,@RequestBody GestionarRbacQa.Lote e) { return privada(rbac.aplicar(a,id,e)); }
}
