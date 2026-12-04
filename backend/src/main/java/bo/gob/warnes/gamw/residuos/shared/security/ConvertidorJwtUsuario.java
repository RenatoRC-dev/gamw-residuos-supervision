package bo.gob.warnes.gamw.residuos.shared.security;

import bo.gob.warnes.gamw.residuos.modules.administracion.identidad.dominio.RepositorioUsuarios;
import bo.gob.warnes.gamw.residuos.modules.administracion.identidad.dominio.Usuario;
import java.util.UUID;
import org.springframework.core.convert.converter.Converter;
import org.springframework.context.annotation.Profile;
import org.springframework.security.authentication.AbstractAuthenticationToken;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.server.resource.InvalidBearerTokenException;
import org.springframework.stereotype.Component;

/**
 * Traduce un token validado a la identidad GAMW autenticada.
 * El token solo aporta el subject: la identidad y la persona se resuelven desde el Usuario persistido.
 */
@Component
@Profile("!desarrollo-local & !smoke")
public class ConvertidorJwtUsuario implements Converter<Jwt, AbstractAuthenticationToken> {
    private final RepositorioUsuarios usuarios;

    public ConvertidorJwtUsuario(RepositorioUsuarios usuarios) {
        this.usuarios = usuarios;
    }

    @Override
    public AbstractAuthenticationToken convert(Jwt jwt) {
        UUID usuarioId;
        try {
            usuarioId = UUID.fromString(jwt.getSubject());
        } catch (RuntimeException error) {
            throw new InvalidBearerTokenException("El token no identifica un Usuario válido de GAMW.");
        }
        Usuario usuario = usuarios.porId(usuarioId)
                .filter(Usuario::activo)
                .orElseThrow(() -> new InvalidBearerTokenException("El token no identifica un Usuario activo de GAMW."));
        // V26: un token emitido con otra versión de credencial (antes de un cambio o reemisión) queda revocado.
        var estado = usuarios.estadoCredencial(usuario.id());
        if (estado == null) estado = RepositorioUsuarios.EstadoCredencial.HEREDADA;
        if (version(jwt) != estado.version()) throw new InvalidBearerTokenException("La credencial cambió; inicie sesión nuevamente.");
        // V30: el token cuya sesión se cerró queda revocado aunque su firma y vigencia sigan siendo válidas.
        UUID jti = jti(jwt);
        if (jti != null && usuarios.tokenRevocado(jti)) throw new InvalidBearerTokenException("La sesión fue cerrada; inicie sesión nuevamente.");
        return new AutenticacionUsuario(jwt, UsuarioAutenticado.desde(usuario), estado.cambioRequerido());
    }

    /** Tokens anteriores a V30 no tienen jti: no pueden revocarse individualmente y expiran por su vigencia. */
    public static UUID jti(Jwt jwt) {
        String id = jwt.getId();
        if (id == null) return null;
        try { return UUID.fromString(id); } catch (IllegalArgumentException error) { throw new InvalidBearerTokenException("Identificador de token inválido."); }
    }

    private static int version(Jwt jwt) {
        Object v = jwt.getClaims().get(EmisorTokensJwt.CLAIM_VERSION_CREDENCIAL);
        if (v == null) return 0; // Tokens previos a V26: versión 0, compatible con cuentas heredadas.
        if (v instanceof Number n) return n.intValue();
        throw new InvalidBearerTokenException("Versión de credencial inválida.");
    }
}
