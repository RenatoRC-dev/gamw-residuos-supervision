import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useSesionActual } from '../aplicacion/contextoAutenticacion';
import { administracionApi, ErrorAdministracion, type Cuenta, type Persona, type Opciones, type Pagina, type Concesion, type Actuacion, type Facultad } from '../api/administracion';
import { Icono } from '../../../../shared/ui/Icono';
import { fechaHoraBolivia } from '../../../../shared/ui/fecha';
import { Plegable } from '../../../../shared/ui/Plegable';
import { DialogoConfirmacion } from '../../../../shared/ui/DialogoConfirmacion';
import { describirPermiso, coincidePermiso } from '../presentacion/permisos';
import { AccesosRbacQa } from '../presentacion/AccesosRbacQa';
import { RolesRbacQa } from '../presentacion/RolesRbacQa';
import { useCapacidades } from '../../../../app/capacidades';
import { GruposConcesiones } from '../presentacion/GruposConcesiones';
import '../presentacion/administracion.css';
import { nombreVisible } from '../presentacion/modeloAcceso';
import { EspacioAdministracion } from '../presentacion/EspacioAdministracion';
import { EncabezadoPagina } from '../../../../shared/ui/Institucional';
import { ambitosPersona, apiDirectorio, type FichaPersona } from '../../registro-operativo/api/personal';

// CU-02/CU-03. Las acciones visibles provienen de /opciones (servidor): gestionar cuentas, administrar
// permisos y facultades de delegación. Provisión, reactivación, administración de administradores y
// catálogo de roles siguen bloqueados (D1 / PENDING-12). No se muestran contraseñas, hashes ni UUID.
const separador = <span className="visualmente-oculto"> · </span>;
const fecha = (instante: string) => { const t = Date.parse(instante); return Number.isFinite(t) ? fechaHoraBolivia(instante) : instante; };
const nombrePersona = (c: Pick<Cuenta, 'nombres' | 'apellidoPaterno' | 'apellidoMaterno'>) => [c.nombres, c.apellidoPaterno, c.apellidoMaterno].filter(Boolean).join(' ');
const actuacionesLegibles: Record<string, string> = { CUENTA_CREAR: 'Creación de cuenta', CUENTA_ACTUALIZAR: 'Actualización de cuenta', CUENTA_DESACTIVAR: 'Desactivación de cuenta', PERMISO_OTORGAR: 'Otorgamiento de permiso', PERMISO_REVOCAR: 'Revocación de permiso' };

export function PaginaAdministracionUsuarios() {
  const { sesion, cerrar } = useSesionActual();
  const ubicacion = useLocation();
  const qa = useCapacidades().efectivas?.rbacQaHabilitado === true;
  return <main className={`pagina pagina-admin ${qa?'ct-pagina-admin':''}`}>
    {!qa && <Link to="/" className="enlace-volver"><Icono nombre="izquierda" tamano={16} />Inicio</Link>}
    <EncabezadoPagina seccion="Administración" titulo="Usuarios y permisos" descripcion="Personas, cuentas de usuario y perfiles de acceso del sistema."/>
    {sesion ? qa ? <EspacioAdministracion key={ubicacion.search} cuentaInicial={new URLSearchParams(ubicacion.search).get('cuenta')??''} token={sesion.tokenAcceso} detalle={(id,opciones,actualizar,nombreActor)=><Detalle key={`${sesion.tokenAcceso}:${id}`} token={sesion.tokenAcceso} id={id} opciones={opciones} vencer={cerrar} nombreActor={nombreActor} actualizar={actualizar}/>}/> : <Administracion key={sesion.tokenAcceso} token={sesion.tokenAcceso} usuarioActual={sesion.usuarioId} vencer={cerrar} /> : <Link to="/acceso">Inicie sesión.</Link>}
  </main>;
}

function Administracion({ token, usuarioActual, vencer }: { token: string; usuarioActual: string; vencer: (s?: string) => void }) {
  const qa = useCapacidades().efectivas?.rbacQaHabilitado === true;
  const [opciones, setOpciones] = useState<Opciones | null>(null), [lista, setLista] = useState<Pagina<Cuenta>>({ registros: [], siguiente: null });
  const [desde, setDesde] = useState(0), [id, setId] = useState(''), [revision, setRevision] = useState(0), [error, setError] = useState(''), [cargando, setCargando] = useState(false);
  useEffect(() => {
    const a = new AbortController(); setCargando(true); setError('');
    Promise.all([administracionApi.opciones(token, a.signal), administracionApi.listar(token, desde, a.signal)]).then(([o, l]) => {
      if (!a.signal.aborted) { setOpciones(o); setLista(l); }
    }).catch(e => { if (!a.signal.aborted) { setOpciones(null); setLista({ registros: [], siguiente: null }); setId(''); setError((e as Error).message); if (e instanceof ErrorAdministracion && e.estado === 401) vencer('Sesión vencida.'); } })
      .finally(() => { if (!a.signal.aborted) setCargando(false); });
    return () => a.abort();
  }, [token, desde, revision, vencer]);
  // En pantallas angostas el detalle queda debajo del listado: al elegir una cuenta se lleva a la vista.
  const detalle = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (id && typeof window.matchMedia === 'function' && window.matchMedia('(max-width: 960px)').matches) detalle.current?.scrollIntoView({ block: 'start' });
  }, [id]);
  const nombreActor = (actor: string) => actor === usuarioActual ? 'su cuenta' : lista.registros.find(c => c.id === actor)?.nombreUsuario ?? 'otra cuenta institucional';

  return <>
    {error && <p role="alert" className="aviso aviso-error"><Icono nombre="error" tamano={18} /><span>{error}</span></p>}
    {cargando && <p role="status" className="estado-carga">Consultando administración autorizada…</p>}
    {opciones && <>
      {!qa && <section className="aviso-alcance" aria-label="Alcance y restricciones vigentes">
        <Icono nombre="info" tamano={18} />
        <div>
          <p>Catálogo institucional de roles pendiente; se administran únicamente permisos técnicos explícitos autorizados.</p>
          {opciones.puedeGestionar && !opciones.provisionHabilitada && <p>Creación bloqueada hasta habilitar explícitamente el procedimiento de provisión/entrega de credenciales.</p>}
          <details className="detalles-tecnicos"><summary>Restricciones de administración</summary><p>{opciones.pendientes}</p></details>
        </div>
      </section>}
      {qa && opciones.puedeAdministrarPermisos && <RolesRbacQa token={token} opciones={opciones} actualizado={() => setRevision(n => n + 1)} />}
      <div className="maestro-detalle">
        {/* Sin aria-label con «Cuenta»: el selector etiquetado «Cuenta» es contrato E2E (getByLabel). */}
        <section className="tarjeta panel-cuentas" aria-label="Listado de accesos">
          <div className="panel-cabecera">
            <h2>Cuentas</h2>
            <button type="button" className="boton boton-secundario boton-compacto" disabled={cargando} onClick={() => setRevision(n => n + 1)}>
              <Icono nombre="historial" tamano={16} />Actualizar permisos y cuentas</button>
          </div>
          {!lista.registros.length && !cargando
            ? <p className="estado-vacio-texto">Sin cuentas en esta página.</p>
            : <ul className="lista-cuentas">
              {lista.registros.map(c => <li key={c.id}>
                <button type="button" className="fila-cuenta" aria-pressed={c.id === id} onClick={() => setId(c.id)}>
                  <span className="avatar" aria-hidden="true">{c.nombreUsuario.charAt(0).toUpperCase()}</span>
                  <span className="fila-cuenta-texto"><strong>{c.nombreUsuario}</strong><span>{nombrePersona(c)}</span></span>
                  <span className={`chip ${c.activo ? 'chip-exito' : 'chip-neutro'}`}>{c.activo ? 'Activa' : 'Inactiva'}</span>
                  {c.administracionProtegida && <span className="chip chip-aviso">Protegida</span>}
                </button>
              </li>)}
            </ul>}
          <div className="barra-paginacion">
            {!qa && <label className="selector-cuenta">Cuenta<select value={id} onChange={e => setId(e.target.value)}><option value="">Seleccione</option>
              {id && !lista.registros.some(c => c.id === id) && <option value={id}>Cuenta seleccionada (otra página)</option>}
              {lista.registros.map(c => <option key={c.id} value={c.id}>{c.nombreUsuario} · {c.nombres} · {c.activo ? 'Activa' : 'Inactiva'}{c.administracionProtegida ? ' · Administración protegida' : ''}</option>)}</select></label>}
            <div className="botones-paginacion">
              <button type="button" disabled={desde === 0 || cargando} onClick={() => setDesde(Math.max(0, desde - 50))}>Anterior</button>
              <button type="button" disabled={lista.siguiente === null || cargando} onClick={() => lista.siguiente !== null && setDesde(lista.siguiente)}>Siguiente</button>
            </div>
          </div>
        </section>
        <div className="panel-detalle" ref={detalle}>
          {id
            ? <Detalle key={`${token}:${id}:${qa ? revision : 0}`} token={token} id={id} opciones={opciones} vencer={vencer} nombreActor={nombreActor} actualizar={() => setRevision(n => n + 1)} />
            : <div className="tarjeta estado-vacio estado-seleccion"><span className="estado-acceso-icono"><Icono nombre="usuario" tamano={26} /></span>
              <div><h2>Seleccione un acceso</h2><p className="texto-secundario">Verá su estado, las concesiones vigentes e históricas y las actuaciones registradas.</p></div></div>}
          {opciones.puedeGestionar && opciones.provisionHabilitada &&
            <Crear key={token} token={token} referencia={opciones.referenciaProvision} vencer={vencer} creado={() => setRevision(n => n + 1)} />}
        </div>
      </div>
    </>}
  </>;
}

/** Identidad y contexto operativo de la persona titular (UX-02.7). Solo lo que el servidor autoriza a consultar. */
function ContextoPersona({ persona }: { persona: string }) {
  const [ficha, setFicha] = useState<FichaPersona | null>(null);
  useEffect(() => { const a = new AbortController(); apiDirectorio.ficha(persona, a.signal).then(f => { if (!a.signal.aborted) setFicha(f); }).catch(() => { /* Sin permiso de consulta de personas: se omite el bloque. */ }); return () => a.abort(); }, [persona]);
  if (!ficha) return null;
  const vigentes = ficha.vinculos.filter(v => v.activo), ambitos = ambitosPersona({ cuentas: ficha.cuentas, vinculos: ficha.vinculos });
  return <section className="ct-contexto-persona" aria-label="Identidad y ámbito">
    <dl className="ct-datos">
      <div><dt>Documento</dt><dd>{ficha.persona.ci}</dd></div>
      <div><dt>Teléfono</dt><dd>{ficha.persona.telefono || '—'}</dd></div>
      <div><dt>Ámbito</dt><dd>{ambitos.map(nombreVisible).join(' · ') || '—'}</dd></div>
      {vigentes.length > 0 && <div><dt>Vínculo operativo</dt><dd>{vigentes.map(v => `${nombreVisible(v.empresa)}${v.funciones ? ` · ${v.funciones}` : ''}`).join(' — ')}</dd></div>}
    </dl>
  </section>;
}

function Crear({ token, referencia, vencer, creado }: { token: string; referencia: string; vencer: (s?: string) => void; creado: () => void }) {
  const [personas, setPersonas] = useState<Persona[]>([]), [persona, setPersona] = useState(''), [ocupado, setOcupado] = useState(false), [mensaje, setMensaje] = useState('');
  const vida = useRef<AbortController | null>(null);
  useEffect(() => { const a = new AbortController(); vida.current = a; return () => a.abort(); }, []);
  async function buscar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault(); if (ocupado || !vida.current) return;
    const ci = String(new FormData(e.currentTarget).get('ci')); setOcupado(true); setMensaje(''); setPersonas([]); setPersona('');
    try { const p = await administracionApi.personas(token, ci, vida.current.signal); if (!vida.current.signal.aborted) { setPersonas(p); if (!p.length) setMensaje('Persona no encontrada. Regístrela mediante el flujo de personas; aquí no se crea otra identidad.'); } }
    catch (err) { if (!vida.current.signal.aborted) { setMensaje((err as Error).message); if (err instanceof ErrorAdministracion && err.estado === 401) vencer('Sesión vencida.'); } }
    finally { if (!vida.current.signal.aborted) setOcupado(false); }
  }
  async function guardar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault(); if (ocupado || !vida.current || !persona) return;
    const form = e.currentTarget, f = new FormData(form), clave = form.elements.namedItem('contrasena') as HTMLInputElement;
    setOcupado(true); setMensaje('');
    const operacion = administracionApi.guardar(token, '/usuarios', 'POST', { personaNaturalId: persona, nombreUsuario: f.get('nombre'), contrasena: clave.value, motivo: f.get('motivo') }, vida.current.signal);
    clave.value = ''; f.delete('contrasena'); // Sin estado React, almacenamiento del navegador ni retención para reintento.
    try { await operacion; if (!vida.current.signal.aborted) { setMensaje('Cuenta creada sin permisos automáticos. Entregue la credencial exclusivamente según el procedimiento indicado.'); form.reset(); setPersona(''); setPersonas([]); creado(); } }
    catch (err) { if (!vida.current.signal.aborted) { setMensaje((err as Error).message); if (err instanceof ErrorAdministracion && err.estado === 401) vencer('Sesión vencida.'); } }
    finally { if (!vida.current.signal.aborted) setOcupado(false); }
  }
  return <section className="tarjeta bloque-admin" aria-labelledby="titulo-provision"><h2 id="titulo-provision">Provisionar cuenta sin privilegios implícitos</h2>
    <p className="texto-secundario">Procedimiento habilitado: {referencia}. Entrega manual; sin envío automático ni recuperación de contraseña.</p>
    <p role="status">{mensaje}</p>
    <form onSubmit={buscar} className="formulario-linea"><label>CI textual exacto<input required name="ci" maxLength={200} /></label><button disabled={ocupado}>Buscar PersonaNatural</button></form>
    <label>Persona existente<select value={persona} disabled={ocupado} onChange={e => setPersona(e.target.value)}><option value="">Seleccione</option>{personas.map(p => <option disabled={!p.activo} key={p.id} value={p.id}>{p.ci} · {p.nombres} {p.apellidoPaterno} {p.apellidoMaterno}{p.activo ? '' : ' · Inactiva'}</option>)}</select></label>
    <form onSubmit={guardar}><fieldset disabled={ocupado || !persona} className="campos">
      <label>Nombre de acceso<input required name="nombre" maxLength={100} autoComplete="off" /></label>
      <label>Contraseña inicial (mínimo técnico 12 caracteres; máximo 72 bytes UTF-8)<input required minLength={12} maxLength={72} name="contrasena" type="password" autoComplete="new-password" /></label>
      <label>Motivo de provisión<textarea required name="motivo" maxLength={4000} /></label>
      <label className="casilla"><input required type="checkbox" />Confirmo la identidad y el procedimiento de entrega autorizado.</label>
      <button className="boton boton-primario">Crear cuenta</button></fieldset></form>
  </section>;
}

function Detalle({ token, id, opciones, vencer, actualizar, nombreActor }: { token: string; id: string; opciones: Opciones; vencer: (s?: string) => void; actualizar: () => void; nombreActor: (id: string) => string }) {
  const qa = useCapacidades().efectivas?.rbacQaHabilitado === true;
  const { sesion } = useSesionActual();
  const [cuenta, setCuenta] = useState<Cuenta | null>(null), [concesiones, setConcesiones] = useState<Pagina<Concesion>>({ registros: [], siguiente: null });
  const [actuaciones, setActuaciones] = useState<Pagina<Actuacion>>({ registros: [], siguiente: null }), [desdePermisos, setDesdePermisos] = useState(0), [desdeHistoria, setDesdeHistoria] = useState(0);
  const [revision, setRevision] = useState(0), [ocupado, setOcupado] = useState(false), [mensaje, setMensaje] = useState(''), [cargando, setCargando] = useState(true);
  const [accion, setAccion] = useState<'nombre' | 'baja' | null>(null), [revocando, setRevocando] = useState<string | null>(null);
  const [busqueda, setBusqueda] = useState(''), [estadoPermisos, setEstadoPermisos] = useState('todos'), [area, setArea] = useState('todas');
  const vida = useRef<AbortController | null>(null);
  useEffect(() => { const a = new AbortController(); vida.current = a; return () => a.abort(); }, []);
  function fallo(e: unknown) {
    setMensaje(e instanceof Error ? e.message : 'Operación no confirmada.');
    if (e instanceof ErrorAdministracion && (e.estado === 401 || e.estado === 403)) setCuenta(null);
    if (e instanceof ErrorAdministracion && e.estado === 401) vencer('Sesión vencida.');
  }
  useEffect(() => {
    const a = new AbortController(); setCargando(true);
    Promise.all([administracionApi.cuenta(token, id, a.signal), administracionApi.actuaciones(token, id, desdeHistoria, a.signal),
      opciones.puedeAdministrarPermisos ? administracionApi.concesiones(token, id, desdePermisos, a.signal) : Promise.resolve({ registros: [], siguiente: null } as Pagina<Concesion>)]).then(([c, h, p]) => {
      if (!a.signal.aborted) { setCuenta(c); setActuaciones(h); setConcesiones(p); }
    }).catch(e => { if (!a.signal.aborted) fallo(e); }).finally(() => { if (!a.signal.aborted) setCargando(false); });
    return () => a.abort();
  // Instancia aislada por token y cuenta, sin identidad derivada del formulario.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token, id, revision, desdePermisos, desdeHistoria, opciones.puedeAdministrarPermisos]);
  async function operar(ruta: string, metodo: string, datos: unknown): Promise<boolean> {
    if (ocupado || !vida.current || vida.current.signal.aborted) return false;
    setOcupado(true); setMensaje('');
    try { await administracionApi.guardar(token, `/usuarios/${id}${ruta}`, metodo, datos, vida.current.signal);
      if (vida.current.signal.aborted) return false;
      setMensaje('Actuación confirmada y registrada sin eliminar historia.'); setRevision(n => n + 1); actualizar(); return true;
    } catch (e) { if (!vida.current.signal.aborted) fallo(e); return false; }
    finally { if (!vida.current.signal.aborted) setOcupado(false); }
  }
  const facultadRevocar = (c: Concesion) => opciones.facultades.some(f => f.permiso === c.permiso && f.periodoServicioId === c.periodoServicioId && (!c.incluyeHistorico || f.permiteHistorico));
  const ambito = (periodo: string | null) => {
    if (!periodo) return 'Municipal GAMW';
    const f = opciones.facultades.find(x => x.periodoServicioId === periodo);
    return f ? `Periodo ${f.empresa} (${f.fechaInicio} — ${f.fechaFin})` : 'Periodo de servicio de una empresa operadora';
  };
  const exito = mensaje.startsWith('Actuación confirmada');
  // Vigentes primero; las revocadas se conservan accesibles (historia inmutable).
  const filtradas = concesiones.registros.filter(c => coincidePermiso(c.permiso, busqueda, ambito(c.periodoServicioId))
    && (area === 'todas' || describirPermiso(c.permiso).area === area));
  const vigentes = filtradas.filter(c => !c.revocadoEn), revocados = filtradas.filter(c => c.revocadoEn);
  const areas = [...new Set(concesiones.registros.map(c => describirPermiso(c.permiso).area))].sort((a, b) => a.localeCompare(b, 'es'));
  const cantidadVisible = estadoPermisos === 'vigentes' ? vigentes.length : estadoPermisos === 'revocados' ? revocados.length : filtradas.length;
  const datosConcesion = (c: Concesion) => <div className="concesion-datos">
    <p className="concesion-titulo"><strong>{describirPermiso(c.permiso).nombre}</strong><span className={`chip ${c.revocadoEn ? 'chip-neutro' : 'chip-exito'}`}>{c.revocadoEn ? 'Revocado' : 'Vigente'}</span></p>
    <p className="concesion-metadatos">{ambito(c.periodoServicioId)} · otorgado {fecha(c.otorgadoEn)}{c.revocadoEn && ` · revocado ${fecha(c.revocadoEn)}`}</p>
    <details className="detalles-tecnicos"><summary>Alcance y referencia técnica</summary>
      <p>{describirPermiso(c.permiso).descripcion}</p>
      <p><code>{c.permiso}</code>{separador}<span>{ambito(c.periodoServicioId)}</span></p>
      <p>histórico {c.incluyeHistorico ? 'autorizado' : 'no ampliado'} · otorgado {fecha(c.otorgadoEn)}{c.revocadoEn && ` · Revocado ${fecha(c.revocadoEn)}`}</p>
    </details>
  </div>;

  return <section className="tarjeta detalle-cuenta" data-cuenta-id={id} aria-labelledby={cuenta ? 'titulo-detalle-cuenta' : undefined}>
    <p role="status" className={mensaje ? `aviso ${exito ? 'aviso-exito' : 'aviso-error'}` : 'visualmente-oculto'}>{mensaje}</p>
    {ocupado && <p role="status" className="estado-carga">Guardando cambio autorizado…</p>}
    {!cuenta ? <p className="estado-carga">{cargando ? 'Cargando detalle de la cuenta…' : 'Detalle no disponible.'}</p> : <>
      <header className="detalle-cabecera">
        <span className="avatar avatar-grande" aria-hidden="true">{(qa ? nombrePersona(cuenta) : cuenta.nombreUsuario).charAt(0).toUpperCase()}</span>
        <div className="detalle-titulo">
          <h2 id="titulo-detalle-cuenta">{qa?nombreVisible(nombrePersona(cuenta)):cuenta.nombreUsuario}{separador}<span className={`chip ${cuenta.activo ? 'chip-exito' : 'chip-neutro'}`}>{cuenta.activo ? 'Activa' : 'Inactiva'}</span></h2>
          <p>{qa?<>Usuario <strong>{cuenta.nombreUsuario}</strong></>:nombrePersona(cuenta)}</p>
        </div>
        <button type="button" className="boton boton-secundario boton-compacto" disabled={ocupado} onClick={() => setRevision(n => n + 1)}>{qa ? 'Actualizar' : 'Actualizar cuenta e historial'}</button>
      </header>
      {qa && <ContextoPersona persona={cuenta.personaNaturalId} />}
      <Plegable id="seccion-datos" titulo={qa ? 'Cuenta' : 'Datos de la cuenta'} abierta={!qa}>
        <dl className="lista-datos lista-datos-compacta">
          <div><dt>Registrada</dt><dd>{fecha(cuenta.creadoEn)}</dd></div>
          <div><dt>Última actualización</dt><dd>{fecha(cuenta.actualizadoEn)}</dd></div>
        </dl>
        {!qa&&<p className="nota"><Icono nombre="info" tamano={16} />No se muestran contraseñas ni hashes.</p>}
        {cuenta.administracionProtegida
          ? <p className="aviso aviso-advertencia">Cuenta administrativa protegida: los cambios requieren el procedimiento de administración autorizado.</p>
          : <>
            {/* Acciones según /opciones (servidor); los formularios se abren bajo pedido. */}
            {opciones.puedeGestionar && (accion === null || accion === 'baja') && <div className="acciones-formulario acciones-cuenta">
              <button type="button" className="boton boton-secundario boton-compacto" onClick={() => setAccion('nombre')}>Cambiar nombre de acceso</button>
              {cuenta.activo && <button type="button" className="boton boton-secundario boton-compacto boton-peligro" onClick={() => setAccion('baja')}>Iniciar desactivación</button>}
            </div>}
            {opciones.puedeGestionar && accion === 'nombre' && <form className="formulario-registro" onSubmit={async e => { e.preventDefault(); const f = new FormData(e.currentTarget); if (await operar('', 'PUT', { nombreUsuario: f.get('nombre'), motivo: f.get('motivo') })) setAccion(null); }}>
              <h4>Cambiar nombre de acceso</h4>
              <fieldset disabled={ocupado} className="campos"><label>Nombre de acceso<input required name="nombre" defaultValue={cuenta.nombreUsuario} maxLength={100} /></label>
                <label>Motivo<textarea name="motivo" required maxLength={4000} rows={2} /></label>
                <div className="acciones-formulario"><button className="boton boton-primario">Actualizar nombre</button>
                  <button type="button" className="boton boton-texto" onClick={() => setAccion(null)}>Cancelar</button></div></fieldset></form>}
            {opciones.puedeGestionar && cuenta.activo && accion === 'baja' && <DialogoConfirmacion titulo="Desactivar acceso" alCancelar={() => setAccion(null)} ocupado={ocupado}>
              {mensaje && !exito && <p role="alert" className="aviso aviso-error">{mensaje}</p>}
              <form className="formulario-registro" onSubmit={async e => { e.preventDefault(); const f = new FormData(e.currentTarget); if (await operar('/estado', 'PATCH', { activo: false, motivo: f.get('motivo') })) setAccion(null); }}>
              <p className="texto-secundario">La persona y sus actuaciones se conservan; solo se deshabilita el ingreso.</p>
              <fieldset disabled={ocupado} className="campos"><label>Motivo de desactivación<textarea name="motivo" required maxLength={4000} rows={2} /></label>
                <label className="casilla"><input required type="checkbox" />Confirmo deshabilitar acceso sin borrar la persona ni sus actuaciones.</label>
                <div className="acciones-formulario"><button className="boton boton-secundario boton-peligro">Desactivar cuenta</button>
                  <button type="button" className="boton boton-texto" onClick={() => setAccion(null)}>Cancelar</button></div></fieldset></form></DialogoConfirmacion>}
            {!cuenta.activo && <p className="aviso aviso-advertencia">La reactivación no está disponible. Solicite la revisión de la cuenta a la administración.</p>}
          </>}
      </Plegable>

      {opciones.puedeAdministrarPermisos && qa && <AccesosRbacQa key={`${id}:${revision}`} token={token} id={id} usuarioActual={sesion?.usuarioId ?? ''} opciones={opciones} actualizado={actualizar} />}
      {opciones.puedeAdministrarPermisos && !qa && <section className="bloque-admin bloque-concesiones" aria-labelledby="titulo-concesiones">
        <h3 id="titulo-concesiones">Concesiones explícitas e historial</h3>
        <p className="texto-secundario">Permisos individuales devueltos por el servidor. Consultar no autoriza a escribir; cada permiso conserva su ámbito.</p>
        <div className="filtros-permisos" role="search" aria-label="Filtrar concesiones cargadas">
          <label>Buscar permisos<input type="search" value={busqueda} onChange={e => setBusqueda(e.target.value)} placeholder="Nombre, descripción o identificador" /></label>
          <label>Estado de los permisos<select value={estadoPermisos} onChange={e => setEstadoPermisos(e.target.value)}><option value="todos">Todos los estados</option><option value="vigentes">Vigentes</option><option value="revocados">Revocados</option></select></label>
          <label>Área funcional<select value={area} onChange={e => setArea(e.target.value)}><option value="todas">Todas las áreas</option>{areas.map(a => <option key={a} value={a}>{a}</option>)}</select></label>
        </div>
        <p role="status" className="nota">{cantidadVisible} de {concesiones.registros.length} concesiones en esta página. Los filtros no consultan otras páginas.</p>
        {concesiones.registros.length > 0 && cantidadVisible === 0 && <p className="estado-vacio-texto">No hay permisos que coincidan con los filtros de esta página.</p>}
        {!concesiones.registros.length && <p className="estado-vacio-texto">Sin concesiones en esta página.</p>}
        <div hidden={estadoPermisos === 'revocados'}>
        <Plegable id="seccion-vigentes" titulo="Permisos vigentes" resumen={vigentes.length} nivel={4}>
          {concesiones.registros.length > 0 && !vigentes.length && <p className="estado-vacio-texto">Sin permisos vigentes en esta página.</p>}
          <GruposConcesiones registros={vigentes} mostrar={c =>
            <article data-permiso={c.permiso} data-periodo={c.periodoServicioId ?? 'municipal'} className="concesion">
              {datosConcesion(c)}
              {!cuenta.administracionProtegida && facultadRevocar(c) && <>
                <button type="button" className="boton-tabla concesion-accion" aria-expanded={revocando === c.id} onClick={() => setRevocando(c.id)}>Iniciar revocación</button>
                {revocando === c.id && <DialogoConfirmacion titulo="Confirmar revocación" alCancelar={() => setRevocando(null)} ocupado={ocupado}>
                  <p>Se retirará «{describirPermiso(c.permiso).nombre}» de {cuenta.nombreUsuario}, en el ámbito {ambito(c.periodoServicioId)}. La concesión original se conservará en el historial.</p>
                  {mensaje && !exito && <p role="alert" className="aviso aviso-error">{mensaje}</p>}
                  <form className="formulario-linea" onSubmit={async e => { e.preventDefault(); const f = new FormData(e.currentTarget); if (await operar(`/permisos/${c.id}/revocacion`, 'POST', { porPeriodo: c.periodoServicioId !== null, motivo: f.get('motivo') })) setRevocando(null); }}>
                  <fieldset disabled={ocupado} className="campos-linea"><label>Motivo de revocación<input required name="motivo" maxLength={4000} /></label>
                    <button className="boton boton-secundario boton-peligro">Revocar esta concesión</button>
                    <button type="button" className="boton boton-texto" onClick={() => setRevocando(null)}>Cancelar</button></fieldset></form></DialogoConfirmacion>}
              </>}
            </article>} />
          {!cuenta.administracionProtegida && cuenta.activo && <Otorgamiento opciones={opciones} ocupado={ocupado} enviar={c => operar('/permisos', 'POST', c)} />}
        </Plegable>
        </div><div hidden={estadoPermisos === 'vigentes'}>
        <Plegable key={estadoPermisos} id="seccion-revocados" titulo="Permisos revocados" resumen={revocados.length} abierta={estadoPermisos === 'revocados'} nivel={4}>
          <p className="texto-secundario">Registros históricos inmutables: la revocación conserva la concesión original y su fecha.</p>
          {!revocados.length && <p className="estado-vacio-texto">Sin permisos revocados en esta página.</p>}
          <GruposConcesiones registros={revocados} mostrar={c => <article data-permiso={c.permiso} data-periodo={c.periodoServicioId ?? 'municipal'} className="concesion concesion-revocada">{datosConcesion(c)}</article>} />
        </Plegable>
        </div>
        {(desdePermisos > 0 || concesiones.siguiente !== null) && <div className="botones-paginacion">
          <button type="button" disabled={desdePermisos === 0 || ocupado} onClick={() => setDesdePermisos(Math.max(0, desdePermisos - 50))}>Permisos anteriores</button>
          <button type="button" disabled={concesiones.siguiente === null || ocupado} onClick={() => concesiones.siguiente !== null && setDesdePermisos(concesiones.siguiente)}>Más permisos</button>
        </div>}
      </section>}

      <Plegable id="seccion-historial" titulo="Historial administrativo" resumen={actuaciones.registros.length} abierta={false}>
        <p className="texto-secundario">Actuaciones registradas sobre esta cuenta, en orden del servidor. No se editan ni eliminan.</p>
        {!actuaciones.registros.length ? <p className="estado-vacio-texto">Sin actuaciones registradas en esta página.</p>
          : <ol className="linea-tiempo">{actuaciones.registros.map(a => <li key={a.id}>
            <strong>{actuacionesLegibles[a.tipo] ?? 'Actuación administrativa'}</strong>
            <details open className="detalles-tecnicos"><summary>Registro de la actuación</summary>
              <p><span className="linea-tiempo-fecha">{fecha(a.registradaEn)}</span>{separador}{!qa&&<code>{a.tipo}</code>}{separador}<span>actor {nombreActor(a.actorUsuarioId)}</span>{separador}<span className="linea-tiempo-motivo">{a.motivo}</span></p>
            </details>
          </li>)}</ol>}
        {(desdeHistoria > 0 || actuaciones.siguiente !== null) && <div className="botones-paginacion">
          <button type="button" disabled={desdeHistoria === 0 || ocupado} onClick={() => setDesdeHistoria(Math.max(0, desdeHistoria - 50))}>Historial anterior</button>
          <button type="button" disabled={actuaciones.siguiente === null || ocupado} onClick={() => actuaciones.siguiente !== null && setDesdeHistoria(actuaciones.siguiente)}>Más actuaciones</button>
        </div>}
      </Plegable>
    </>}
  </section>;
}

const etiquetaFacultad = (f: Facultad) => `${describirPermiso(f.permiso).nombre} · ${f.periodoServicioId ? `${f.empresa} · periodo ${f.fechaInicio} — ${f.fechaFin}` : 'Municipal GAMW'}`;

function Otorgamiento({ opciones, ocupado, enviar }: { opciones: Opciones; ocupado: boolean; enviar: (c: unknown) => Promise<boolean> }) {
  const [id, setId] = useState(''), [abierto, setAbierto] = useState(false); const facultad = opciones.facultades.find(f => f.id === id);
  if (!opciones.facultades.length) return <p className="aviso aviso-advertencia">Sin límites de delegación provisionados localmente: no puede otorgar permisos, aunque tenga capacidad administrativa.</p>;
  // Solo se ofrece con facultades de delegación devueltas por el servidor (/opciones).
  if (!abierto) return <div className="acciones-formulario"><button type="button" className="boton boton-secundario boton-compacto" onClick={() => setAbierto(true)}>Nuevo otorgamiento</button></div>;
  return <form className="formulario-otorgar" onSubmit={async e => {
    e.preventDefault(); if (!facultad) return; const form = e.currentTarget, f = new FormData(form);
    if (await enviar({ permiso: facultad.permiso, periodoServicioId: facultad.periodoServicioId, incluyeHistorico: f.get('historico') === 'on', motivo: f.get('motivo') })) { form.reset(); setId(''); setAbierto(false); }
  }}><h4>Otorgar dentro de una facultad explícita</h4>
    <p className="texto-secundario">Solo se listan los permisos y ámbitos que su cuenta puede delegar. No concede roles administrativos ni otros periodos.</p>
    <fieldset disabled={ocupado} className="campos">
      <label>Permiso y ámbito<select required value={id} onChange={e => setId(e.target.value)}><option value="">Seleccione</option>
        {[...new Set(opciones.facultades.map(f => describirPermiso(f.permiso).area))].sort().map(area => <optgroup key={area} label={area}>
          {opciones.facultades.filter(f => describirPermiso(f.permiso).area === area).map(f => <option key={f.id} value={f.id}>{etiquetaFacultad(f)}</option>)}
        </optgroup>)}</select></label>
      {facultad && <div className="ayuda-permiso"><p>{describirPermiso(facultad.permiso).descripcion}</p><details className="detalles-tecnicos"><summary>Identificador técnico</summary><code>{facultad.permiso}</code></details></div>}
      {facultad?.periodoServicioId && facultad.permiteHistorico && <label className="casilla"><input key={facultad.id} type="checkbox" name="historico" />Autorizar explícitamente jornadas/acciones anteriores a la concesión, solo de este periodo</label>}
      <label>Motivo y fundamento<textarea required name="motivo" maxLength={4000} rows={2} /></label>
      <label className="casilla"><input required type="checkbox" />Confirmo permiso y ámbito específicos; no concede rol administrativo ni otros periodos.</label>
      <div className="acciones-formulario"><button className="boton boton-primario" disabled={!facultad}>Otorgar permiso</button>
        <button type="button" className="boton boton-texto" onClick={() => { setAbierto(false); setId(''); }}>Cancelar</button></div></fieldset></form>;
}
