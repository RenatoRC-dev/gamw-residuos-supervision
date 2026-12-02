import { apiConfig } from '../../../../shared/api/config';
import { ErrorAdministracion, type Cuenta } from './administracion';

export interface Clave { permiso: string; periodoServicioId: string | null; incluyeHistorico: boolean }
export interface Cambio { accion: 'AGREGAR' | 'REVOCAR' | 'EXCLUIR' | 'RETIRAR_EXCLUSION'; clave: Clave }
export interface CambioRol { accion: 'ASIGNAR' | 'RETIRAR'; rolId: string; periodoServicioId: string | null; incluyeHistorico: boolean }
export interface RolQa { id: string; nombre: string; alcance: string; protegido: boolean; version_actual: number; permisos: string[]; cuentas_afectadas: number }
export interface AsignacionQa { id: string; rol_id: string; nombre: string; alcance: string; periodo_id: string | null; incluye_historico: boolean; empresa: string | null; fecha_inicio: string | null; fecha_fin: string | null; otorgado_en: string }
export interface PermisoQa { permiso: string; periodo_id?: string | null; periodo_servicio_id?: string | null; incluye_historico: boolean; otorgado_en: string }
export interface AccesoQa { cuenta: Cuenta; revision: number; roles: AsignacionQa[]; base: PermisoQa[]; adicionales: PermisoQa[]; exclusiones: PermisoQa[]; efectivos: Clave[]; periodosElegibles: string[]; historial: { solicitud_id: string; tipo: string; motivo: string; registrada_en: string; actor: string; detalle: { usuarioId: string; accion: string; permiso: string; ambito?: string }[] }[] }
export interface ImpactoQa { agregados: string[]; retirados: string[]; sinCambios: string[]; afectados: { usuario_id: string; periodo_id: string | null; nombre_usuario: string }[]; confirmacion: string }
export async function rbacQa<T>(token: string, ruta: string, metodo = 'GET', datos?: unknown, signal?: AbortSignal): Promise<T> {
  const r = await fetch(`${apiConfig.baseUrl}/administracion/rbac-qa${ruta}`, { method: metodo, headers: { Authorization: `Bearer ${token}`, ...(datos === undefined ? {} : { 'Content-Type': 'application/json' }) }, body: datos === undefined ? undefined : JSON.stringify(datos), signal, credentials: 'omit', cache: 'no-store', redirect: 'error' });
  if (!r.ok) throw new ErrorAdministracion(r.status);
  return r.json() as Promise<T>;
}
export const claveQa = (p: PermisoQa): Clave => ({ permiso: p.permiso, periodoServicioId: p.periodo_servicio_id ?? p.periodo_id ?? null, incluyeHistorico: p.incluye_historico });
export const mismoPermiso = (a: Clave, b: Clave) => a.permiso === b.permiso && a.periodoServicioId === b.periodoServicioId;
