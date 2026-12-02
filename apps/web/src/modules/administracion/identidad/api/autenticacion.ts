import { apiConfig } from '../../../../shared/api/config';

export interface IdentidadUsuario {
  usuarioId: string;
  personaNaturalId: string;
  nombreUsuario: string;
  /** V26: credencial temporal vigente; el servidor bloquea toda operación salvo cambiar la contraseña o cerrar sesión. */
  cambioContrasenaRequerido?: boolean;
}
export interface SesionAutenticada extends IdentidadUsuario {
  tokenAcceso: string;
  expiraEn: string;
}
export class ErrorAutenticacion extends Error {
  constructor(public readonly estado: number) {
    super(estado === 401 ? 'Credenciales inválidas o sesión vencida.' : 'No se pudo verificar la autenticación.');
  }
}

function identidad(datos: unknown): IdentidadUsuario {
  if (!datos || typeof datos !== 'object') throw new Error('Respuesta de identidad inválida.');
  const d = datos as Record<string, unknown>;
  if (['usuarioId', 'personaNaturalId', 'nombreUsuario'].some(k => typeof d[k] !== 'string' || !d[k])) {
    throw new Error('Respuesta de identidad inválida.');
  }
  return { usuarioId: d.usuarioId as string, personaNaturalId: d.personaNaturalId as string, nombreUsuario: d.nombreUsuario as string,
    ...(d.cambioContrasenaRequerido === true ? { cambioContrasenaRequerido: true } : {}) };
}
function sesionValida(datos: unknown): SesionAutenticada {
  const usuario = identidad(datos);
  const d = datos as Record<string, unknown>;
  if (typeof d.tokenAcceso !== 'string' || !d.tokenAcceso || typeof d.expiraEn !== 'string' ||
    !Number.isFinite(Date.parse(d.expiraEn)) || Date.parse(d.expiraEn) <= Date.now()) {
    throw new Error('Respuesta de sesión inválida.');
  }
  return { ...usuario, tokenAcceso: d.tokenAcceso, expiraEn: d.expiraEn };
}

async function solicitar(ruta: string, signal: AbortSignal, cuerpo?: unknown, token?: string): Promise<unknown> {
  const r = await fetch(`${apiConfig.baseUrl}/autenticacion/${ruta}`, {
    method: cuerpo === undefined ? 'GET' : 'POST',
    headers: { ...(cuerpo === undefined ? {} : { 'Content-Type': 'application/json' }), ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo),
    signal, redirect: 'error', credentials: 'omit', cache: 'no-store',
  });
  if (!r.ok) throw new ErrorAutenticacion(r.status);
  return r.json();
}

export const autenticacionApi = {
  async iniciar(nombreUsuario: string, contrasena: string, signal: AbortSignal): Promise<SesionAutenticada> {
    return sesionValida(await solicitar('login', signal, { nombreUsuario, contrasena }));
  },
  async actual(token: string, signal: AbortSignal): Promise<IdentidadUsuario> {
    return identidad(await solicitar('actual', signal, undefined, token));
  },
  /** Devuelve una sesión nueva: el servidor revoca los tokens anteriores al cambiar la credencial. */
  async cambiarContrasena(token: string, datos: { contrasenaActual: string; contrasenaNueva: string; confirmacion: string }, signal: AbortSignal): Promise<SesionAutenticada> {
    return sesionValida(await solicitar('contrasena', signal, datos, token));
  },
  /** Cierre en el servidor (revoca la sesión temporal de primer acceso). Sin efecto si falla la red. */
  async cerrar(token: string): Promise<void> {
    try { await fetch(`${apiConfig.baseUrl}/autenticacion/cierre`, { method: 'POST', headers: { Authorization: `Bearer ${token}` }, redirect: 'error', credentials: 'omit', cache: 'no-store' }); } catch { /* cierre local igualmente */ }
  },
};

// cambiarContrasena/cerrar son opcionales para dobles de prueba que solo cubren el inicio de sesión.
export type ApiAutenticacion = Pick<typeof autenticacionApi, 'iniciar' | 'actual'> & Partial<Pick<typeof autenticacionApi, 'cambiarContrasena' | 'cerrar'>>;
