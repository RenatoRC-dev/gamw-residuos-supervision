package bo.gob.warnes.gamw.residuos.modules.administracion.identidad.persistencia;

import bo.gob.warnes.gamw.residuos.modules.administracion.identidad.dominio.RepositorioUsuarios;
import bo.gob.warnes.gamw.residuos.modules.administracion.identidad.dominio.Usuario;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.util.Optional;
import java.util.UUID;
import org.springframework.context.annotation.Profile;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

// Requiere DataSource: no se instancia en el perfil técnico smoke, que arranca sin base de datos.
@Repository
@Profile("!desarrollo-local & !smoke")
public class RepositorioUsuariosPostgres implements RepositorioUsuarios {
    private final JdbcTemplate jdbc;

    public RepositorioUsuariosPostgres(JdbcTemplate jdbc) { this.jdbc = jdbc; }

    /** Nombre de usuario exacto (cuentas heredadas) o correo normalizado (cuentas V26). */
    public Optional<Usuario> porNombreUsuario(String nombreUsuario) {
        var exacto = jdbc.query("SELECT * FROM usuario WHERE nombre_usuario=?", this::leer, nombreUsuario).stream().findFirst();
        if (exacto.isPresent() || !nombreUsuario.contains("@")) return exacto;
        return jdbc.query("SELECT * FROM usuario WHERE correo=?", this::leer, nombreUsuario.strip().toLowerCase(java.util.Locale.ROOT)).stream().findFirst();
    }

    public Optional<Usuario> porId(UUID id) {
        return jdbc.query("SELECT * FROM usuario WHERE id=?", this::leer, id).stream().findFirst();
    }

    @Override
    public EstadoCredencial estadoCredencial(UUID id) {
        return jdbc.query("SELECT cambio_contrasena_requerido,version_credencial FROM usuario WHERE id=?",
                (r, i) -> new EstadoCredencial(r.getBoolean(1), r.getInt(2)), id).stream().findFirst().orElse(EstadoCredencial.HEREDADA);
    }

    @Override
    public boolean tokenRevocado(UUID jti) {
        return Boolean.TRUE.equals(jdbc.queryForObject("SELECT EXISTS(SELECT 1 FROM token_acceso_revocado WHERE jti=?)", Boolean.class, jti));
    }

    private Usuario leer(ResultSet r, int i) throws SQLException {
        return new Usuario(r.getObject("id", UUID.class), r.getObject("persona_natural_id", UUID.class),
                r.getString("nombre_usuario"), r.getString("contrasena_hash"), r.getBoolean("activo"),
                r.getTimestamp("creado_en").toInstant(), r.getTimestamp("actualizado_en").toInstant());
    }
}
