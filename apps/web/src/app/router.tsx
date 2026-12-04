import { createBrowserRouter } from 'react-router-dom';
import { lazy, Suspense } from 'react';
import { PaginaInicio } from './PaginaInicio';
import { AppShell } from './AppShell';
import { ProveedorAutenticacion } from '../modules/administracion/identidad/aplicacion/contextoAutenticacion';
const PaginaRutasReferencia = lazy(() => import('../modules/planificacion/rutas/paginas/PaginaRutasReferencia')
  .then(module => ({ default: module.PaginaRutasReferencia })));
const PaginaMiEmpresa = lazy(() => import('../modules/administracion/registro-operativo/paginas/PaginaMiEmpresa').then(m=>({default:m.PaginaMiEmpresa})));
const PaginaOperadores = lazy(() => import('../modules/administracion/registro-operativo/paginas/PaginaOperadores')
  .then(module => ({ default: module.PaginaOperadores })));
const PaginaJornadas = lazy(() => import('../modules/planificacion/jornadas/paginas/PaginaJornadas')
  .then(module => ({ default: module.PaginaJornadas })));
const PaginaAcceso = lazy(() => import('../modules/administracion/identidad/paginas/PaginaAcceso')
  .then(module => ({ default: module.PaginaAcceso })));
const PaginaTrayectorias = lazy(() => import('../modules/monitoreo/trayectorias/paginas/PaginaTrayectorias')
  .then(module => ({ default: module.PaginaTrayectorias })));
const PaginaMonitoreo = lazy(() => import('../modules/monitoreo/posicion/paginas/PaginaMonitoreo')
  .then(module => ({ default: module.PaginaMonitoreo })));
const PaginaReferenciasEspaciales = lazy(() => import('../modules/planificacion/referencias/paginas/PaginaReferenciasEspaciales')
  .then(module => ({ default: module.PaginaReferenciasEspaciales })));
const PaginaRevisionGps = lazy(() => import('../modules/monitoreo/revision/paginas/PaginaRevisionGps')
  .then(module => ({ default: module.PaginaRevisionGps })));
const PaginaFiscalizacion = lazy(() => import('../modules/fiscalizacion/paginas/PaginaFiscalizacion')
  .then(module => ({ default: module.PaginaFiscalizacion })));

const PaginaCorrectivas = lazy(() => import('../modules/correctivas/paginas/PaginaCorrectivas')
  .then(module => ({ default: module.PaginaCorrectivas })));
const PaginaCorrectivasEmpresa = lazy(() => import('../modules/correctivas/paginas/PaginaCorrectivasEmpresa')
  .then(module => ({ default: module.PaginaCorrectivasEmpresa })));
const PaginaMapaDia = lazy(() => import('../modules/monitoreo/dia/PaginaMapaDia').then(module => ({ default: module.PaginaMapaDia })));
const PaginaMonitoreoEmpresa = lazy(() => import('../modules/monitoreo/empresa/PaginaMonitoreoEmpresa')
  .then(module => ({ default: module.PaginaMonitoreoEmpresa })));
const PaginaReprogramacionEmpresa = lazy(() => import('../modules/planificacion/jornadas/paginas/PaginaReprogramacionEmpresa')
  .then(module => ({ default: module.PaginaReprogramacionEmpresa })));
const PaginaAdministracionUsuarios = lazy(() => import('../modules/administracion/identidad/paginas/PaginaAdministracionUsuarios')
  .then(module => ({ default: module.PaginaAdministracionUsuarios })));
const PaginaReclamosPuntos = lazy(() => import('../modules/reclamos/paginas/PaginaReclamosPuntos')
  .then(module => ({ default: module.PaginaReclamosPuntos })));

const PaginaHistorialServicio = lazy(() => import('../modules/historial/paginas/PaginaHistorialServicio')
  .then(module => ({ default: module.PaginaHistorialServicio })));

const PaginaReportesServicio = lazy(() => import('../modules/historial/paginas/PaginaReportesServicio')
  .then(module => ({ default: module.PaginaReportesServicio })));

const PaginaBitacora = lazy(() => import('../modules/bitacora/paginas/PaginaBitacora')
  .then(module => ({ default: module.PaginaBitacora })));

export const appRoutes = [{ element: <ProveedorAutenticacion><AppShell /></ProveedorAutenticacion>, children: [
  { path: '/bitacora', element: <Suspense fallback={<p role="status">Cargando bitácora…</p>}><PaginaBitacora /></Suspense> },
  { path: '/reportes-servicio', element: <Suspense fallback={<p role="status">Cargando reportes…</p>}><PaginaReportesServicio /></Suspense> },
  { path: '/historial-servicio', element: <Suspense fallback={<p role="status">Cargando historial…</p>}><PaginaHistorialServicio /></Suspense> },
  { path: '/reclamos', element: <Suspense fallback={<p role="status">Cargando reclamos y puntos…</p>}><PaginaReclamosPuntos /></Suspense> },
  { path: '/administracion/usuarios', element: <Suspense fallback={<p role="status">Cargando administración…</p>}><PaginaAdministracionUsuarios /></Suspense> },
  { path: '/mi-empresa', element:<Suspense fallback={<p role="status">Cargando mi empresa…</p>}><PaginaMiEmpresa/></Suspense> },
  { path: '/empresa/jornadas', element: <Suspense fallback={<p role="status">Cargando reprogramación…</p>}><PaginaReprogramacionEmpresa /></Suspense> },
  { path: '/empresa/correctivas', element: <Suspense fallback={<p role="status">Cargando atención empresarial…</p>}><PaginaCorrectivasEmpresa /></Suspense> },
  { path: '/monitoreo/mapa-dia', element: <Suspense fallback={<p role="status">Cargando mapa del día…</p>}><PaginaMapaDia /></Suspense> },
  { path: '/empresa/monitoreo', element: <Suspense fallback={<p role="status">Cargando monitoreo de empresa…</p>}><PaginaMonitoreoEmpresa /></Suspense> },
  { path: '/correctivas', element: <Suspense fallback={<p role="status">Cargando actuaciones…</p>}><PaginaCorrectivas /></Suspense> },
  { path: '/', element: <PaginaInicio /> },
  { path: '/acceso', element: <Suspense fallback={<p role="status">Cargando acceso…</p>}><PaginaAcceso /></Suspense> },
  { path: '/trayectorias', element: <Suspense fallback={<p role="status">Cargando trayectorias…</p>}><PaginaTrayectorias /></Suspense> },
  { path: '/monitoreo', element: <Suspense fallback={<p role="status">Cargando monitoreo…</p>}><PaginaMonitoreo /></Suspense> },
  { path: '/referencias', element: <Suspense fallback={<p role="status">Cargando referencias…</p>}><PaginaReferenciasEspaciales /></Suspense> },
  { path: '/revision-gps', element: <Suspense fallback={<p role="status">Cargando revisión…</p>}><PaginaRevisionGps /></Suspense> },
  { path: '/fiscalizacion', element: <Suspense fallback={<p role="status">Cargando fiscalización…</p>}><PaginaFiscalizacion /></Suspense> },
  { path: '/jornadas', element: <Suspense fallback={<p role="status">Cargando planificación…</p>}><PaginaJornadas /></Suspense> },
  { path: '/operadores', element: <Suspense fallback={<p role="status">Cargando registro operativo…</p>}><PaginaOperadores /></Suspense> },
  { path: '/rutas', element: <Suspense fallback={<p role="status">Cargando editor de rutas…</p>}><PaginaRutasReferencia /></Suspense> },
  { path: '*', element: <main><h1>Página no encontrada</h1><a href="/">Inicio</a></main> },
] }];

export function createAppRouter() {
  return createBrowserRouter(appRoutes);
}
