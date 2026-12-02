import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { administracionApi, type Opciones } from '../api/administracion';
import { rbacQa, type RolQa } from '../api/rbacQa';
import { Pestanas } from '../../../../shared/ui/Pestanas';
import { Boton, Carga, EstadoError, EstadoVacio } from '../../../../shared/ui/Institucional';
import { AvisoFlotante } from '../../../../shared/ui/AvisoFlotante';
import { RolesRbacQa } from './RolesRbacQa';
import { DirectorioUsuarios } from './DirectorioUsuarios';

/**
 * «Usuarios y permisos» (UX-02.7): área canónica de identidad y acceso. Usuarios = personas con o sin cuenta
 * (directorio paginado en servidor); Perfiles de acceso = catálogo RBAC. El detalle de cuenta se abre en la misma área.
 */
export function EspacioAdministracion({ token, detalle, cuentaInicial = '' }: { token: string; cuentaInicial?: string; detalle: (id: string, opciones: Opciones, actualizar: () => void, nombreActor: (id: string) => string) => ReactNode }) {
  const [pestana, setPestana] = useState('usuarios'), [opciones, setOpciones] = useState<Opciones | null>(null), [roles, setRoles] = useState<RolQa[]>([]);
  const [id, setId] = useState(cuentaInicial), [version, setVersion] = useState(0), [cargando, setCargando] = useState(true), [error, setError] = useState(''), [aviso, setAviso] = useState('');
  useEffect(() => {
    const a = new AbortController(); setCargando(true); setError('');
    (async () => {
      const o = await administracionApi.opciones(token, a.signal);
      const catalogo = o.puedeAdministrarPermisos ? await rbacQa<RolQa[]>(token, '/roles', 'GET', undefined, a.signal) : [];
      if (!a.signal.aborted) { setOpciones(o); setRoles(catalogo); }
    })().catch(e => { if (!a.signal.aborted) { setError((e as Error).message); setOpciones(null); setRoles([]); } }).finally(() => { if (!a.signal.aborted) setCargando(false); });
    return () => a.abort();
  }, [token, version]);
  const actualizar = () => setVersion(v => v + 1);
  const avisar = useCallback((m: string) => setAviso(m), []);
  const cerrarAviso = useCallback(() => setAviso(''), []);
  const confirmado = () => { setAviso('Los cambios se guardaron correctamente.'); actualizar(); };
  const contenidoUsuarios = error ? <EstadoError mensaje={error} reintentar={actualizar} /> : cargando || !opciones ? <Carga texto="Preparando la administración autorizada…" />
    : id ? <div className="ct-detalle-usuario">
        <nav className="ct-migas" aria-label="Ubicación"><Boton variante="terciario" icono="izquierda" onClick={() => setId('')}>Volver al directorio</Boton></nav>
        {detalle(id, opciones, confirmado, () => 'Cuenta autorizada')}
      </div>
    : <DirectorioUsuarios token={token} opciones={opciones} roles={roles} abrirCuenta={c => { setId(c); setAviso(''); }} avisar={avisar} />;
  return <div className="ct-administracion">
    <AvisoFlotante mensaje={aviso} alCerrar={cerrarAviso} />
    <Pestanas id="administracion" etiqueta="Usuarios y permisos" activa={pestana} alCambiar={p => { setPestana(p); setAviso(''); }} pestanas={[
      { id: 'usuarios', titulo: 'Usuarios', contenido: contenidoUsuarios },
      { id: 'perfiles', titulo: 'Perfiles de acceso', contenido: error ? <EstadoError mensaje={error} reintentar={actualizar} /> : cargando ? <Carga /> : opciones?.puedeAdministrarPermisos
        ? <RolesRbacQa token={token} opciones={opciones} actualizado={confirmado} catalogo={roles} />
        : <EstadoVacio titulo="Consulta de perfiles no habilitada" descripcion="Su cuenta no dispone de facultades para administrar perfiles." /> },
    ]} />
  </div>;
}
