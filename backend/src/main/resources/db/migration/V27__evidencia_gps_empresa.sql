-- Consulta de evidencia GPS por la empresa operadora (propuesta PO, D1 sigue pendiente para producción).
-- Capacidad POR PERÍODO y explícita: últimas posiciones y trayectorias de las jornadas del período concedido. No concede
-- monitoreo municipal, visibilidad entre empresas, revisión técnica, fiscalización ni ninguna determinación de cumplimiento.
-- Aditiva: V1–V26 intactas. Solo la plantilla QA del supervisor (inexistente fuera de la QA aislada) la recibe aquí.
ALTER TABLE concesion_periodo_operador DROP CONSTRAINT concesion_periodo_operador_permiso_check;
ALTER TABLE concesion_periodo_operador ADD CONSTRAINT concesion_periodo_operador_permiso_check CHECK(permiso IN (
 'CORRECTIVA_CONSULTAR','CORRECTIVA_RESPONDER','JORNADA_REPROGRAMAR','PLANIFICACION_CONSULTAR','JORNADA_PROGRAMAR','JORNADA_ASIGNAR',
 'PERSONAL_EMPRESA_GESTIONAR','CUENTAS_EMPRESA_APROVISIONAR','GPS_EMPRESA_CONSULTAR'));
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
 'PLANIFICACION_CONSULTAR','JORNADA_PROGRAMAR','JORNADA_ASIGNAR','PERSONAL_EMPRESA_GESTIONAR','CUENTAS_EMPRESA_APROVISIONAR','GPS_EMPRESA_CONSULTAR')));

-- Plantilla QA del supervisor: nueva versión inmutable con la capacidad, facultad del autor y materialización equivalente a RBAC.
DO $$
DECLARE r record; a record; cid uuid;
BEGIN
 FOR r IN SELECT ro.id, ro.version_actual, v.nombre, v.permisos, v.actor_id FROM rol_qa ro
   JOIN version_rol_qa v ON v.rol_id = ro.id AND v.numero = ro.version_actual
   WHERE ro.nombre = 'A4 · Supervisor de empresa · QA' AND ro.alcance = 'PERIODO' AND NOT ('GPS_EMPRESA_CONSULTAR' = ANY (v.permisos)) LOOP
  INSERT INTO version_rol_qa(rol_id, numero, nombre, permisos, actor_id, motivo)
   VALUES (r.id, r.version_actual + 1, r.nombre, r.permisos || ARRAY['GPS_EMPRESA_CONSULTAR'], r.actor_id,
           'V27: consulta de evidencia GPS de su empresa y período (propuesta PO, solo QA; D1 pendiente)');
  UPDATE rol_qa SET version_actual = r.version_actual + 1 WHERE id = r.id;
  INSERT INTO facultad_delegacion(id, administrador_id, permiso, periodo_servicio_id, permite_historico, motivo, operador_local)
   SELECT gen_random_uuid(), r.actor_id, 'GPS_EMPRESA_CONSULTAR', x.periodo_id, true, 'V27: facultad sobre la nueva capacidad de la plantilla', 'MIGRACION_V27'
   FROM (SELECT DISTINCT periodo_id FROM asignacion_rol_qa WHERE rol_id = r.id AND revocado_en IS NULL AND periodo_id IS NOT NULL) x
   WHERE NOT EXISTS (SELECT 1 FROM facultad_delegacion f WHERE f.administrador_id = r.actor_id AND f.permiso = 'GPS_EMPRESA_CONSULTAR'
     AND f.periodo_servicio_id = x.periodo_id AND f.revocado_en IS NULL);
  FOR a IN SELECT DISTINCT usuario_id, periodo_id FROM asignacion_rol_qa WHERE rol_id = r.id AND revocado_en IS NULL AND periodo_id IS NOT NULL LOOP
   IF NOT EXISTS (SELECT 1 FROM concesion_periodo_operador c WHERE c.usuario_id = a.usuario_id AND c.periodo_servicio_id = a.periodo_id
       AND c.permiso = 'GPS_EMPRESA_CONSULTAR' AND c.revocado_en IS NULL) THEN
    cid := gen_random_uuid();
    INSERT INTO concesion_periodo_operador(id, usuario_id, periodo_servicio_id, permiso, incluye_historico, operador_local, motivo)
     VALUES (cid, a.usuario_id, a.periodo_id, 'GPS_EMPRESA_CONSULTAR', true, 'MIGRACION_V27', 'V27: materialización de la plantilla del supervisor');
    INSERT INTO soporte_rol_qa(concesion_id, por_periodo, municipal_id, periodo_id) VALUES (cid, true, NULL, cid);
   END IF;
   INSERT INTO revision_acceso_qa VALUES (a.usuario_id, 1) ON CONFLICT (usuario_id) DO UPDATE SET revision = revision_acceso_qa.revision + 1;
  END LOOP;
 END LOOP;
END $$;
