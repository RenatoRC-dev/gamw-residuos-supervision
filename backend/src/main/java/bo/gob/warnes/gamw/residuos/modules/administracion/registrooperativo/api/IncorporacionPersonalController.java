package bo.gob.warnes.gamw.residuos.modules.administracion.registrooperativo.api;

import bo.gob.warnes.gamw.residuos.modules.administracion.registrooperativo.aplicacion.IncorporacionPersonal;
import bo.gob.warnes.gamw.residuos.shared.security.UsuarioAutenticado;
import java.util.UUID;
import org.springframework.http.*;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
public class IncorporacionPersonalController {
 private final IncorporacionPersonal servicio;
 public IncorporacionPersonalController(IncorporacionPersonal servicio){this.servicio=servicio;}
 private ResponseEntity<?> privada(Object datos){return ResponseEntity.ok().cacheControl(CacheControl.noStore()).varyBy("Authorization").body(datos);}
 @GetMapping("/api/incorporacion/empresas/{empresa}") public ResponseEntity<?> contexto(@AuthenticationPrincipal UsuarioAutenticado actor,@PathVariable UUID empresa){return privada(servicio.municipal(actor,empresa));}
 @GetMapping("/api/incorporacion/empresas/{empresa}/personas") public ResponseEntity<?> buscar(@AuthenticationPrincipal UsuarioAutenticado actor,@PathVariable UUID empresa,@RequestParam(defaultValue="") String buscar,@RequestParam(defaultValue="0") int desplazamiento){return privada(servicio.buscar(actor,empresa,buscar,desplazamiento));}
 @PostMapping("/api/incorporacion/empresas/{empresa}/personas") public ResponseEntity<?> alta(@AuthenticationPrincipal UsuarioAutenticado actor,@PathVariable UUID empresa,@RequestBody IncorporacionPersonal.Alta datos){return privada(servicio.alta(actor,empresa,datos));}
 @PostMapping("/api/incorporacion/empresas/{empresa}/vinculos") public ResponseEntity<?> incorporar(@AuthenticationPrincipal UsuarioAutenticado actor,@PathVariable UUID empresa,@RequestBody IncorporacionPersonal.Incorporar datos){return privada(servicio.incorporar(actor,empresa,datos));}
 // Directorio de «Usuarios y permisos» y ficha (PERSONAS_CONSULTAR o USUARIOS_CONSULTAR; cuentas/empresas/perfiles según sus propios permisos).
 @GetMapping("/api/incorporacion/personal") public ResponseEntity<?> directorio(@AuthenticationPrincipal UsuarioAutenticado actor,@RequestParam(defaultValue="") String buscar,@RequestParam(required=false) UUID empresa,@RequestParam(required=false) UUID funcion,@RequestParam(defaultValue="") String acceso,@RequestParam(required=false) UUID perfil,@RequestParam(defaultValue="") String alcance,@RequestParam(defaultValue="0") int desplazamiento){return privada(servicio.directorioGlobal(actor,buscar,empresa,funcion,acceso,perfil,alcance,desplazamiento));}
 @GetMapping("/api/incorporacion/personas/{persona}") public ResponseEntity<?> ficha(@AuthenticationPrincipal UsuarioAutenticado actor,@PathVariable UUID persona){return privada(servicio.ficha(actor,persona));}
 @GetMapping("/api/empresa/mi-contexto") public ResponseEntity<?> contextos(@AuthenticationPrincipal UsuarioAutenticado actor){return privada(servicio.contextos(actor));}
 @GetMapping("/api/empresa/periodos/{periodo}/equipo") public ResponseEntity<?> equipo(@AuthenticationPrincipal UsuarioAutenticado actor,@PathVariable UUID periodo){return privada(servicio.equipo(actor,periodo));}
 // Gestión empresarial del personal propio: período concedido + PERSONAL_EMPRESA_GESTIONAR, verificado en el servidor.
 @GetMapping("/api/empresa/periodos/{periodo}/personas") public ResponseEntity<?> buscarDocumento(@AuthenticationPrincipal UsuarioAutenticado actor,@PathVariable UUID periodo,@RequestParam(defaultValue="") String documento){return privada(servicio.buscarDocumento(actor,periodo,documento));}
 @PostMapping("/api/empresa/periodos/{periodo}/personal") public ResponseEntity<?> incorporarEmpresa(@AuthenticationPrincipal UsuarioAutenticado actor,@PathVariable UUID periodo,@RequestBody IncorporacionPersonal.IncorporarEmpresa datos){return privada(servicio.incorporarEmpresa(actor,periodo,datos));}
 @PutMapping("/api/empresa/periodos/{periodo}/personal/{vinculo}") public ResponseEntity<?> actualizarVinculoEmpresa(@AuthenticationPrincipal UsuarioAutenticado actor,@PathVariable UUID periodo,@PathVariable UUID vinculo,@RequestBody IncorporacionPersonal.VinculoEmpresa datos){return privada(servicio.actualizarVinculoEmpresa(actor,periodo,vinculo,datos));}
}
