package bo.gob.warnes.gamw.residuos.modules.administracion.identidad.api;

import bo.gob.warnes.gamw.residuos.modules.administracion.identidad.aplicacion.CredencialesInvalidas;
import bo.gob.warnes.gamw.residuos.modules.administracion.identidad.aplicacion.LimitadorIntentosAcceso;
import bo.gob.warnes.gamw.residuos.modules.administracion.identidad.aplicacion.ServicioAutenticacion;
import jakarta.servlet.http.HttpServletRequest;
import bo.gob.warnes.gamw.residuos.shared.security.UsuarioAutenticado;
import bo.gob.warnes.gamw.residuos.shared.security.AutenticacionUsuario;
import org.springframework.security.core.Authentication;
import com.fasterxml.jackson.annotation.JsonAnySetter;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import java.time.Instant;
import java.util.UUID;
import org.springframework.context.annotation.Profile;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

/** Intercambio mínimo de credenciales y consulta de la identidad autenticada. */
@RestController
@RequestMapping("/api/autenticacion")
@Profile("!desarrollo-local & !smoke")
public class AutenticacionController {
    private final ServicioAutenticacion autenticacion;
    private final LimitadorIntentosAcceso limitador;

    public AutenticacionController(ServicioAutenticacion autenticacion, LimitadorIntentosAcceso limitador) {
        this.autenticacion = autenticacion;
        this.limitador = limitador;
    }

    @PostMapping("/login")
    public RespuestaInicioSesion login(@Valid @RequestBody SolicitudInicioSesion solicitud, HttpServletRequest peticion) {
        // Origen TCP inmediato: no se confía en cabeceras reenviadas sin un proxy configurado (decisión de despliegue).
        String origen = peticion.getRemoteAddr();
        limitador.verificar(origen, solicitud.nombreUsuario());
        ServicioAutenticacion.Sesion sesion;
        try {
            sesion = autenticacion.autenticar(solicitud.nombreUsuario(), solicitud.contrasena());
        } catch (CredencialesInvalidas error) {
            limitador.registrarFallo(origen, solicitud.nombreUsuario());
            throw error;
        }
        limitador.registrarExito(origen, solicitud.nombreUsuario());
        return respuesta(sesion);
    }

    private static RespuestaInicioSesion respuesta(ServicioAutenticacion.Sesion sesion) {
        return new RespuestaInicioSesion(sesion.tokenAcceso(), sesion.expiraEn(), sesion.usuarioId(),
                sesion.personaNaturalId(), sesion.nombreUsuario(), sesion.cambioContrasenaRequerido());
    }

    @GetMapping("/actual")
    public RespuestaIdentidad actual(@AuthenticationPrincipal UsuarioAutenticado usuario, Authentication autenticacion) {
        boolean cambio = autenticacion instanceof AutenticacionUsuario a && a.cambioContrasenaRequerido();
        return new RespuestaIdentidad(usuario.usuarioId(), usuario.personaNaturalId(), usuario.nombreUsuario(), cambio);
    }

    /** V26: cambio de contraseña del titular (obligatorio en el primer acceso). Devuelve una sesión nueva; los tokens previos quedan revocados. */
    @PostMapping("/contrasena")
    public org.springframework.http.ResponseEntity<RespuestaInicioSesion> cambiarContrasena(@AuthenticationPrincipal UsuarioAutenticado usuario,
            @RequestBody SolicitudCambioContrasena solicitud) {
        var sesion = autenticacion.cambiarContrasena(usuario.usuarioId(), solicitud.contrasenaActual(), solicitud.contrasenaNueva(), solicitud.confirmacion());
        return org.springframework.http.ResponseEntity.ok().cacheControl(org.springframework.http.CacheControl.noStore()).body(respuesta(sesion));
    }

    /** Cierre de sesión: revoca este token (V30). Una sesión de primer acceso revoca además sus tokens temporales (V26). */
    @PostMapping("/cierre")
    public org.springframework.http.ResponseEntity<Void> cerrar(@AuthenticationPrincipal UsuarioAutenticado usuario, Authentication sesion) {
        UUID jti = null; Instant expiraEn = null;
        if (sesion instanceof AutenticacionUsuario a) {
            jti = bo.gob.warnes.gamw.residuos.shared.security.ConvertidorJwtUsuario.jti(a.getToken());
            expiraEn = a.getToken().getExpiresAt();
        }
        autenticacion.cerrar(usuario.usuarioId(), jti, expiraEn);
        return org.springframework.http.ResponseEntity.noContent().build();
    }

    public record SolicitudCambioContrasena(String contrasenaActual, String contrasenaNueva, String confirmacion) {
        @JsonAnySetter
        public void rechazarCampo(String campo, Object valor) {
            throw new IllegalArgumentException("El cambio de contraseña solo admite la actual, la nueva y su confirmación.");
        }
        @Override public String toString() { return "SolicitudCambioContrasena[contraseñas ocultas]"; }
    }

    /** Solo credenciales: ninguna identidad de negocio enviada por el cliente es aceptada. */
    public record SolicitudInicioSesion(
            @NotBlank(message = "nombreUsuario es obligatorio.") String nombreUsuario,
            @NotBlank(message = "contrasena es obligatoria.") String contrasena) {
        @JsonAnySetter
        public void rechazarCampo(String campo, Object valor) {
            throw new IllegalArgumentException("El inicio de sesión solo admite credenciales.");
        }
        @Override public String toString() { return "SolicitudInicioSesion[credenciales ocultas]"; }
    }

    public record RespuestaInicioSesion(String tokenAcceso, Instant expiraEn, UUID usuarioId,
            UUID personaNaturalId, String nombreUsuario, boolean cambioContrasenaRequerido) {
        public RespuestaInicioSesion(String tokenAcceso, Instant expiraEn, UUID usuarioId, UUID personaNaturalId, String nombreUsuario) {
            this(tokenAcceso, expiraEn, usuarioId, personaNaturalId, nombreUsuario, false);
        }
        @Override public String toString() { return "RespuestaInicioSesion[token oculto]"; }
    }

    public record RespuestaIdentidad(UUID usuarioId, UUID personaNaturalId, String nombreUsuario, boolean cambioContrasenaRequerido) { }
}
