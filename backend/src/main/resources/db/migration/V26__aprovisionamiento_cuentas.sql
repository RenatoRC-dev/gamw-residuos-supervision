-- Aprovisionamiento real de cuentas (autorizado por el PO): correo normalizado como usuario de acceso,
-- credencial temporal (solo hash BCrypt), primer acceso con cambio obligatorio y revocación de tokens por versión.
-- Aditiva: V1–V25 intactas; cuentas existentes conservan su nombre de usuario (correo NULL, sin cambio exigido).
ALTER TABLE usuario ADD COLUMN correo text;
ALTER TABLE usuario ADD CONSTRAINT usuario_correo_normalizado CHECK (correo IS NULL OR (
 correo = lower(btrim(correo)) AND length(correo) <= 254 AND correo ~ '^[a-z0-9._%+-]+@[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}$'));
CREATE UNIQUE INDEX usuario_correo_unico ON usuario(correo) WHERE correo IS NOT NULL;
ALTER TABLE usuario ADD COLUMN cambio_contrasena_requerido boolean NOT NULL DEFAULT false;
ALTER TABLE usuario ADD COLUMN credencial_temporal_emitida_en timestamptz;
-- Cada cambio o reemisión de credencial incrementa la versión: los tokens con otra versión dejan de ser válidos.
ALTER TABLE usuario ADD COLUMN version_credencial integer NOT NULL DEFAULT 0 CONSTRAINT usuario_version_credencial_no_negativa CHECK (version_credencial >= 0);
ALTER TABLE usuario ADD CONSTRAINT usuario_credencial_temporal_coherente CHECK (NOT cambio_contrasena_requerido OR credencial_temporal_emitida_en IS NOT NULL);

ALTER TABLE actuacion_administrativa DROP CONSTRAINT actuacion_administrativa_tipo_check;
ALTER TABLE actuacion_administrativa ADD CONSTRAINT actuacion_administrativa_tipo_check CHECK (tipo IN (
 'CUENTA_CREAR','CUENTA_ACTUALIZAR','CUENTA_DESACTIVAR','PERMISO_OTORGAR','PERMISO_REVOCAR','CREDENCIAL_REEMITIR','CONTRASENA_CAMBIAR'));

-- Idempotencia del alta: un reintento con la misma solicitud no crea otra cuenta ni vuelve a revelar la credencial.
CREATE TABLE solicitud_aprovisionamiento_cuenta (
 solicitud_id uuid PRIMARY KEY, actor_id uuid NOT NULL REFERENCES usuario(id), huella text NOT NULL,
 usuario_id uuid NOT NULL REFERENCES usuario(id), concesion_periodo_id uuid REFERENCES concesion_periodo_operador(id),
 registrada_en timestamptz NOT NULL DEFAULT clock_timestamp()
);
CREATE TRIGGER solicitud_aprovisionamiento_cuenta_inmutable BEFORE UPDATE OR DELETE ON solicitud_aprovisionamiento_cuenta
 FOR EACH ROW EXECUTE FUNCTION proteger_antecedente_fiscal();
CREATE TRIGGER solicitud_aprovisionamiento_cuenta_sin_vaciado BEFORE TRUNCATE ON solicitud_aprovisionamiento_cuenta
 FOR EACH STATEMENT EXECUTE FUNCTION proteger_vaciado_evidencia();

-- Capacidad por período, acotada: crear cuentas solo para personal vinculado a la empresa y solo con perfil operativo.
ALTER TABLE concesion_periodo_operador DROP CONSTRAINT concesion_periodo_operador_permiso_check;
ALTER TABLE concesion_periodo_operador ADD CONSTRAINT concesion_periodo_operador_permiso_check CHECK(permiso IN (
 'CORRECTIVA_CONSULTAR','CORRECTIVA_RESPONDER','JORNADA_REPROGRAMAR','PLANIFICACION_CONSULTAR','JORNADA_PROGRAMAR','JORNADA_ASIGNAR',
 'PERSONAL_EMPRESA_GESTIONAR','CUENTAS_EMPRESA_APROVISIONAR'));
ALTER TABLE facultad_delegacion DROP CONSTRAINT facultad_delegacion_catalogo_check;
ALTER TABLE facultad_delegacion ADD CONSTRAINT facultad_delegacion_catalogo_check CHECK(
 (periodo_servicio_id IS NULL AND NOT permite_historico AND permiso IN (
 'TRAYECTORIA_JORNADA_CONSULTAR','MONITOREO_JORNADA_CONSULTAR','REFERENCIA_ESPACIAL_CONSULTAR','REFERENCIA_ESPACIAL_GESTIONAR',
 'GPS_INTEGRIDAD_REVISAR','GPS_COINCIDENCIAS_REVISAR','GPS_DESVIOS_REVISAR','INSPECCION_REGISTRAR','FISCALIZACION_CONSULTAR',
 'FISCALIZACION_EMITIR','CORRECTIVA_CONSULTAR','CORRECTIVA_SOLICITAR','CORRECTIVA_VERIFICAR','RECLAMO_CONSULTAR','RECLAMO_REGISTRAR',
 'RECLAMO_REVISAR','PUNTO_CRITICO_CONSULTAR','PUNTO_CRITICO_REGISTRAR','PUNTO_CRITICO_VALIDAR','EMPRESAS_CONSULTAR','EMPRESAS_GESTIONAR',
 'PERIODOS_CONSULTAR','PERIODOS_GESTIONAR','PERSONAS_CONSULTAR','PERSONAS_GESTIONAR','VEHICULOS_CONSULTAR','VEHICULOS_GESTIONAR',
 'RUTAS_CONSULTAR','RUTAS_GESTIONAR','JORNADAS_CONSULTAR','JORNADAS_PROGRAMAR','JORNADAS_ASIGNAR'))
 OR (periodo_servicio_id IS NOT NULL AND permiso IN ('CORRECTIVA_CONSULTAR','CORRECTIVA_RESPONDER','JORNADA_REPROGRAMAR',
 'PLANIFICACION_CONSULTAR','JORNADA_PROGRAMAR','JORNADA_ASIGNAR','PERSONAL_EMPRESA_GESTIONAR','CUENTAS_EMPRESA_APROVISIONAR')));

-- Plantilla existente del supervisor de empresa (solo existe en QA aislado): nueva versión inmutable que agrega la capacidad,
-- con facultad de delegación del mismo autor de la plantilla en los períodos donde está asignada y materialización
-- equivalente a la del servicio RBAC. Sin efecto donde la plantilla no existe.
DO $$
DECLARE r record; a record; cid uuid;
BEGIN
 FOR r IN SELECT ro.id, ro.version_actual, v.nombre, v.permisos, v.actor_id FROM rol_qa ro
   JOIN version_rol_qa v ON v.rol_id = ro.id AND v.numero = ro.version_actual
   WHERE ro.nombre = 'A4 · Supervisor de empresa · QA' AND ro.alcance = 'PERIODO' AND NOT ('CUENTAS_EMPRESA_APROVISIONAR' = ANY (v.permisos)) LOOP
  INSERT INTO version_rol_qa(rol_id, numero, nombre, permisos, actor_id, motivo)
   VALUES (r.id, r.version_actual + 1, r.nombre, r.permisos || ARRAY['CUENTAS_EMPRESA_APROVISIONAR'], r.actor_id,
           'V26: capacidad acotada de aprovisionamiento de cuentas de conductor autorizada por el PO');
  UPDATE rol_qa SET version_actual = r.version_actual + 1 WHERE id = r.id;
  INSERT INTO facultad_delegacion(id, administrador_id, permiso, periodo_servicio_id, permite_historico, motivo, operador_local)
   SELECT gen_random_uuid(), r.actor_id, 'CUENTAS_EMPRESA_APROVISIONAR', x.periodo_id, true, 'V26: facultad sobre la nueva capacidad de la plantilla', 'MIGRACION_V26'
   FROM (SELECT DISTINCT periodo_id FROM asignacion_rol_qa WHERE rol_id = r.id AND revocado_en IS NULL AND periodo_id IS NOT NULL) x
   WHERE NOT EXISTS (SELECT 1 FROM facultad_delegacion f WHERE f.administrador_id = r.actor_id AND f.permiso = 'CUENTAS_EMPRESA_APROVISIONAR'
     AND f.periodo_servicio_id = x.periodo_id AND f.revocado_en IS NULL);
  FOR a IN SELECT DISTINCT usuario_id, periodo_id FROM asignacion_rol_qa WHERE rol_id = r.id AND revocado_en IS NULL AND periodo_id IS NOT NULL LOOP
   IF NOT EXISTS (SELECT 1 FROM concesion_periodo_operador c WHERE c.usuario_id = a.usuario_id AND c.periodo_servicio_id = a.periodo_id
       AND c.permiso = 'CUENTAS_EMPRESA_APROVISIONAR' AND c.revocado_en IS NULL) THEN
    cid := gen_random_uuid();
    INSERT INTO concesion_periodo_operador(id, usuario_id, periodo_servicio_id, permiso, incluye_historico, operador_local, motivo)
     VALUES (cid, a.usuario_id, a.periodo_id, 'CUENTAS_EMPRESA_APROVISIONAR', true, 'MIGRACION_V26', 'V26: materialización de la plantilla del supervisor');
    INSERT INTO soporte_rol_qa(concesion_id, por_periodo, municipal_id, periodo_id) VALUES (cid, true, NULL, cid);
   END IF;
   INSERT INTO revision_acceso_qa VALUES (a.usuario_id, 1) ON CONFLICT (usuario_id) DO UPDATE SET revision = revision_acceso_qa.revision + 1;
  END LOOP;
 END LOOP;
END $$;
