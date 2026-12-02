import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { apiConfig } from '../shared/api/config';
import { useSesionActual } from '../modules/administracion/identidad/aplicacion/contextoAutenticacion';
import { gruposNavegacion, type Comprobacion, type EnlaceNavegacion } from './navegacion';

// Accesos efectivos para PRESENTACIÓN: se derivan exclusivamente de respuestas del servidor a
// lecturas existentes. No sustituyen la autorización: cada vista y operación vuelve a validarse.
export type EstadoAcceso = 'verificando' | 'permitido' | 'denegado' | 'sin-verificar';
export type MapaAccesos = Record<string, EstadoAcceso>;
export interface CapacidadesServidor { rbacQaHabilitado: boolean; municipales: string[]; periodos: unknown[]; vistas: Record<string, boolean> }
interface Capacidades { accesos: MapaAccesos; efectivas: CapacidadesServidor | null; verificar: (enlace: EnlaceNavegacion) => Promise<EstadoAcceso>; refrescar: () => void }

const Contexto = createContext<Capacidades>({ accesos: {}, efectivas: null, verificar: async () => 'sin-verificar', refrescar: () => undefined });

export function estadoDesdeRespuestas(comprobaciones: Comprobacion[], estados: number[]): EstadoAcceso {
  if (comprobaciones.some((c, i) => (c.permitidoSi ?? [200]).includes(estados[i]))) return 'permitido';
  if (estados.length > 0 && estados.every(s => s === 403)) return 'denegado';
  return 'sin-verificar'; // red, 401, 5xx u otra respuesta: no se presume acceso ni denegación
}

/** Visible en navegación solo con autorización confirmada o, ante falla técnica, sin verificar. */
export function visibleEnNavegacion(enlace: EnlaceNavegacion, accesos: MapaAccesos) {
  if (!enlace.comprobaciones) return true;
  const estado = accesos[enlace.ruta];
  return estado === 'permitido' || estado === 'sin-verificar';
}

function hoyBolivia() { return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/La_Paz' }).format(new Date()); }

export function ProveedorCapacidades({ children }: { children: ReactNode }) {
  const { sesion } = useSesionActual();
  const token = sesion?.tokenAcceso;
  const [accesos, setAccesos] = useState<MapaAccesos>({});
  const [efectivas, setEfectivas] = useState<CapacidadesServidor | null>(null);
  const sesionQa = useRef<string | undefined>(undefined);
  const pendiente = useRef<{ token: string; consulta: Promise<CapacidadesServidor | null>; instante: number; signal: AbortSignal } | null>(null);
  // Controlador por sesión, creado bajo demanda: la guardia de ruta (hija) puede consultar antes que
  // los efectos de este proveedor; al cambiar o cerrar la sesión se cancelan las consultas pendientes.
  const controlador = useRef<{ token?: string; c: AbortController } | null>(null);
  const senal = useCallback(() => {
    if (!controlador.current || controlador.current.token !== token || controlador.current.c.signal.aborted)
      controlador.current = { token, c: new AbortController() };
    return controlador.current.c.signal;
  }, [token]);

  const consultar = useCallback(async () => {
    if (!token) return null;
    if (!pendiente.current || pendiente.current.token !== token || pendiente.current.signal.aborted || Date.now() - pendiente.current.instante > 500) {
      const signal = senal();
      const consulta = fetch(`${apiConfig.baseUrl}/autenticacion/capacidades`, { headers: { Authorization: `Bearer ${token}` }, signal, credentials: 'omit', cache: 'no-store', redirect: 'error' })
        .then(async r => r.ok ? await r.json() as CapacidadesServidor : null).catch(() => null)
        .then(c => {
          if (!signal.aborted) {
            if (c?.rbacQaHabilitado) sesionQa.current = token;
            setEfectivas(c ?? (sesionQa.current === token ? { rbacQaHabilitado: true, municipales: [], periodos: [], vistas: {} } : null));
          }
          return c;
        });
      pendiente.current = { token, consulta, instante: Date.now(), signal };
    }
    return pendiente.current.consulta;
  }, [token, senal]);
  const verificar = useCallback(async (enlace: EnlaceNavegacion): Promise<EstadoAcceso> => {
    if (!token || !enlace.comprobaciones) return 'sin-verificar';
    const signal = senal();
    const capacidades = await consultar();
    if (signal.aborted) return 'sin-verificar';
    if (!capacidades && sesionQa.current === token) {
      setAccesos(a => ({ ...a, [enlace.ruta]: 'sin-verificar' }));
      return 'sin-verificar'; // Fallo técnico: conserva la frontera QA, sin fingir un 403 ni usar sondeos.
    }
    if (capacidades?.rbacQaHabilitado) {
      const estado = capacidades.vistas[enlace.ruta] === true ? 'permitido' : 'denegado';
      if (!signal.aborted) setAccesos(a => ({ ...a, [enlace.ruta]: estado }));
      return estado;
    }
    const hoy = hoyBolivia();
    const estados = await Promise.all(enlace.comprobaciones.map(c => fetch(`${apiConfig.baseUrl}${c.ruta.replaceAll('{hoy}', hoy)}`, {
      headers: { Authorization: `Bearer ${token}` }, signal, credentials: 'omit', redirect: 'error', cache: 'no-store',
    }).then(r => r.status, () => 0)));
    const estado = estadoDesdeRespuestas(enlace.comprobaciones, estados);
    if (!signal.aborted) setAccesos(a => a[enlace.ruta] === estado ? a : { ...a, [enlace.ruta]: estado });
    return estado;
  }, [token, senal, consultar]);

  const ultimaConsulta = useRef(0);
  useEffect(() => {
    if (!token) { setAccesos({}); setEfectivas(null); pendiente.current = null; sesionQa.current = undefined; return; }
    const enlaces = gruposNavegacion.flatMap(g => g.enlaces).filter(e => e.comprobaciones);
    setAccesos(a => ({ ...Object.fromEntries(enlaces.map(e => [e.ruta, 'verificando' as const])), ...a }));
    ultimaConsulta.current = Date.now();
    for (const e of enlaces) void verificar(e);
    return () => controlador.current?.c.abort();
  }, [token, verificar]);

  /** Revalida todos los accesos conservando los resultados vigentes (p. ej., al volver al panel principal). */
  const refrescar = useCallback(() => {
    if (!token) return;
    pendiente.current = null;
    ultimaConsulta.current = Date.now();
    for (const e of gruposNavegacion.flatMap(g => g.enlaces).filter(x => x.comprobaciones)) void verificar(e);
  }, [token, verificar]);
  useEffect(() => { window.addEventListener('focus', refrescar); return () => window.removeEventListener('focus', refrescar); }, [refrescar]);

  const valor = useMemo(() => ({ accesos, efectivas, verificar, refrescar }), [accesos, efectivas, verificar, refrescar]);
  return <Contexto.Provider value={valor}>{children}</Contexto.Provider>;
}

export function useAccesos() { return useContext(Contexto).accesos; }
export function useCapacidades() { return useContext(Contexto); }
