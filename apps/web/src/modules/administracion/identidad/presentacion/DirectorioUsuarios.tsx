import { useEffect, useState } from 'react';
import type { Opciones } from '../api/administracion';
import type { RolQa } from '../api/rbacQa';
import { ambitosPersona, apiDirectorio, type DirectorioPersonal, type FilaDirectorio, type FiltrosDirectorio } from '../../registro-operativo/api/personal';
import { EstadoAccesoChip, FichaPanel, VincularPanel, fallo, visible } from '../../registro-operativo/componentes/PersonaPaneles';
import { Boton, Busqueda, Carga, EstadoError, EstadoVacio, MenuAcciones } from '../../../../shared/ui/Institucional';
import { Icono } from '../../../../shared/ui/Icono';
import { nombrePerfil } from './modeloAcceso';
import { NuevoUsuario } from './NuevoUsuario';

// UX-02.7: directorio canónico de «Usuarios y permisos». Cada fila es una PERSONA; su cuenta, perfil y ámbito se
// muestran solo si el servidor los entrega (USUARIOS_CONSULTAR / PERMISOS_ADMINISTRAR / EMPRESAS_CONSULTAR).
const FILTROS: FiltrosDirectorio = { buscar: '', empresa: '', funcion: '', acceso: '', perfil: '', alcance: '', desde: 0 };
const iniciales = (n: string) => n.split(/\s+/).filter(Boolean).slice(0, 2).map(x => x.charAt(0).toUpperCase()).join('');

export function DirectorioUsuarios({ token, opciones, roles, abrirCuenta, avisar }: { token: string; opciones: Opciones; roles: RolQa[]; abrirCuenta: (id: string) => void; avisar: (m: string) => void }) {
  const [filtros, setFiltros] = useState(FILTROS), [buscar, setBuscar] = useState('');
  const [datos, setDatos] = useState<DirectorioPersonal | null>(null), [error, setError] = useState(''), [version, setVersion] = useState(0), [cargando, setCargando] = useState(true);
  const [panel, setPanel] = useState<{ tipo: 'ficha' | 'vincular' | 'nuevo'; persona?: string; nombre?: string } | null>(null);
  useEffect(() => { const t = setTimeout(() => setFiltros(f => f.buscar === buscar.trim() ? f : { ...f, buscar: buscar.trim(), desde: 0 }), 250); return () => clearTimeout(t); }, [buscar]);
  useEffect(() => {
    const a = new AbortController(); setError(''); setCargando(true);
    apiDirectorio.listar(filtros, a.signal).then(d => { if (!a.signal.aborted) setDatos(d); }).catch(e => { if (!a.signal.aborted) setError(fallo(e)); })
      .finally(() => { if (!a.signal.aborted) setCargando(false); });
    return () => a.abort();
  }, [filtros, version]);
  const cambiar = (f: Partial<FiltrosDirectorio>) => setFiltros(x => ({ ...x, ...f, desde: 0 }));
  const recargar = (texto?: string) => { if (texto) avisar(texto); setVersion(v => v + 1); };
  const cap = datos?.capacidades;
  const pagina = Math.floor(filtros.desde / 20) + 1, paginas = datos ? Math.max(1, Math.ceil(datos.total / 20)) : 1;
  const filtrosActivos = !!(filtros.buscar || filtros.empresa || filtros.acceso || filtros.perfil || filtros.alcance);
  const puedeCrear = !!cap && (cap.gestionarPersonas || !!cap.crearCuentas);
  const abrir = (p: FilaDirectorio) => { const c = p.cuentas?.[0]; if (c) abrirCuenta(c.id); else setPanel({ tipo: 'ficha', persona: p.id, nombre: p.nombre }); };

  return <section className="ct-directorio-usuarios" aria-label="Directorio de usuarios">
    <div className="ct-barra-herramientas">
      <Busqueda etiqueta="Buscar usuarios" valor={buscar} cambiar={setBuscar} placeholder={cap?.consultarCuentas ? 'Persona, documento o usuario' : 'Persona o documento'} />
      <div className="ct-barra-filtros">
        {!!datos?.perfiles?.length && <label className="ct-filtro"><span>Perfil</span><select value={filtros.perfil} onChange={e => cambiar({ perfil: e.target.value })}>
          <option value="">Todos</option>{datos.perfiles.map(r => <option key={r.id} value={r.id}>{nombrePerfil(r)}</option>)}</select></label>}
        {cap?.filtrarAlcance && <label className="ct-filtro"><span>Ámbito</span><select value={filtros.alcance} onChange={e => cambiar({ alcance: e.target.value })}>
          <option value="">Todos</option><option value="MUNICIPAL">Municipal</option><option value="EMPRESA">Empresa operadora</option></select></label>}
        {!!datos?.empresas.length && <label className="ct-filtro"><span>Empresa</span><select value={filtros.empresa} onChange={e => cambiar({ empresa: e.target.value })}>
          <option value="">Todas</option>{datos.empresas.map(e => <option key={e.id} value={e.id}>{visible(e.razonSocial)}</option>)}</select></label>}
        {cap?.consultarCuentas && <label className="ct-filtro"><span>Cuenta</span><select value={filtros.acceso} onChange={e => cambiar({ acceso: e.target.value })}>
          <option value="">Todas</option><option value="ACTIVA">Activa</option><option value="PRIMER_ACCESO">Primer acceso pendiente</option><option value="DESACTIVADA">Suspendida</option><option value="SIN_CUENTA">Sin cuenta</option></select></label>}
      </div>
      {puedeCrear && <Boton variante="primario" icono="agregarPersona" onClick={() => setPanel({ tipo: 'nuevo' })}>Nuevo usuario</Boton>}
    </div>
    {error ? <EstadoError mensaje={error} reintentar={() => recargar()} /> : !datos ? <Carga texto="Consultando usuarios…" /> : <div className="ct-tabla-contenedor" aria-busy={cargando}>
      <div className="ct-tabla-resumen" role="status"><span><strong>{datos.total}</strong> {datos.total === 1 ? 'persona' : 'personas'}</span>
        {filtrosActivos && <button type="button" className="boton boton-texto" onClick={() => { setBuscar(''); setFiltros(FILTROS); }}>Limpiar filtros</button>}</div>
      {!datos.registros.length
        ? <EstadoVacio titulo={filtrosActivos ? 'Ningún usuario coincide con la búsqueda' : 'Aún no hay usuarios registrados'} descripcion={filtrosActivos ? 'Revise el texto o quite algún filtro.' : undefined}
            accion={puedeCrear && !filtrosActivos ? <Boton variante="primario" onClick={() => setPanel({ tipo: 'nuevo' })}>Nuevo usuario</Boton> : undefined} />
        : <table className="ct-tabla ct-tabla-usuarios" aria-label="Usuarios del sistema">
          <thead><tr><th scope="col">Persona</th>{cap?.consultarCuentas && <th scope="col">Usuario</th>}{cap?.administrarPerfiles && <th scope="col">Perfil de acceso</th>}
            <th scope="col">Ámbito</th>{cap?.consultarCuentas && <th scope="col">Cuenta</th>}<th scope="col"><span className="visualmente-oculto">Acciones</span></th></tr></thead>
          <tbody>{datos.registros.map(p => { const c = p.cuentas?.[0], ambitos = ambitosPersona(p), perfiles = [...new Set((p.cuentas ?? []).flatMap(x => x.perfiles ?? []).map(x => nombrePerfil(x)))];
            return <tr key={p.id}>
              <td data-etiqueta="Persona"><button type="button" className="ct-enlace-cuenta" onClick={() => abrir(p)}>
                <span className="ct-avatar" aria-hidden="true">{iniciales(visible(p.nombre))}</span><span><strong>{visible(p.nombre)}</strong><small>Documento {p.documento}</small></span></button></td>
              {cap?.consultarCuentas && <td data-etiqueta="Usuario">{c ? <span className="ct-usuario">{c.nombreUsuario}{(p.cuentas?.length ?? 0) > 1 && <small> y {p.cuentas!.length - 1} más</small>}</span> : <span className="texto-secundario">—</span>}</td>}
              {cap?.administrarPerfiles && <td data-etiqueta="Perfil de acceso">{perfiles.length ? <span className="ct-etiquetas">{perfiles.map(x => <span key={x} className="ct-etiqueta">{x}</span>)}</span> : <span className="texto-secundario">{c ? 'Sin perfil' : '—'}</span>}</td>}
              <td data-etiqueta="Ámbito">{ambitos.length ? <span className="ct-etiquetas">{ambitos.slice(0, 2).map(a => <span key={a} className={`ct-ambito ${a === 'Municipal' ? 'ct-ambito-municipal' : ''}`}>{a === 'Municipal' ? a : visible(a)}</span>)}{ambitos.length > 2 && <small>+{ambitos.length - 2}</small>}</span> : <span className="texto-secundario">—</span>}</td>
              {cap?.consultarCuentas && <td data-etiqueta="Cuenta"><EstadoAccesoChip estado={p.estadoAcceso} /></td>}
              <td className="ct-celda-acciones"><MenuAcciones etiqueta={`Acciones para ${visible(p.nombre)}`}>
                {p.cuentas?.map(x => <button key={x.id} type="button" onClick={() => abrirCuenta(x.id)}><Icono nombre="llave" tamano={16} />Abrir cuenta{(p.cuentas?.length ?? 0) > 1 ? ` ${x.nombreUsuario}` : ''}</button>)}
                {!c && cap?.crearCuentas && p.activo && <button type="button" onClick={() => setPanel({ tipo: 'nuevo', persona: p.id, nombre: p.nombre })}><Icono nombre="llave" tamano={16} />Crear acceso</button>}
                <button type="button" onClick={() => setPanel({ tipo: 'ficha', persona: p.id, nombre: p.nombre })}><Icono nombre="ficha" tamano={16} />Ver persona</button>
                {cap?.vincular && p.activo && <button type="button" onClick={() => setPanel({ tipo: 'vincular', persona: p.id, nombre: p.nombre })}><Icono nombre="vincular" tamano={16} />Vincular a empresa</button>}
              </MenuAcciones></td>
            </tr>; })}</tbody></table>}
      {datos.total > 20 && <div className="ct-paginacion"><span>Página {pagina} de {paginas}</span><div>
        <Boton disabled={!filtros.desde} onClick={() => setFiltros(f => ({ ...f, desde: Math.max(0, f.desde - 20) }))}>Anterior</Boton>
        <Boton disabled={datos.siguiente === null} onClick={() => datos.siguiente !== null && setFiltros(f => ({ ...f, desde: datos.siguiente! }))}>Siguiente</Boton></div></div>}
    </div>}
    {panel?.tipo === 'ficha' && panel.persona && cap && <FichaPanel persona={panel.persona} capacidades={cap} empresas={datos?.empresas ?? []} funciones={datos?.funciones ?? []}
      alCerrar={() => setPanel(null)} cambio={t => recargar(t)} abrirCuenta={id => { setPanel(null); abrirCuenta(id); }}
      crearAcceso={id => setPanel({ tipo: 'nuevo', persona: id, nombre: panel.nombre })} />}
    {panel?.tipo === 'vincular' && panel.persona && datos && <VincularPanel persona={{ id: panel.persona, nombre: panel.nombre ?? '' }} empresas={datos.empresas} funciones={datos.funciones}
      alCerrar={() => setPanel(null)} hecho={t => { setPanel(null); recargar(t); }} />}
    {panel?.tipo === 'nuevo' && datos && <NuevoUsuario token={token} opciones={opciones} roles={roles} datos={datos}
      personaInicial={panel.persona ? { id: panel.persona, nombre: panel.nombre ?? '' } : undefined}
      alCerrar={() => setPanel(null)} abrirCuenta={id => { setPanel(null); abrirCuenta(id); }} hecho={t => { setPanel(null); recargar(t); }} />}
  </section>;
}
