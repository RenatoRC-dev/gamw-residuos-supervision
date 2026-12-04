package bo.gob.warnes.gamw.residuos.modules.administracion.identidad.aplicacion;

import bo.gob.warnes.gamw.residuos.modules.administracion.identidad.dominio.RepositorioUsuarios;
import bo.gob.warnes.gamw.residuos.modules.administracion.identidad.dominio.RepositorioUsuarios.EstadoCredencial;
import bo.gob.warnes.gamw.residuos.modules.administracion.identidad.dominio.Usuario;
import bo.gob.warnes.gamw.residuos.shared.security.EmisorTokensJwt;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.UUID;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.context.annotation.Profile;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

/**
 * Autenticación mínima de identidad de acceso. Verifica BCrypt contra el Usuario persistido
 * y solo entonces emite el token. La persona del negocio se deriva del Usuario, no del token.
 * V26: acepta el correo normalizado como usuario, informa el cambio obligatorio de contraseña y
 * emite tokens con la versión vigente de la credencial (un cambio o reemisión revoca los anteriores).
 */
@Service
@Profile("!desarrollo-local & !smoke")
public class ServicioAutenticacion {
    private final RepositorioUsuarios usuarios;
    private final PasswordEncoder codificadorContrasenas;
    private final EmisorTokensJwt emisor;
    private final JdbcTemplate jdbc;

    public ServicioAutenticacion(RepositorioUsuarios usuarios, PasswordEncoder codificadorContrasenas, EmisorTokensJwt emisor) {
        this(usuarios, codificadorContrasenas, emisor, null);
    }

    @Autowired
    public ServicioAutenticacion(RepositorioUsuarios usuarios, PasswordEncoder codificadorContrasenas,
            EmisorTokensJwt emisor, JdbcTemplate jdbc) {
        this.usuarios = usuarios;
        this.codificadorContrasenas = codificadorContrasenas;
        this.emisor = emisor;
        this.jdbc = jdbc;
        // H-05: hash ficticio para igualar el costo de BCrypt cuando la cuenta no existe o está inactiva (sin enumeración por tiempo).
        this.hashFicticio = codificadorContrasenas.encode(UUID.randomUUID().toString());
    }
    private final String hashFicticio;

    public Sesion autenticar(String nombreUsuario, String contrasena) {
        if (nombreUsuario == null || nombreUsuario.isBlank() || contrasena == null || contrasena.isBlank()) {
            throw new CredencialesInvalidas();
        }
        Usuario usuario = usuarios.porNombreUsuario(nombreUsuario).filter(Usuario::activo).orElse(null);
        if (usuario == null) {
            codificadorContrasenas.matches(contrasena, hashFicticio);
            throw new CredencialesInvalidas();
        }
        if (!codificadorContrasenas.matches(contrasena, usuario.contrasenaHash())) {
            throw new CredencialesInvalidas();
        }
        return sesion(usuario, estado(usuario.id()));
    }

    private EstadoCredencial estado(UUID usuario) {
        EstadoCredencial e = usuarios.estadoCredencial(usuario);
        return e == null ? EstadoCredencial.HEREDADA : e;
    }

    private Sesion sesion(Usuario usuario, EstadoCredencial estado) {
        EmisorTokensJwt.TokenEmitido token = estado.version() == 0
                ? emisor.emitir(usuario.id(), usuario.personaNaturalId(), usuario.nombreUsuario())
                : emisor.emitir(usuario.id(), usuario.personaNaturalId(), usuario.nombreUsuario(), estado.version());
        return new Sesion(token.token(), token.expiraEn(), usuario.id(), usuario.personaNaturalId(),
                usuario.nombreUsuario(), estado.cambioRequerido());
    }

    /** Política vigente de contraseña (la misma de la provisión V17): 12 caracteres mínimo y 72 bytes UTF-8 (límite BCrypt). */
    public static void validarPolitica(String contrasena) {
        if (contrasena == null || contrasena.isBlank() || contrasena.length() < 12 || contrasena.getBytes(StandardCharsets.UTF_8).length > 72) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "La contraseña debe tener al menos 12 caracteres y como máximo 72 bytes.");
        }
    }

    /**
     * Reemplaza la contraseña (obligatorio en el primer acceso). Exige la contraseña actual, confirma la nueva,
     * limpia el cambio obligatorio, incrementa la versión de credencial (revoca todos los tokens anteriores)
     * y devuelve una sesión nueva. Se audita sin valores de contraseña.
     */
    @Transactional
    public Sesion cambiarContrasena(UUID usuarioId, String actual, String nueva, String confirmacion) {
        if (jdbc == null) throw new IllegalStateException("Persistencia no disponible.");
        Usuario usuario = usuarios.porId(usuarioId).filter(Usuario::activo).orElseThrow(CredencialesInvalidas::new);
        jdbc.queryForList("SELECT id FROM usuario WHERE id=? FOR UPDATE", usuarioId);
        if (actual == null || !codificadorContrasenas.matches(actual, usuario.contrasenaHash())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "La contraseña actual no es correcta.");
        }
        validarPolitica(nueva);
        if (!nueva.equals(confirmacion)) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "La confirmación no coincide con la nueva contraseña.");
        if (codificadorContrasenas.matches(nueva, usuario.contrasenaHash())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "La nueva contraseña debe ser distinta de la actual.");
        }
        jdbc.update("""
            UPDATE usuario SET contrasena_hash=?, cambio_contrasena_requerido=false, credencial_temporal_emitida_en=NULL,
             version_credencial=version_credencial+1, actualizado_en=clock_timestamp() WHERE id=?
            """, codificadorContrasenas.encode(nueva), usuarioId);
        jdbc.update("INSERT INTO actuacion_administrativa(id,actor_usuario_id,usuario_objetivo_id,tipo,motivo,anterior,posterior) VALUES (?,?,?,'CONTRASENA_CAMBIAR',?,'{}'::jsonb,'{}'::jsonb)",
                UUID.randomUUID(), usuarioId, usuarioId, "Cambio de contraseña por el titular");
        return sesion(usuario, estado(usuarioId));
    }

    /**
     * Cierre de sesión. V30: revoca el token que lo solicita (jti) hasta su expiración, sin afectar otras sesiones del usuario.
     * Una sesión temporal de primer acceso revoca además la credencial en todos los tokens emitidos (V26).
     */
    @Transactional
    public void cerrar(UUID usuarioId, UUID jti, Instant expiraEn) {
        if (jdbc == null) return;
        if (jti != null && expiraEn != null) {
            jdbc.update("INSERT INTO token_acceso_revocado(jti,usuario_id,expira_en) VALUES (?,?,?) ON CONFLICT (jti) DO NOTHING",
                    jti, usuarioId, java.sql.Timestamp.from(expiraEn));
        }
        jdbc.update("UPDATE usuario SET version_credencial=version_credencial+1 WHERE id=? AND cambio_contrasena_requerido", usuarioId);
    }

    /** Resultado del intercambio de credenciales. Nunca incluye el hash de la contraseña. */
    public record Sesion(String tokenAcceso, Instant expiraEn, UUID usuarioId, UUID personaNaturalId,
            String nombreUsuario, boolean cambioContrasenaRequerido) {
        public Sesion(String tokenAcceso, Instant expiraEn, UUID usuarioId, UUID personaNaturalId, String nombreUsuario) {
            this(tokenAcceso, expiraEn, usuarioId, personaNaturalId, nombreUsuario, false);
        }
        @Override
        public String toString() {
            return "Sesion[tokenAcceso=[REDACTADO], expiraEn=" + expiraEn + "]";
        }
    }
}
