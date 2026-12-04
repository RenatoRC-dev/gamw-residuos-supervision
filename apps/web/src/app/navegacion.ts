import type { NombreIcono } from '../shared/ui/Icono';

// Agrupación de presentación sobre rutas existentes. La visibilidad de un enlace NO es
// autorización: cada vista vuelve a consultar al servidor, que aplica permiso, empresa y periodo.
// `comprobaciones` son lecturas GET existentes (sin efectos) cuya respuesta 200/403 emite el propio
// servidor; nunca se infieren privilegios del nombre de la cuenta ni del JWT.
export interface Comprobacion { ruta: string; permitidoSi?: number[] }
// `fusionadoEn`: la vista se ofrece como pestaña de otro espacio (no se repite en el menú si ese espacio está autorizado).
// `activoEn`: rutas adicionales en las que el enlace se marca activo.
export interface EnlaceNavegacion { ruta: string; etiqueta: string; icono: NombreIcono; bloqueado?: string; comprobaciones?: Comprobacion[]; fusionadoEn?: string; activoEn?: string[] }
export interface GrupoNavegacion { id: string; titulo: string; icono: NombreIcono; enlaces: EnlaceNavegacion[] }

// Revisión GPS exige una jornada: se consulta un identificador inexistente; 404 indica que el
// servidor superó la autorización del tipo de revisión y 403 que la denegó.
const SIN_JORNADA = '00000000-0000-0000-0000-000000000000';
const revision = (tipo: string): Comprobacion => ({ ruta: `/revision-gps/jornadas/${SIN_JORNADA}/${tipo}`, permitidoSi: [200, 404] });

export const gruposNavegacion: GrupoNavegacion[] = [
  { id: 'general', titulo: 'Panel principal', icono: 'inicio', enlaces: [
    { ruta: '/', etiqueta: 'Panel principal', icono: 'inicio' },
  ] },
  { id: 'administracion', titulo: 'Administración', icono: 'edificio', enlaces: [
    { ruta: '/administracion/usuarios', etiqueta: 'Usuarios y permisos', icono: 'usuarios', comprobaciones: [{ ruta: '/administracion/identidad/opciones' }] },
    // Secciones con permisos independientes (EMPRESAS_*, PERIODOS_*, PERSONAS_*, VEHICULOS_*): basta una autorizada.
    { ruta: '/operadores', etiqueta: 'Operadores y recursos', icono: 'camion',
      comprobaciones: [{ ruta: '/empresas-operadoras' }, { ruta: '/periodos-servicio' }, { ruta: '/personas' }, { ruta: '/vehiculos' }] },
  ] },
  { id: 'planificacion', titulo: 'Planificación', icono: 'mapa', enlaces: [
    { ruta: '/rutas', etiqueta: 'Rutas de referencia', icono: 'ruta', comprobaciones: [{ ruta: '/rutas' }] },
    { ruta: '/referencias', etiqueta: 'Referencias espaciales', icono: 'referencia', comprobaciones: [{ ruta: '/referencias-espaciales' }] },
    { ruta: '/jornadas', etiqueta: 'Jornadas', icono: 'calendario', comprobaciones: [{ ruta: '/jornadas' }] },
  ] },
  { id: 'monitoreo', titulo: 'Monitoreo GPS', icono: 'monitoreo', enlaces: [
    { ruta: '/monitoreo', etiqueta: 'Centro de monitoreo', icono: 'senal', comprobaciones: [{ ruta: '/monitoreo/jornadas?limite=1&desplazamiento=0' }], activoEn: ['/trayectorias', '/revision-gps', '/monitoreo/mapa-dia'] },
    { ruta: '/monitoreo/mapa-dia', etiqueta: 'Mapa del día', icono: 'mapa', comprobaciones: [{ ruta: '/trayectorias/jornadas?limite=1&desplazamiento=0' }], fusionadoEn: '/monitoreo' },
    { ruta: '/trayectorias', etiqueta: 'Trayectorias', icono: 'trayectoria', comprobaciones: [{ ruta: '/trayectorias/jornadas?limite=1&desplazamiento=0' }], fusionadoEn: '/monitoreo' },
    { ruta: '/revision-gps', etiqueta: 'Revisión de evidencia GPS', icono: 'revision', comprobaciones: [revision('integridad'), revision('coincidencias'), revision('desvios')], fusionadoEn: '/monitoreo' },
  ] },
  { id: 'fiscalizacion', titulo: 'Fiscalización', icono: 'fiscalizacion', enlaces: [
    { ruta: '/fiscalizacion', etiqueta: 'Inspección y fiscalización', icono: 'escudo', comprobaciones: [{ ruta: '/fiscalizacion/jornadas?limite=1&desplazamiento=0' }] },
    { ruta: '/correctivas', etiqueta: 'Incidencias y correctivas', icono: 'alerta', comprobaciones: [{ ruta: '/correctivas/jornadas?limite=1&desplazamiento=0' }] },
  ] },
  // Grupo existente para cuentas con concesión por periodo (A4/A4b); se conserva aunque no
  // figure en la lista de seis grupos municipales: retirarlo dejaría sin navegación a la empresa.
  { id: 'empresa', titulo: 'Empresa operadora', icono: 'camion', enlaces: [
    { ruta: '/mi-empresa', etiqueta:'Mi empresa', icono:'edificio', comprobaciones:[{ruta:'/empresa/mi-contexto'}] },
    { ruta: '/empresa/jornadas', etiqueta: 'Programación de empresa', icono: 'calendario', comprobaciones: [{ ruta: '/empresa/periodos-servicio' }, { ruta: '/empresa/jornadas' }] },
    { ruta: '/empresa/correctivas', etiqueta: 'Atención de correctivas', icono: 'respuesta', comprobaciones: [{ ruta: '/empresa/correctivas' }] },
    // V27: solo con concesión explícita GPS_EMPRESA_CONSULTAR (capacidad del servidor). Sin RBAC QA el sondeo genérico es denegado (D1).
    { ruta: '/empresa/monitoreo', etiqueta: 'Monitoreo de mi empresa', icono: 'monitoreo', comprobaciones: [{ ruta: '/empresa/monitoreo/disponible' }] },
  ] },
  { id: 'consulta', titulo: 'Reclamos y consulta', icono: 'bitacora', enlaces: [
    // /opciones responde si la cuenta consulta reclamos o puntos críticos; los listados confirman cada uno.
    { ruta: '/reclamos', etiqueta: 'Reclamos y puntos críticos', icono: 'reclamos',
      comprobaciones: [{ ruta: '/reclamos-institucionales/opciones' }, { ruta: '/puntos-criticos' }] },
    { ruta: '/historial-servicio', etiqueta: 'Historial del servicio', icono: 'historial', comprobaciones: [{ ruta: '/historial-servicio/jornadas?limite=1&desplazamiento=0' }] },
    // El resumen exige JORNADAS_CONSULTAR (base del reporte); se comprueba con la lectura liviana que exige
    // el mismo permiso, sin calcular recuentos.
    { ruta: '/reportes-servicio', etiqueta: 'Reportes descriptivos', icono: 'reportes', comprobaciones: [{ ruta: '/historial-servicio/jornadas?limite=1&desplazamiento=0' }] },
    { ruta: '/bitacora', etiqueta: 'Bitácora', icono: 'candado', bloqueado: 'bloqueada institucionalmente', comprobaciones: [{ ruta: '/bitacora/eventos' }] },
  ] },
];

export const rutasInternas = new Set(gruposNavegacion.flatMap(g => g.enlaces.map(e => e.ruta)).filter(r => r !== '/'));

export function enlaceDeRuta(ruta: string) {
  for (const g of gruposNavegacion) { const e = g.enlaces.find(x => x.ruta === ruta); if (e) return { grupo: g, enlace: e }; }
  return undefined;
}

export function grupoDeRuta(ruta: string) { return gruposNavegacion.find(g => g.enlaces.some(e => e.ruta === ruta))?.id; }

export function contextoDeRuta(ruta: string): { grupo?: string; titulo: string } {
  if (ruta === '/acceso') return { grupo: 'Cuenta', titulo: 'Sesión y acceso' };
  for (const g of gruposNavegacion) {
    const e = g.enlaces.find(x => x.ruta === ruta);
    if (e) return { grupo: g.id === 'general' ? undefined : g.titulo, titulo: e.etiqueta };
  }
  return { titulo: 'CiviTraza' };
}
