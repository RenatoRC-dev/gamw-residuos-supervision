import { useCallback, useEffect, useRef, useState } from 'react';
import { autenticacionApi, ErrorAutenticacion, type ApiAutenticacion, type SesionAutenticada } from '../api/autenticacion';

// La identidad web vive solo en memoria. Ningún rol o permiso se deduce del JWT.
export function useAutenticacion(api: ApiAutenticacion = autenticacionApi) {
  const [sesion, setSesion] = useState<SesionAutenticada | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [aviso, setAviso] = useState('');
  const revision = useRef(0);
  const peticion = useRef<AbortController | null>(null);
  const token = useRef<string | null>(null);
  token.current = sesion?.tokenAcceso ?? null;

  const cerrar = useCallback((mensaje = 'Sesión cerrada en este navegador.') => {
    ++revision.current;
    peticion.current?.abort();
    if (token.current && api.cerrar) void api.cerrar(token.current);
    setSesion(null); setOcupado(false); setAviso(mensaje);
  }, [api]);

  /** Reemplazo de contraseña (obligatorio en el primer acceso). Devuelve el mensaje de error o null si se completó. */
  const cambiarContrasena = async (contrasenaActual: string, contrasenaNueva: string, confirmacion: string): Promise<string | null> => {
    if (!sesion || !api.cambiarContrasena) return 'Sesión no disponible.';
    const controlador = new AbortController();
    try {
      const nueva = await api.cambiarContrasena(sesion.tokenAcceso, { contrasenaActual, contrasenaNueva, confirmacion }, controlador.signal);
      setSesion({ ...nueva }); setAviso('Contraseña actualizada. Ya puede usar el sistema.');
      return null;
    } catch (e) {
      if (e instanceof ErrorAutenticacion && e.estado === 401) { cerrar('La sesión temporal ya no es válida. Ingrese nuevamente.'); return 'La sesión temporal ya no es válida.'; }
      return e instanceof ErrorAutenticacion && e.estado === 400
        ? 'La contraseña actual no es correcta o la nueva no cumple la política. Revise los datos.'
        : 'No se pudo cambiar la contraseña. Revise la conexión y vuelva a intentarlo.';
    }
  };

  useEffect(() => () => { ++revision.current; peticion.current?.abort(); }, []);
  useEffect(() => {
    if (!sesion) return;
    const revisar = () => { if (Date.now() >= Date.parse(sesion.expiraEn)) cerrar('Sesión vencida. Vuelva a autenticarse.'); };
    revisar();
    const intervalo = window.setInterval(revisar, 1000);
    return () => window.clearInterval(intervalo);
  }, [sesion, cerrar]);

  const iniciar = async (nombre: string, clave: string) => {
    const intento = ++revision.current;
    peticion.current?.abort();
    const controlador = new AbortController(); peticion.current = controlador;
    setSesion(null); setOcupado(true); setAviso('');
    try {
      const nueva = await api.iniciar(nombre, clave, controlador.signal);
      if (intento !== revision.current || controlador.signal.aborted) return;
      const actual = await api.actual(nueva.tokenAcceso, controlador.signal);
      if (intento !== revision.current) return;
      if (actual.usuarioId !== nueva.usuarioId || actual.personaNaturalId !== nueva.personaNaturalId || Date.parse(nueva.expiraEn) <= Date.now()) {
        throw new Error('Identidad inconsistente.');
      }
      setSesion({ ...nueva, ...actual });
    } catch (e) {
      if (intento === revision.current) setAviso(e instanceof ErrorAutenticacion && e.estado === 401
        ? 'Credenciales inválidas.' : 'No se pudo validar la sesión. Revise la conexión y vuelva a ingresar.');
    } finally { if (intento === revision.current) setOcupado(false); }
  };

  const verificar = async () => {
    if (!sesion || ocupado) return;
    const intento = ++revision.current;
    peticion.current?.abort();
    const controlador = new AbortController(); peticion.current = controlador;
    setOcupado(true); setAviso('');
    try {
      const actual = await api.actual(sesion.tokenAcceso, controlador.signal);
      if (intento !== revision.current) return;
      if (actual.usuarioId !== sesion.usuarioId || actual.personaNaturalId !== sesion.personaNaturalId) {
        cerrar('La identidad no pudo verificarse. Vuelva a ingresar.'); return;
      }
      setSesion({ ...sesion, ...actual }); setAviso('Identidad verificada con el servidor.');
    } catch (e) {
      if (intento !== revision.current) return;
      if (e instanceof ErrorAutenticacion && [401, 403].includes(e.estado)) cerrar('Sesión no válida. Vuelva a autenticarse.');
      else setAviso('No se pudo verificar la identidad. Revise la conexión.');
    } finally { if (intento === revision.current) setOcupado(false); }
  };
  return { sesion, ocupado, aviso, iniciar, verificar, cerrar, cambiarContrasena };
}
