import { requestJson } from '../../../../shared/api/http';

// V26: alta de cuentas y reemisión de credencial temporal. La contraseña temporal solo viaja en la respuesta que la genera.
export interface CuentaCreada { id: string; personaId: string; nombreUsuario: string; correo: string; estado: string; contrasenaTemporal: string | null; reintento: boolean }
export interface CredencialTemporal { usuarioId: string; contrasenaTemporal: string }
export interface AltaMunicipal { solicitudId: string; personaId: string; correo: string; rolId: string | null; periodoServicioId: string | null; motivo: string }
export interface AltaEmpresa { solicitudId: string; personaId: string; correo: string; rolId: string; motivo: string }
const periodo = (p: string) => `/empresa/periodos/${encodeURIComponent(p)}`;
export const apiCuentas = {
  crearMunicipal: (d: AltaMunicipal) => requestJson<CuentaCreada>('/administracion/identidad/cuentas', 'POST', d),
  reemitirMunicipal: (usuario: string, motivo: string) => requestJson<CredencialTemporal>(`/administracion/identidad/usuarios/${encodeURIComponent(usuario)}/credencial-temporal`, 'POST', { motivo }),
  crearEmpresa: (p: string, d: AltaEmpresa) => requestJson<CuentaCreada>(`${periodo(p)}/cuentas`, 'POST', d),
  reemitirEmpresa: (p: string, usuario: string, motivo: string) => requestJson<CredencialTemporal>(`${periodo(p)}/cuentas/${encodeURIComponent(usuario)}/credencial-temporal`, 'POST', { motivo }),
};
/** Validación local equivalente a la del servidor (que es la que decide). */
export const correoValido = (c: string) => /^[a-z0-9._%+-]+@[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}$/.test(c.trim().toLowerCase()) && c.trim().length <= 254;
