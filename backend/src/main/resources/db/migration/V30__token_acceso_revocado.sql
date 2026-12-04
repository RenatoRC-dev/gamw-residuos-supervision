-- HAL-01 (capítulo 9, PV-03): el cierre de sesión revoca el token de acceso que lo solicita (claim jti), sin afectar otras
-- sesiones del mismo usuario (p. ej. el dispositivo móvil con cola offline). Las filas se conservan como traza de cierres
-- (sin borrado operativo); expira_en permite una depuración futura por política institucional, no por la aplicación.
CREATE TABLE token_acceso_revocado (
    jti          uuid        PRIMARY KEY,
    usuario_id   uuid        NOT NULL REFERENCES usuario(id),
    revocado_en  timestamptz NOT NULL DEFAULT clock_timestamp(),
    expira_en    timestamptz NOT NULL
);

CREATE INDEX token_acceso_revocado_expira_idx ON token_acceso_revocado (expira_en);
