package bo.gob.warnes.gamw.residuos.modules.administracion.identidad.dominio;

import java.util.Optional;
import java.util.UUID;

/** Contrato mínimo de acceso a Usuario: identidad de acceso, no administración de cuentas. */
public interface RepositorioUsuarios {
    Optional<Usuario> porNombreUsuario(String nombreUsuario);

    Optional<Usuario> porId(UUID id);

    /** Estado de la credencial (V26). Por defecto, cuenta heredada sin cambio exigido y versión 0. */
    default EstadoCredencial estadoCredencial(UUID id) { return EstadoCredencial.HEREDADA; }

    /** V30: token de acceso revocado por cierre de sesión (claim jti). Por defecto, ninguno. */
    default boolean tokenRevocado(UUID jti) { return false; }

    record EstadoCredencial(boolean cambioRequerido, int version) {
        public static final EstadoCredencial HEREDADA = new EstadoCredencial(false, 0);
    }
}
