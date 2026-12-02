-- UX-02.5 / CU-07: capacidad explícita, por período, para que una empresa operadora gestione su propio personal
-- (identidades nuevas, incorporación y cierre de vínculos). Aditiva: V1–V24 intactas, sin grants ni facultades
-- precargadas; nadie la obtiene salvo concesión o perfil explícito de un administrador con facultad de delegación.
ALTER TABLE concesion_periodo_operador DROP CONSTRAINT concesion_periodo_operador_permiso_check;
ALTER TABLE concesion_periodo_operador ADD CONSTRAINT concesion_periodo_operador_permiso_check CHECK(permiso IN (
 'CORRECTIVA_CONSULTAR',
 'CORRECTIVA_RESPONDER',
 'JORNADA_REPROGRAMAR',
 'PLANIFICACION_CONSULTAR',
 'JORNADA_PROGRAMAR',
 'JORNADA_ASIGNAR',
 'PERSONAL_EMPRESA_GESTIONAR'));
ALTER TABLE facultad_delegacion DROP CONSTRAINT facultad_delegacion_catalogo_check;
ALTER TABLE facultad_delegacion ADD CONSTRAINT facultad_delegacion_catalogo_check CHECK(
 (periodo_servicio_id IS NULL AND NOT permite_historico AND permiso IN (
 'TRAYECTORIA_JORNADA_CONSULTAR',
 'MONITOREO_JORNADA_CONSULTAR',
 'REFERENCIA_ESPACIAL_CONSULTAR',
 'REFERENCIA_ESPACIAL_GESTIONAR',
 'GPS_INTEGRIDAD_REVISAR',
 'GPS_COINCIDENCIAS_REVISAR',
 'GPS_DESVIOS_REVISAR',
 'INSPECCION_REGISTRAR',
 'FISCALIZACION_CONSULTAR',
 'FISCALIZACION_EMITIR',
 'CORRECTIVA_CONSULTAR',
 'CORRECTIVA_SOLICITAR',
 'CORRECTIVA_VERIFICAR',
 'RECLAMO_CONSULTAR',
 'RECLAMO_REGISTRAR',
 'RECLAMO_REVISAR',
 'PUNTO_CRITICO_CONSULTAR',
 'PUNTO_CRITICO_REGISTRAR',
 'PUNTO_CRITICO_VALIDAR',
 'EMPRESAS_CONSULTAR',
 'EMPRESAS_GESTIONAR',
 'PERIODOS_CONSULTAR',
 'PERIODOS_GESTIONAR',
 'PERSONAS_CONSULTAR',
 'PERSONAS_GESTIONAR',
 'VEHICULOS_CONSULTAR',
 'VEHICULOS_GESTIONAR',
 'RUTAS_CONSULTAR',
 'RUTAS_GESTIONAR',
 'JORNADAS_CONSULTAR',
 'JORNADAS_PROGRAMAR',
 'JORNADAS_ASIGNAR'))
 OR (periodo_servicio_id IS NOT NULL AND permiso IN ('CORRECTIVA_CONSULTAR',
 'CORRECTIVA_RESPONDER',
 'JORNADA_REPROGRAMAR',
 'PLANIFICACION_CONSULTAR',
 'JORNADA_PROGRAMAR',
 'JORNADA_ASIGNAR',
 'PERSONAL_EMPRESA_GESTIONAR')));
-- Evidencia: operaciones empresariales y concesión de período que las autorizó (nula en el flujo municipal).
ALTER TABLE actuacion_incorporacion_personal DROP CONSTRAINT actuacion_incorporacion_personal_operacion_check;
ALTER TABLE actuacion_incorporacion_personal ADD CONSTRAINT actuacion_incorporacion_personal_operacion_check
 CHECK (operacion IN ('ALTA_IDENTIDAD','INCORPORAR','ACTUALIZAR_VINCULO'));
ALTER TABLE actuacion_incorporacion_personal ADD COLUMN concesion_periodo_id uuid REFERENCES concesion_periodo_operador(id);
