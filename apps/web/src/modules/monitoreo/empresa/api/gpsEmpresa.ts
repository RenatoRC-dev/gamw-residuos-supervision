import { apiConfig } from '../../../../shared/api/config';
import type { VistaMonitoreo } from '../../posicion/api/monitoreo';
import type { DetalleTrayectoria, JornadaTrayectoria } from '../../trayectorias/api/trayectorias';

export class ErrorGpsEmpresa extends Error {
  constructor(public readonly estado: number) {
    super(estado === 401 ? 'Sesión vencida.' : estado === 403 ? 'Sin concesión de evidencia GPS para este período de su empresa.' : 'No se pudo consultar la evidencia GPS.');
  }
}
async function obtener<T>(token: string, ruta: string, signal: AbortSignal): Promise<T> {
  const r = await fetch(`${apiConfig.baseUrl}/empresa${ruta}`, { headers: { Authorization: `Bearer ${token}` }, signal, redirect: 'error', credentials: 'omit', cache: 'no-store' });
  if (!r.ok) throw new ErrorGpsEmpresa(r.status);
  return r.json() as Promise<T>;
}
/** V27: consulta empresarial de solo lectura, limitada al período concedido. */
export const gpsEmpresaApi = {
  monitoreo: (t: string, periodo: string, s: AbortSignal) => obtener<VistaMonitoreo>(t, `/periodos/${encodeURIComponent(periodo)}/monitoreo?limite=50`, s),
  jornadas: (t: string, periodo: string, s: AbortSignal) => obtener<{ jornadas: JornadaTrayectoria[]; siguiente: number | null }>(t, `/periodos/${encodeURIComponent(periodo)}/trayectorias?limite=100`, s),
  trayectoria: (t: string, jornada: string, s: AbortSignal) => obtener<DetalleTrayectoria>(t, `/jornadas/${encodeURIComponent(jornada)}/trayectoria?limite=1000`, s),
};
