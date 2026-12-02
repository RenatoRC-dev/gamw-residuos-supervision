/** Vocabulario de presentación del catálogo técnico existente (V19). No concede ni evalúa acceso. */
export interface DescripcionPermiso { nombre: string; descripcion: string; area: string }
const ficha = (area: string, nombre: string, descripcion: string): DescripcionPermiso => ({ area, nombre, descripcion });
export const permisos: Record<string, DescripcionPermiso> = {
  USUARIOS_CONSULTAR: ficha('Administración de accesos', 'Consultar cuentas', 'Ver cuentas y sus actuaciones; no permite gestionar accesos ni consultar concesiones por sí solo.'),
  USUARIOS_GESTIONAR: ficha('Administración de accesos', 'Gestionar cuentas', 'Solicitar cambios de nombre y desactivación dentro de las restricciones del servidor. La provisión requiere un procedimiento habilitado.'),
  PERMISOS_ADMINISTRAR: ficha('Administración de accesos', 'Administrar permisos de acceso', 'Consultar y administrar accesos dentro de facultades de delegación vigentes. No permite auto-administración ni privilegios ilimitados.'),
  EMPRESAS_CONSULTAR: ficha('Operadores y recursos', 'Consultar empresas operadoras', 'Leer el registro de empresas. No permite crearlas ni modificarlas.'),
  EMPRESAS_GESTIONAR: ficha('Operadores y recursos', 'Gestionar empresas operadoras', 'Registrar y actualizar empresas y solicitar cambios de estado conservando su historia.'),
  PERIODOS_CONSULTAR: ficha('Operadores y recursos', 'Consultar períodos de servicio', 'Leer períodos asociados a las empresas. No permite cambiar fechas ni estados.'),
  PERIODOS_GESTIONAR: ficha('Operadores y recursos', 'Gestionar períodos de servicio', 'Registrar y corregir períodos conforme a sus jornadas y restricciones de vigencia.'),
  PERSONAS_CONSULTAR: ficha('Operadores y recursos', 'Consultar personas y vínculos', 'Leer personas naturales, funciones operativas y vínculos empresariales. No concede acceso al sistema.'),
  PERSONAS_GESTIONAR: ficha('Operadores y recursos', 'Gestionar personas y vínculos', 'Registrar personas y gestionar vínculos operativos sin eliminar antecedentes ni crear permisos de acceso.'),
  VEHICULOS_CONSULTAR: ficha('Operadores y recursos', 'Consultar vehículos', 'Leer vehículos y sus vínculos con empresas. No permite modificar recursos.'),
  VEHICULOS_GESTIONAR: ficha('Operadores y recursos', 'Gestionar vehículos', 'Registrar vehículos y gestionar sus vínculos conforme a las asignaciones existentes.'),
  RUTAS_CONSULTAR: ficha('Rutas y referencias', 'Consultar rutas de referencia', 'Leer rutas y sus versiones históricas. No autoriza editar geometrías.'),
  RUTAS_GESTIONAR: ficha('Rutas y referencias', 'Gestionar rutas de referencia', 'Registrar rutas y nuevas versiones desde el ámbito municipal vigente. El alcance de escritura empresarial sigue pendiente.'),
  REFERENCIA_ESPACIAL_CONSULTAR: ficha('Rutas y referencias', 'Consultar puntos y geocercas', 'Leer referencias espaciales y sus versiones; no acredita validación en campo.'),
  REFERENCIA_ESPACIAL_GESTIONAR: ficha('Rutas y referencias', 'Gestionar puntos y geocercas', 'Registrar versiones y cerrar vigencias de referencias espaciales sin sustituir la historia.'),
  JORNADAS_CONSULTAR: ficha('Planificación e historial', 'Consultar jornadas e historial', 'Leer programación e historial del servicio. Cada fuente de evidencia requiere su propio permiso.'),
  JORNADAS_PROGRAMAR: ficha('Planificación e historial', 'Programar jornadas municipales', 'Solicitar programación desde el ámbito municipal conforme a las reglas de período y ruta.'),
  JORNADAS_ASIGNAR: ficha('Planificación e historial', 'Asignar recursos desde el municipio', 'Solicitar asignaciones y reasignaciones con recursos elegibles. No modifica la ejecución registrada.'),
  PLANIFICACION_CONSULTAR: ficha('Planificación empresarial', 'Consultar planificación del período', 'Leer planificación y referencias elegibles exclusivamente en el período empresarial concedido.'),
  JORNADA_PROGRAMAR: ficha('Planificación empresarial', 'Programar jornadas del período', 'Solicitar nuevas jornadas de la empresa y período concedidos; no extiende acceso a otros períodos.'),
  JORNADA_ASIGNAR: ficha('Planificación empresarial', 'Asignar recursos del período', 'Asignar o reasignar recursos elegibles de la empresa, conservando antecedentes.'),
  JORNADA_REPROGRAMAR: ficha('Planificación empresarial', 'Reprogramar jornadas del período', 'Crear una sucesora enlazada cuando las reglas lo permiten. No copia asignaciones ni evidencias.'),
  PERSONAL_EMPRESA_GESTIONAR: ficha('Planificación empresarial', 'Gestionar el personal de la empresa', 'Registrar e incorporar personas, asignar su función y cerrar vínculos de la propia empresa dentro del período concedido. No crea cuentas ni asigna accesos.'),
  MONITOREO_JORNADA_CONSULTAR: ficha('Seguimiento GPS', 'Consultar últimas posiciones', 'Leer la última posición recibida; no prueba continuidad ni recolección.'),
  TRAYECTORIA_JORNADA_CONSULTAR: ficha('Seguimiento GPS', 'Consultar trayectoria GPS', 'Leer muestras de ubicación y sus tiempos. Los intervalos sin muestras no acreditan recorrido.'),
  GPS_INTEGRIDAD_REVISAR: ficha('Seguimiento GPS', 'Revisar continuidad del GPS', 'Consultar intervalos y calidad de las muestras con criterios técnicos provisionales, sin dictamen automático.'),
  GPS_COINCIDENCIAS_REVISAR: ficha('Seguimiento GPS', 'Revisar coincidencias espaciales', 'Consultar proximidad a puntos y geocercas; no confirma prestación del servicio.'),
  GPS_DESVIOS_REVISAR: ficha('Seguimiento GPS', 'Revisar desvíos y detenciones', 'Consultar candidatos técnicos y contexto. No determina causas ni incumplimientos.'),
  INSPECCION_REGISTRAR: ficha('Inspección y fiscalización', 'Registrar inspecciones de campo', 'Incorporar una observación atribuible al inspector sin emitir un resultado de cumplimiento.'),
  FISCALIZACION_CONSULTAR: ficha('Inspección y fiscalización', 'Consultar expediente de fiscalización', 'Leer el expediente; otras fuentes se muestran solo con su permiso específico.'),
  FISCALIZACION_EMITIR: ficha('Inspección y fiscalización', 'Emitir resultado de fiscalización', 'Solicitar una decisión humana con categoría habilitada. Sin catálogo aprobado, la emisión sigue bloqueada.'),
  CORRECTIVA_CONSULTAR: ficha('Acciones correctivas', 'Consultar acciones correctivas', 'Leer incidencias y acciones relacionadas dentro del ámbito concedido. No permite responder ni verificar.'),
  CORRECTIVA_SOLICITAR: ficha('Acciones correctivas', 'Solicitar acciones correctivas', 'Registrar una solicitud municipal fundada en un antecedente de la jornada.'),
  CORRECTIVA_RESPONDER: ficha('Acciones correctivas', 'Responder acciones correctivas', 'Comunicar atención por la empresa dentro del período concedido. Una respuesta no es verificación municipal.'),
  CORRECTIVA_VERIFICAR: ficha('Acciones correctivas', 'Verificar atención de correctivas', 'Solicitar verificación municipal con categoría habilitada. No permite autoverificación empresarial.'),
  RECLAMO_CONSULTAR: ficha('Reclamos y puntos críticos', 'Consultar reclamos institucionales', 'Leer reclamos recibidos y sus antecedentes. No abre un canal público ciudadano.'),
  RECLAMO_REGISTRAR: ficha('Reclamos y puntos críticos', 'Registrar reclamos recibidos', 'Registrar recepción por un canal institucional declarado; no valida ni resuelve el reclamo.'),
  RECLAMO_REVISAR: ficha('Reclamos y puntos críticos', 'Revisar reclamos y antecedentes', 'Agregar observaciones y relaciones justificadas. La valoración oficial requiere catálogo habilitado.'),
  PUNTO_CRITICO_CONSULTAR: ficha('Reclamos y puntos críticos', 'Consultar ubicaciones en revisión', 'Leer candidatos a punto crítico y su historial, sin presumir validación oficial.'),
  PUNTO_CRITICO_REGISTRAR: ficha('Reclamos y puntos críticos', 'Registrar ubicaciones para revisión', 'Incorporar candidatos y observaciones con sustento municipal, sin validarlos automáticamente.'),
  PUNTO_CRITICO_VALIDAR: ficha('Reclamos y puntos críticos', 'Validar puntos críticos', 'Solicitar validación solo con política expresamente habilitada; actualmente permanece pendiente.'),
};
export const describirPermiso = (codigo: string): DescripcionPermiso => permisos[codigo]
  ?? ficha('Otros permisos técnicos', 'Permiso sin descripción disponible', 'Consulte el identificador técnico y el alcance devuelto por el servidor. No se presume ninguna capacidad.');

export function coincidePermiso(codigo: string, consulta: string, ambito: string) {
  const d = describirPermiso(codigo);
  const normalizar = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('es');
  return normalizar([codigo, d.nombre, d.descripcion, d.area, ambito].join(' ')).includes(normalizar(consulta.trim()));
}
