package bo.gob.warnes.gamw.residuos.modules.administracion.identidad.gestion.aplicacion;

import bo.gob.warnes.gamw.residuos.modules.administracion.identidad.autorizacion.AutorizacionMunicipal;
import bo.gob.warnes.gamw.residuos.modules.administracion.identidad.rbac.GestionarRbacQa;
import bo.gob.warnes.gamw.residuos.shared.security.UsuarioAutenticado;
import com.fasterxml.jackson.annotation.JsonAnySetter;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.util.*;
import java.util.regex.Pattern;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import tools.jackson.databind.ObjectMapper;

/**
 * V26 — Aprovisionamiento de cuentas (autorizado por el PO).
 * <ul>
 * <li>El correo normalizado es el usuario de acceso; una persona activa tiene como máximo una cuenta.</li>
 * <li>La contraseña temporal se genera en el servidor con SecureRandom, se guarda solo su hash BCrypt y se devuelve
 *     una única vez en la respuesta de creación o reemisión; nunca se registra ni se vuelve a leer.</li>
 * <li>Municipal: USUARIOS_GESTIONAR; el perfil se asigna con el servicio RBAC existente (facultades, vínculo y protección).</li>
 * <li>Empresa: CUENTAS_EMPRESA_APROVISIONAR vigente en el período; solo personal vinculado a la empresa del período y solo
 *     perfiles operativos (alcance ASIGNACION sin permisos, p. ej. Conductor). Nunca perfiles municipales ni de supervisión.</li>
 * <li>Alta, perfil y auditoría ocurren en una transacción; la solicitud es idempotente.</li>
 * </ul>
 */
@Service
public class AprovisionarCuentas {
    private static final Pattern CORREO = Pattern.compile("^[a-z0-9._%+-]+@[a-z0-9-]+(\\.[a-z0-9-]+)*\\.[a-z]{2,}$");
    private static final String MAYUSCULAS = "ABCDEFGHJKLMNPQRSTUVWXYZ", MINUSCULAS = "abcdefghijkmnopqrstuvwxyz", DIGITOS = "23456789", SIMBOLOS = "!@#$%*-_+?";
    private final JdbcTemplate db;
    private final PasswordEncoder encoder;
    private final ObjectMapper json;
    private final AutorizacionMunicipal municipal;
    private final GestionarRbacQa rbac;
    private final SecureRandom azar = new SecureRandom();

    public AprovisionarCuentas(JdbcTemplate db, PasswordEncoder encoder, ObjectMapper json, AutorizacionMunicipal municipal, GestionarRbacQa rbac) {
        this.db = db; this.encoder = encoder; this.json = json; this.municipal = municipal; this.rbac = rbac;
    }

    public record NuevaCuentaMunicipal(UUID solicitudId, UUID personaId, String correo, UUID rolId, UUID periodoServicioId, String motivo) {
        @JsonAnySetter public void desconocido(String k, Object v) { throw new IllegalArgumentException("Campo de cuenta no admitido."); }
    }
    public record NuevaCuentaEmpresa(UUID solicitudId, UUID personaId, String correo, UUID rolId, String motivo) {
        @JsonAnySetter public void desconocido(String k, Object v) { throw new IllegalArgumentException("Campo de cuenta no admitido."); }
    }
    public record Reemision(String motivo) {
        @JsonAnySetter public void desconocido(String k, Object v) { throw new IllegalArgumentException("Solo se admite el motivo."); }
    }
    /** contrasenaTemporal solo se informa en la respuesta que la generó; un reintento devuelve null. */
    public record CuentaCreada(UUID id, UUID personaId, String nombreUsuario, String correo, String estado, String contrasenaTemporal, boolean reintento) {
        @Override public String toString() { return "CuentaCreada[id=" + id + ", contrasenaTemporal=[REDACTADA]]"; }
    }
    public record CredencialTemporal(UUID usuarioId, String contrasenaTemporal) {
        @Override public String toString() { return "CredencialTemporal[contrasenaTemporal=[REDACTADA]]"; }
    }

    private static ResponseStatusException error(HttpStatus s, String m) { return new ResponseStatusException(s, m); }
    private static String motivo(String s) { if (s == null || s.isBlank() || s.length() > 4000) throw error(HttpStatus.BAD_REQUEST, "Indique el motivo (hasta 4000 caracteres).");return s.strip(); }
    public static String normalizarCorreo(String c) {
        String n = c == null ? "" : c.strip().toLowerCase(Locale.ROOT);
        if (n.length() > 254 || !CORREO.matcher(n).matches()) throw error(HttpStatus.BAD_REQUEST, "Indique un correo electrónico válido.");
        return n;
    }

    /** 16 caracteres sin ambigüedades, con mayúscula, minúscula, dígito y símbolo garantizados. */
    String generarTemporal() {
        String todos = MAYUSCULAS + MINUSCULAS + DIGITOS + SIMBOLOS;
        var c = new ArrayList<Character>();
        for (String grupo : List.of(MAYUSCULAS, MINUSCULAS, DIGITOS, SIMBOLOS)) c.add(grupo.charAt(azar.nextInt(grupo.length())));
        while (c.size() < 16) c.add(todos.charAt(azar.nextInt(todos.length())));
        Collections.shuffle(c, azar);
        var sb = new StringBuilder(); c.forEach(sb::append); return sb.toString();
    }

    private String huella(Object e) {
        try { return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(json.writeValueAsString(e).getBytes(StandardCharsets.UTF_8))); }
        catch (java.security.NoSuchAlgorithmException x) { throw new IllegalStateException(x); }
    }
    private Optional<CuentaCreada> reintento(UsuarioAutenticado actor, UUID solicitud, Object entrada) {
        if (solicitud == null) throw error(HttpStatus.BAD_REQUEST, "Identificador de solicitud requerido.");
        db.queryForList("SELECT pg_advisory_xact_lock(260026, hashtext(?::text))", solicitud);
        var filas = db.queryForList("SELECT actor_id,huella,usuario_id FROM solicitud_aprovisionamiento_cuenta WHERE solicitud_id=?", solicitud);
        if (filas.isEmpty()) return Optional.empty();
        var f = filas.getFirst();
        if (!actor.usuarioId().equals(f.get("actor_id")) || !huella(entrada).equals(f.get("huella"))) throw error(HttpStatus.CONFLICT, "La solicitud ya fue utilizada con otros datos.");
        var c = db.queryForMap("SELECT id,persona_natural_id,nombre_usuario,correo,activo,cambio_contrasena_requerido FROM usuario WHERE id=?", f.get("usuario_id"));
        return Optional.of(new CuentaCreada((UUID) c.get("id"), (UUID) c.get("persona_natural_id"), (String) c.get("nombre_usuario"), (String) c.get("correo"),
            estado((Boolean) c.get("activo"), (Boolean) c.get("cambio_contrasena_requerido")), null, true));
    }
    static String estado(boolean activo, boolean cambio) { return !activo ? "SUSPENDIDA" : cambio ? "PRIMER_ACCESO_PENDIENTE" : "ACTIVA"; }

    /** Persona activa, sin cuenta previa y bloqueada para serializar altas concurrentes. */
    private void exigirPersonaSinCuenta(UUID persona) {
        if (persona == null) throw error(HttpStatus.BAD_REQUEST, "Seleccione la persona.");
        if (db.queryForList("SELECT id FROM persona_natural WHERE id=? AND activo FOR UPDATE", persona).isEmpty()) throw error(HttpStatus.BAD_REQUEST, "La persona no existe o está inactiva.");
        if (Boolean.TRUE.equals(db.queryForObject("SELECT EXISTS(SELECT 1 FROM usuario WHERE persona_natural_id=?)", Boolean.class, persona)))
            throw error(HttpStatus.CONFLICT, "La persona ya tiene una cuenta de usuario.");
    }
    private void exigirCorreoLibre(String correo) {
        if (Boolean.TRUE.equals(db.queryForObject("SELECT EXISTS(SELECT 1 FROM usuario WHERE correo=? OR lower(nombre_usuario)=?)", Boolean.class, correo, correo)))
            throw error(HttpStatus.CONFLICT, "El correo electrónico ya está registrado como usuario.");
    }
    private CuentaCreada insertar(UsuarioAutenticado actor, UUID persona, String correo, String temporal) {
        UUID id = UUID.randomUUID();
        try {
            db.update("""
                INSERT INTO usuario(id,persona_natural_id,nombre_usuario,contrasena_hash,activo,creado_en,actualizado_en,correo,cambio_contrasena_requerido,credencial_temporal_emitida_en,version_credencial)
                VALUES (?,?,?,?,true,clock_timestamp(),clock_timestamp(),?,true,clock_timestamp(),1)
                """, id, persona, correo, encoder.encode(temporal), correo);
        } catch (DuplicateKeyException e) { throw error(HttpStatus.CONFLICT, "El correo electrónico ya está registrado como usuario."); }
        return new CuentaCreada(id, persona, correo, correo, "PRIMER_ACCESO_PENDIENTE", temporal, false);
    }
    private void auditar(UsuarioAutenticado actor, UUID objetivo, String tipo, String motivo, Map<String, Object> posterior) {
        db.update("INSERT INTO actuacion_administrativa(id,actor_usuario_id,usuario_objetivo_id,tipo,motivo,anterior,posterior) VALUES (?,?,?,?,?,'{}'::jsonb,?::jsonb)",
            UUID.randomUUID(), actor.usuarioId(), objetivo, tipo, motivo, json.writeValueAsString(posterior));
    }
    private void registrarSolicitud(UsuarioAutenticado actor, UUID solicitud, Object entrada, UUID usuario, UUID concesion) {
        db.update("INSERT INTO solicitud_aprovisionamiento_cuenta(solicitud_id,actor_id,huella,usuario_id,concesion_periodo_id) VALUES (?,?,?,?,?)",
            solicitud, actor.usuarioId(), huella(entrada), usuario, concesion);
    }

    // ===================== Municipal =====================
    @Transactional
    public CuentaCreada crearMunicipal(UsuarioAutenticado actor, NuevaCuentaMunicipal e) {
        if (actor == null || !municipal.tiene(actor, "USUARIOS_CONSULTAR") || !municipal.tiene(actor, "USUARIOS_GESTIONAR"))
            throw new AccessDeniedException("Se requiere la facultad municipal de gestión de usuarios.");
        if (e == null) throw error(HttpStatus.BAD_REQUEST, "Datos de la cuenta requeridos.");
        var previa = reintento(actor, e.solicitudId(), e); if (previa.isPresent()) return previa.get();
        String correo = normalizarCorreo(e.correo()), fundamento = motivo(e.motivo());
        if (e.rolId() == null && e.periodoServicioId() != null) throw error(HttpStatus.BAD_REQUEST, "El período solo se indica junto con un perfil de empresa.");
        exigirPersonaSinCuenta(e.personaId());
        if (e.personaId().equals(actor.personaNaturalId())) throw new AccessDeniedException("No puede crear una cuenta para sí mismo.");
        exigirCorreoLibre(correo);
        String temporal = generarTemporal();
        var cuenta = insertar(actor, e.personaId(), correo, temporal);
        if (e.rolId() != null) {
            // El servicio RBAC valida: perfil no protegido, ámbito coherente (empresa ⇒ período), vínculo operativo y facultades del actor.
            rbac.aplicar(actor, cuenta.id(), new GestionarRbacQa.Lote(UUID.nameUUIDFromBytes(("PERFIL:" + e.solicitudId()).getBytes(StandardCharsets.UTF_8)), 0, fundamento,
                List.of(), List.of(new GestionarRbacQa.CambioRol("ASIGNAR", e.rolId(), e.periodoServicioId(), false))));
        }
        var posterior = new LinkedHashMap<String, Object>(); posterior.put("correo", correo); posterior.put("perfil", e.rolId()); posterior.put("periodo", e.periodoServicioId()); posterior.put("credencial", "TEMPORAL_EMITIDA");
        auditar(actor, cuenta.id(), "CUENTA_CREAR", fundamento, posterior);
        registrarSolicitud(actor, e.solicitudId(), e, cuenta.id(), null);
        return cuenta;
    }

    @Transactional
    public CredencialTemporal reemitirMunicipal(UsuarioAutenticado actor, UUID usuario, Reemision e) {
        if (actor == null || !municipal.tiene(actor, "USUARIOS_CONSULTAR") || !municipal.tiene(actor, "USUARIOS_GESTIONAR"))
            throw new AccessDeniedException("Se requiere la facultad municipal de gestión de usuarios.");
        if (usuario == null || usuario.equals(actor.usuarioId())) throw new AccessDeniedException("No puede reemitir su propia credencial.");
        return reemitir(actor, usuario, motivo(e == null ? null : e.motivo()));
    }

    private CredencialTemporal reemitir(UsuarioAutenticado actor, UUID usuario, String fundamento) {
        var filas = db.queryForList("SELECT activo,cambio_contrasena_requerido FROM usuario WHERE id=? FOR UPDATE", usuario);
        if (filas.isEmpty()) throw error(HttpStatus.NOT_FOUND, "Cuenta no encontrada.");
        if (!Boolean.TRUE.equals(filas.getFirst().get("activo"))) throw error(HttpStatus.CONFLICT, "La cuenta está suspendida.");
        if (!Boolean.TRUE.equals(filas.getFirst().get("cambio_contrasena_requerido")))
            throw error(HttpStatus.CONFLICT, "La credencial temporal ya fue reemplazada por el titular; no se reemite.");
        String temporal = generarTemporal();
        db.update("UPDATE usuario SET contrasena_hash=?,credencial_temporal_emitida_en=clock_timestamp(),version_credencial=version_credencial+1,actualizado_en=clock_timestamp() WHERE id=?",
            encoder.encode(temporal), usuario);
        auditar(actor, usuario, "CREDENCIAL_REEMITIR", fundamento, Map.of("credencial", "TEMPORAL_REEMITIDA", "anteriorRevocada", true));
        return new CredencialTemporal(usuario, temporal);
    }

    // ===================== Empresa (supervisor) =====================
    private Map<String, Object> exigirEmpresa(UsuarioAutenticado actor, UUID periodo) {
        if (actor == null || periodo == null) throw new AccessDeniedException("Identidad y período requeridos.");
        return db.queryForList("""
            SELECT c.id AS concesion,p.empresa_operadora_id AS empresa,p.fecha_inicio,p.fecha_fin
            FROM concesion_periodo_efectiva c JOIN usuario u ON u.id=c.usuario_id JOIN periodo_servicio p ON p.id=c.periodo_servicio_id
             JOIN empresa_operadora e ON e.id=p.empresa_operadora_id
            WHERE c.usuario_id=? AND u.activo AND c.revocado_en IS NULL AND c.permiso='CUENTAS_EMPRESA_APROVISIONAR' AND p.id=? AND p.activo AND e.activo
             AND p.fecha_fin>=(now() AT TIME ZONE 'America/La_Paz')::date ORDER BY c.otorgado_en,c.id LIMIT 1 FOR SHARE OF u,p,e
            """, actor.usuarioId(), periodo).stream().findFirst()
            .orElseThrow(() -> new AccessDeniedException("Sin autorización para crear cuentas en este período."));
    }
    /** Personal de la empresa: vínculo vigente con la empresa del período, que se cruce con él. */
    private void exigirPersonalPropio(UUID persona, UUID periodo) {
        if (!Boolean.TRUE.equals(db.queryForObject("""
            SELECT EXISTS(SELECT 1 FROM vinculo_persona_empresa v JOIN periodo_servicio p ON p.empresa_operadora_id=v.empresa_operadora_id
             WHERE v.persona_id=? AND p.id=? AND v.activo AND v.fecha_inicio<=p.fecha_fin AND (v.fecha_fin IS NULL OR v.fecha_fin>=p.fecha_inicio))
            """, Boolean.class, persona, periodo))) throw new AccessDeniedException("La persona no pertenece al personal de la empresa en este período.");
    }
    /** Solo perfiles operativos: alcance ASIGNACION, sin permisos administrativos y no protegidos. */
    private void exigirPerfilOperativo(UUID rol) {
        if (rol == null) throw error(HttpStatus.BAD_REQUEST, "Seleccione el perfil de acceso.");
        var r = db.queryForList("""
            SELECT r.alcance,r.protegido,cardinality(v.permisos) AS permisos FROM rol_qa r JOIN version_rol_qa v ON v.rol_id=r.id AND v.numero=r.version_actual WHERE r.id=?
            """, rol);
        if (r.isEmpty()) throw error(HttpStatus.NOT_FOUND, "Perfil no encontrado.");
        var f = r.getFirst();
        if (!"ASIGNACION".equals(f.get("alcance")) || Boolean.TRUE.equals(f.get("protegido")) || ((Number) f.get("permisos")).intValue() != 0)
            throw new AccessDeniedException("La empresa solo puede asignar perfiles operativos, como Conductor.");
    }

    @Transactional
    public CuentaCreada crearEmpresa(UsuarioAutenticado actor, UUID periodo, NuevaCuentaEmpresa e) {
        var concesion = exigirEmpresa(actor, periodo);
        if (e == null) throw error(HttpStatus.BAD_REQUEST, "Datos de la cuenta requeridos.");
        var entrada = List.of(periodo, e);
        var previa = reintento(actor, e.solicitudId(), entrada); if (previa.isPresent()) return previa.get();
        String correo = normalizarCorreo(e.correo()), fundamento = motivo(e.motivo());
        exigirPerfilOperativo(e.rolId());
        exigirPersonaSinCuenta(e.personaId());
        if (e.personaId().equals(actor.personaNaturalId())) throw new AccessDeniedException("No puede crear una cuenta para sí mismo.");
        exigirPersonalPropio(e.personaId(), periodo);
        exigirCorreoLibre(correo);
        String temporal = generarTemporal();
        var cuenta = insertar(actor, e.personaId(), correo, temporal);
        db.update("INSERT INTO asignacion_rol_qa(id,usuario_id,rol_id,periodo_id,incluye_historico,actor_id,motivo) VALUES (?,?,?,?,false,?,?)",
            UUID.randomUUID(), cuenta.id(), e.rolId(), periodo, actor.usuarioId(), fundamento);
        db.update("INSERT INTO revision_acceso_qa VALUES (?,1) ON CONFLICT(usuario_id) DO UPDATE SET revision=revision_acceso_qa.revision+1", cuenta.id());
        UUID concesionId = (UUID) concesion.get("concesion");
        auditar(actor, cuenta.id(), "CUENTA_CREAR", fundamento, Map.of("correo", correo, "perfil", e.rolId(), "periodo", periodo, "concesion", concesionId, "credencial", "TEMPORAL_EMITIDA"));
        registrarSolicitud(actor, e.solicitudId(), entrada, cuenta.id(), concesionId);
        return cuenta;
    }

    @Transactional
    public CredencialTemporal reemitirEmpresa(UsuarioAutenticado actor, UUID periodo, UUID usuario, Reemision e) {
        exigirEmpresa(actor, periodo);
        if (usuario == null || usuario.equals(actor.usuarioId())) throw new AccessDeniedException("No puede reemitir su propia credencial.");
        var persona = db.queryForList("SELECT persona_natural_id FROM usuario WHERE id=?", UUID.class, usuario);
        if (persona.isEmpty()) throw error(HttpStatus.NOT_FOUND, "Cuenta no encontrada.");
        exigirPersonalPropio(persona.getFirst(), periodo);
        // Solo cuentas exclusivamente operativas de este período: nunca cuentas municipales, de supervisión ni de otra empresa.
        if (!Boolean.TRUE.equals(db.queryForObject("""
            SELECT EXISTS(SELECT 1 FROM asignacion_rol_qa a JOIN rol_qa r ON r.id=a.rol_id WHERE a.usuario_id=? AND a.revocado_en IS NULL
              AND r.alcance='ASIGNACION' AND a.periodo_id=?)
             AND NOT EXISTS(SELECT 1 FROM asignacion_rol_qa a JOIN rol_qa r ON r.id=a.rol_id WHERE a.usuario_id=? AND a.revocado_en IS NULL
              AND (r.alcance<>'ASIGNACION' OR a.periodo_id IS DISTINCT FROM ?))
             AND NOT EXISTS(SELECT 1 FROM concesion_permiso c WHERE c.usuario_id=? AND c.revocado_en IS NULL)
             AND NOT EXISTS(SELECT 1 FROM concesion_periodo_operador c WHERE c.usuario_id=? AND c.revocado_en IS NULL)
            """, Boolean.class, usuario, periodo, usuario, periodo, usuario, usuario))) throw new AccessDeniedException("La cuenta no es una cuenta operativa de su empresa en este período.");
        return reemitir(actor, usuario, motivo(e == null ? null : e.motivo()));
    }
}
