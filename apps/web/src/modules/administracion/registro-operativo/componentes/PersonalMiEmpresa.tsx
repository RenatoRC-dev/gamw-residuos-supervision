import { useRef, useState, type FormEvent } from 'react';
import { apiPersonal, type EquipoEmpresa, type FilaPersonal, type PersonaEncontrada, type IncorporacionEmpresa, type CierreVinculoEmpresa } from '../api/personal';
import type { DatosPersona } from '../api/registroOperativo';
import { ErrorHttp } from '../../../../shared/api/http';
import { useSesionActual } from '../../../administracion/identidad/aplicacion/contextoAutenticacion';
import { BarraFiltros, Boton, Busqueda, Campo, EstadoVacio, Notificacion, TablaResponsiva } from '../../../../shared/ui/Institucional';
import { DialogoConfirmacion } from '../../../../shared/ui/DialogoConfirmacion';
import { fechaBolivia, fechaHoraBolivia, periodoBolivia } from '../../../../shared/ui/fecha';
import { apiCuentas, correoValido, type CuentaCreada } from '../../identidad/api/cuentas';
import { CredencialRevelada, ReemitirCredencial } from '../../identidad/presentacion/CredencialTemporal';
import { nombrePerfil } from '../../identidad/presentacion/modeloAcceso';

// UX-02.5: el supervisor organiza el personal de SU empresa en el período concedido. Toda escritura la autoriza el
// servidor (PERSONAL_EMPRESA_GESTIONAR, empresa y período); la interfaz solo ofrece lo que el servidor indicó.
const nombreVisible = (s: string) => s.replaceAll('SYNTHETIC QA DATA', 'Datos sintéticos de prueba');
const ACCESO: Record<FilaPersonal['estadoAcceso'], { texto: string; clase: string }> = {
  SIN_CUENTA: { texto: 'Sin cuenta', clase: 'ct-acceso-sin' },
  PRIMER_ACCESO: { texto: 'Primer acceso pendiente', clase: 'ct-acceso-pendiente' },
  ACTIVA: { texto: 'Activa', clase: 'ct-acceso-activo' },
  DESACTIVADA: { texto: 'Suspendida', clase: 'ct-acceso-suspendido' },
  NO_AUTORIZADO: { texto: 'No disponible', clase: 'ct-acceso-sin' },
};
const fallo = (e: unknown) => e instanceof ErrorHttp
  ? e.estado === 403 ? 'Su autorización no permite esta operación o el registro está fuera de su empresa y período.'
    : e.estado === 409 ? 'El registro ya existe o cambió. Revise los datos antes de reintentar.'
      : e.estado === 400 ? e.message : 'No se pudo confirmar la operación. Sus datos se conservan; vuelva a intentarlo.'
  : 'No se pudo confirmar la operación. Sus datos se conservan; vuelva a intentarlo.';
const OPERACION = { ALTA_IDENTIDAD: 'Registro de identidad', INCORPORAR: 'Incorporación', ACTUALIZAR_VINCULO: 'Cambio de vínculo' } as const;

export function EstadoAcceso({ fila }: { fila: FilaPersonal }) {
  const e = ACCESO[fila.estadoAcceso];
  return <span className={`ct-acceso ${e.clase}`}><span aria-hidden="true" />{e.texto}
    {(fila.usuarios ?? fila.cuentas?.map(c => c.nombreUsuario))?.length ? <small>Usuario: {(fila.usuarios ?? fila.cuentas!.map(c => c.nombreUsuario)).join(', ')}</small> : null}</span>;
}

export function PersonalMiEmpresa({ datos, periodo, actualizar }: { datos: EquipoEmpresa; periodo: string; actualizar: () => void }) {
  const { sesion } = useSesionActual();
  const [buscar, setBuscar] = useState(''), [acceso, setAcceso] = useState('todos'), [pagina, setPagina] = useState(0);
  const [flujo, setFlujo] = useState<'incorporar' | 'vinculo' | 'acceso' | 'credencial' | null>(null), [fila, setFila] = useState<FilaPersonal | null>(null);
  const [mensaje, setMensaje] = useState('');
  const puede = datos.gestionarPersonal, accesos = datos.gestionarAccesos;
  const abrir = (p: FilaPersonal, f: typeof flujo) => { setMensaje(''); setFila(p); setFlujo(f); };
  const accionesFila = (p: FilaPersonal) => {
    if (p.personaId === sesion?.personaNaturalId) return <small>Su propio vínculo y acceso los gestiona la administración municipal.</small>;
    const cuenta = p.cuentas?.[0];
    return <span className="ct-acciones-fila">
      {puede && <Boton variante="terciario" onClick={() => abrir(p, 'vinculo')}>Gestionar vínculo</Boton>}
      {accesos && p.estadoAcceso === 'SIN_CUENTA' && p.activo && p.personaActiva && <Boton variante="secundario" icono="llave" onClick={() => abrir(p, 'acceso')}>Crear acceso</Boton>}
      {accesos && cuenta?.activo && cuenta.primerAcceso && <Boton variante="terciario" icono="llave" onClick={() => abrir(p, 'credencial')}>Reemitir contraseña</Boton>}
    </span>;
  };
  const normal = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const filas = datos.personal.filter(p => normal(nombreVisible(p.nombre)).includes(normal(buscar)) && (acceso === 'todos' || p.estadoAcceso === acceso));
  const total = Math.max(1, Math.ceil(filas.length / 10)), actual = Math.min(pagina, total - 1);
  const exito = (texto: string) => { setMensaje(texto); setFlujo(null); setFila(null); actualizar(); };

  return <section className="ct-personal" aria-labelledby="titulo-mi-personal">
    <div className="ct-seccion-titulo">
      <div><h3 id="titulo-mi-personal">Mi personal</h3>
        <p>{puede ? 'Incorpore personas, defina su función y cierre vínculos dentro del período autorizado.' : 'Consulta del personal vinculado en el período. La gestión requiere una autorización de la administración municipal.'}</p></div>
      {puede && <Boton variante="primario" icono="usuarios" onClick={() => { setMensaje(''); setFlujo('incorporar'); }}>Incorporar persona</Boton>}
    </div>
    {mensaje && <Notificacion>{mensaje}</Notificacion>}
    <BarraFiltros>
      <Busqueda etiqueta="Buscar en mi personal" valor={buscar} cambiar={v => { setBuscar(v); setPagina(0); }} placeholder="Nombre de la persona" />
      <label>Estado del acceso<select value={acceso} onChange={e => { setAcceso(e.target.value); setPagina(0); }}>
        <option value="todos">Todos</option><option value="SIN_CUENTA">Sin cuenta</option><option value="PRIMER_ACCESO">Primer acceso pendiente</option><option value="ACTIVA">Activa</option><option value="DESACTIVADA">Suspendida</option>
      </select></label>
    </BarraFiltros>
    {!filas.length
      ? <EstadoVacio titulo={datos.personal.length ? 'Sin personas para estos filtros' : 'Aún no hay personal vinculado en este período'}
          descripcion={puede && !datos.personal.length ? 'Use «Incorporar persona» para registrar a su primer trabajador.' : undefined} />
      : <TablaResponsiva etiqueta="Personal de mi empresa" registros={filas.slice(actual * 10, actual * 10 + 10)} clave={p => p.id} columnas={[
        { titulo: 'Persona', contenido: p => <><strong>{nombreVisible(p.nombre)}</strong><small>{p.funciones || 'Sin función registrada'}</small>{!p.personaActiva && <small>Identidad inactiva</small>}</> },
        { titulo: 'Vínculo', contenido: p => <>{periodoBolivia(p.fechaInicio, p.fechaFin)}<small className={p.activo ? 'ct-texto-exito' : undefined}>{p.activo ? 'Vigente' : 'Cerrado'}</small></> },
        { titulo: 'Cuenta y acceso', contenido: p => <EstadoAcceso fila={p} /> },
        ...(puede || accesos ? [{ titulo: 'Acciones', contenido: accionesFila }] : []),
      ]} />}
    <div className="ct-paginacion"><span>{filas.length} {filas.length === 1 ? 'vínculo' : 'vínculos'} · Página {actual + 1} de {total}</span>
      <div><Boton disabled={!actual} onClick={() => setPagina(actual - 1)}>Anterior</Boton><Boton disabled={actual + 1 >= total} onClick={() => setPagina(actual + 1)}>Siguiente</Boton></div></div>
    <p className="ct-nota">{accesos
      ? 'Puede crear cuentas con perfil operativo (Conductor) para su personal vinculado en este período. Otros perfiles y la suspensión de cuentas corresponden a la administración municipal.'
      : 'La creación de cuentas y la asignación de perfiles requieren una autorización de la administración municipal.'}</p>
    {puede && <details className="ct-acordeon"><summary>Historial de cambios del período</summary>
      {!datos.historial.length ? <p>Sin cambios registrados en este período.</p>
        : <ol>{datos.historial.map((h, i) => <li key={i}><strong>{OPERACION[h.operacion]} · {nombreVisible(h.persona)}</strong>
          <p>{fechaHoraBolivia(h.registradaEn)} · {h.actor}</p><p>{h.motivo}</p></li>)}</ol>}
    </details>}
    {flujo === 'incorporar' && <IncorporarPersona datos={datos} periodo={periodo} cerrar={() => setFlujo(null)} exito={exito} />}
    {flujo === 'vinculo' && fila && <GestionarVinculo fila={fila} datos={datos} periodo={periodo} cerrar={() => { setFlujo(null); setFila(null); }} exito={exito} />}
    {flujo === 'acceso' && fila && <CrearAccesoEmpresa fila={fila} datos={datos} periodo={periodo} cerrar={() => { setFlujo(null); setFila(null); }} exito={exito} />}
    {flujo === 'credencial' && fila?.cuentas?.[0] && <DialogoConfirmacion titulo="Reemitir contraseña temporal" ocupado={false} alCancelar={() => { setFlujo(null); setFila(null); actualizar(); }}>
      <p><strong>{nombreVisible(fila.nombre)}</strong> · {fila.cuentas[0].nombreUsuario}</p>
      <ReemitirCredencial usuario={fila.cuentas[0].nombreUsuario} reemitir={m => apiCuentas.reemitirEmpresa(periodo, fila.cuentas![0].id, m).then(r => r.contrasenaTemporal)} />
    </DialogoConfirmacion>}
  </section>;
}

/** V26: cuenta para personal propio, solo con perfil operativo. El servidor verifica período, empresa, vínculo y perfil. */
function CrearAccesoEmpresa({ fila, datos, periodo, cerrar, exito }: { fila: FilaPersonal; datos: EquipoEmpresa; periodo: string; cerrar: () => void; exito: (t: string) => void }) {
  const perfiles = datos.perfilesOperativos ?? [];
  const [correo, setCorreo] = useState(''), [rol, setRol] = useState(perfiles.length === 1 ? perfiles[0].id : ''), [motivo, setMotivo] = useState('');
  const [errores, setErrores] = useState<Record<string, string>>({}), [error, setError] = useState(''), [ocupado, setOcupado] = useState(false);
  const [creada, setCreada] = useState<CuentaCreada | null>(null);
  const solicitud = useRef<string | null>(null);
  async function crear(e: FormEvent) {
    e.preventDefault();
    const err: Record<string, string> = {};
    if (!correoValido(correo)) err.correo = 'Indique un correo electrónico válido.';
    if (!rol) err.rol = 'Seleccione el perfil de acceso.';
    if (!motivo.trim()) err.motivo = 'Indique el motivo.';
    setErrores(err); if (Object.keys(err).length) return;
    solicitud.current ??= crypto.randomUUID(); setOcupado(true); setError('');
    try { setCreada(await apiCuentas.crearEmpresa(periodo, { solicitudId: solicitud.current, personaId: fila.personaId, correo: correo.trim(), rolId: rol, motivo: motivo.trim() })); }
    catch (x) { setError(fallo(x)); if (x instanceof ErrorHttp && x.estado < 500) solicitud.current = null; }
    finally { setOcupado(false); }
  }
  const nombre = perfiles.find(p => p.id === rol)?.nombre;
  if (creada) return <DialogoConfirmacion titulo="Acceso creado" ocupado={false} alCancelar={() => exito(`Cuenta ${creada.nombreUsuario} creada para ${nombreVisible(fila.nombre)}.`)}>
    {creada.contrasenaTemporal ? <CredencialRevelada usuario={creada.nombreUsuario} contrasena={creada.contrasenaTemporal} />
      : <Notificacion tipo="aviso">La cuenta ya había sido creada. Si no conserva la contraseña temporal, reemítala.</Notificacion>}
    <div className="acciones-formulario"><Boton variante="primario" onClick={() => exito(`Cuenta ${creada.nombreUsuario} creada para ${nombreVisible(fila.nombre)}.`)}>Listo</Boton></div>
  </DialogoConfirmacion>;
  return <DialogoConfirmacion titulo="Crear acceso" ocupado={ocupado} alCancelar={cerrar}>
    <p><strong>{nombreVisible(fila.nombre)}</strong> · {fila.funciones || 'Sin función registrada'}</p>
    {error && <Notificacion tipo="error">{error}</Notificacion>}
    {!perfiles.length ? <Notificacion tipo="aviso">No hay un perfil operativo disponible. Solicítelo a la administración municipal.</Notificacion>
      : <form aria-label="Datos de la cuenta" onSubmit={e => void crear(e)} noValidate><fieldset disabled={ocupado}>
        <Campo etiqueta="Correo electrónico (será tu usuario de acceso)" obligatorio><input type="email" inputMode="email" autoComplete="off" maxLength={254} value={correo} onChange={e => { solicitud.current = null; setCorreo(e.target.value); }} aria-invalid={!!errores.correo} /></Campo>
        {errores.correo && <small className="ct-error-campo" role="alert">{errores.correo}</small>}
        {perfiles.length === 1 ? <p className="ct-nota">Perfil de acceso: <strong>{nombrePerfil({ nombre: nombre ?? '' })}</strong> (operativo, sin permisos administrativos).</p>
          : <Campo etiqueta="Perfil de acceso" obligatorio><select value={rol} onChange={e => { solicitud.current = null; setRol(e.target.value); }}><option value="">Seleccione</option>{perfiles.map(p => <option key={p.id} value={p.id}>{nombrePerfil(p)}</option>)}</select></Campo>}
        {errores.rol && <small className="ct-error-campo" role="alert">{errores.rol}</small>}
        <Campo etiqueta="Motivo" obligatorio><textarea rows={2} maxLength={4000} value={motivo} onChange={e => { solicitud.current = null; setMotivo(e.target.value); }} aria-invalid={!!errores.motivo} /></Campo>
        {errores.motivo && <small className="ct-error-campo" role="alert">{errores.motivo}</small>}
        <p className="ct-nota">El sistema generará una contraseña temporal que verá una sola vez; la persona deberá cambiarla al ingresar.</p>
        <div className="acciones-formulario"><Boton type="submit" variante="primario" ocupado={ocupado}>Crear usuario</Boton><Boton type="button" variante="terciario" onClick={cerrar}>Cancelar</Boton></div>
      </fieldset></form>}
  </DialogoConfirmacion>;
}

/** Documento → persona existente o nueva → vínculo y función, en una sola operación idempotente del servidor. */
function IncorporarPersona({ datos, periodo, cerrar, exito }: { datos: EquipoEmpresa; periodo: string; cerrar: () => void; exito: (t: string) => void }) {
  const [documento, setDocumento] = useState(''), [resultado, setResultado] = useState<PersonaEncontrada[] | null>(null);
  const [persona, setPersona] = useState<PersonaEncontrada | 'nueva' | null>(null);
  const [error, setError] = useState(''), [errores, setErrores] = useState<Record<string, string>>({}), [ocupado, setOcupado] = useState(false);
  const solicitud = useRef<IncorporacionEmpresa | null>(null);
  const { fechaInicio, fechaFin } = datos.contexto;

  async function consultar(e: FormEvent) {
    e.preventDefault(); const d = documento.trim();
    if (d.length < 4) { setErrores({ documento: 'Indique el documento de identidad completo.' }); return; }
    setErrores({}); setError(''); setOcupado(true); setPersona(null); solicitud.current = null;
    try { setResultado(await apiPersonal.buscarDocumento(periodo, d)); } catch (x) { setError(fallo(x)); } finally { setOcupado(false); }
  }
  async function incorporar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault(); if (ocupado || !persona) return;
    const f = new FormData(e.currentTarget), err: Record<string, string> = {};
    const funciones = f.getAll('funcion').map(String), inicio = String(f.get('inicio')), fin = String(f.get('fin')), motivo = String(f.get('motivo') ?? '').trim();
    let nueva: DatosPersona | undefined;
    if (persona === 'nueva') {
      nueva = { ci: documento.trim(), nombres: String(f.get('nombres') ?? '').trim(), apellidoPaterno: String(f.get('apellidoPaterno') ?? '').trim() || null,
        apellidoMaterno: String(f.get('apellidoMaterno') ?? '').trim() || null, telefono: String(f.get('telefono') ?? '').trim() || null };
      if (!nueva.nombres) err.nombres = 'Indique los nombres de la persona.';
    }
    if (!inicio || inicio < fechaInicio || inicio > fechaFin) err.inicio = `Debe estar entre ${fechaInicio} y ${fechaFin}.`;
    if (!fin || fin < inicio || fin > fechaFin) err.fin = `Debe ser posterior al inicio y no superar ${fechaFin}.`;
    if (!funciones.length) err.funciones = 'Seleccione al menos una función operativa.';
    if (!motivo) err.motivo = 'Indique el motivo de la incorporación.';
    setErrores(err); if (Object.keys(err).length) return;
    // La misma solicitud se reutiliza solo para reintentar un resultado incierto (red/5xx), nunca con datos distintos.
    const datosSolicitud: IncorporacionEmpresa = { solicitudId: solicitud.current?.solicitudId ?? crypto.randomUUID(), ...(nueva ? { persona: nueva } : { personaId: (persona as PersonaEncontrada).id }),
      fechaInicio: inicio, fechaFin: fin, funcionOperativaIds: funciones, motivo };
    if (solicitud.current && JSON.stringify({ ...solicitud.current, solicitudId: '' }) !== JSON.stringify({ ...datosSolicitud, solicitudId: '' })) datosSolicitud.solicitudId = crypto.randomUUID();
    solicitud.current = datosSolicitud;
    setOcupado(true); setError('');
    try { await apiPersonal.incorporarEmpresa(periodo, datosSolicitud); exito(`${nueva ? nueva.nombres : nombreVisible((persona as PersonaEncontrada).nombre)} quedó incorporada a su empresa. No se creó ninguna cuenta de acceso.`); }
    catch (x) { setError(fallo(x)); if (x instanceof ErrorHttp && x.estado < 500) solicitud.current = null; }
    finally { setOcupado(false); }
  }
  const campoError = (k: string) => errores[k] ? <small className="ct-error-campo" role="alert" id={`err-${k}`}>{errores[k]}</small> : null;

  return <DialogoConfirmacion titulo="Incorporar persona" ocupado={ocupado} alCancelar={cerrar}>
    <ol className="ct-pasos"><li aria-current={!persona ? 'step' : undefined}>Identificar persona</li><li aria-current={persona ? 'step' : undefined}>Vínculo y función</li></ol>
    {error && <Notificacion tipo="error">{error}</Notificacion>}
    <form className="ct-form-documento" onSubmit={consultar} noValidate>
      <Campo etiqueta="Documento de identidad" obligatorio ayuda="Escriba el documento completo. Por privacidad no se busca por nombre.">
        <input value={documento} autoComplete="off" aria-invalid={!!errores.documento} aria-describedby={errores.documento ? 'err-documento' : undefined}
          onChange={e => { setDocumento(e.target.value); setResultado(null); setPersona(null); }} />
      </Campo>{campoError('documento')}
      <Boton type="submit" ocupado={ocupado && !persona}>Buscar</Boton>
    </form>
    {resultado && !persona && (resultado.length
      ? <ul className="ct-resultados-personas">{resultado.map(p => <li key={p.id}><div><strong>{nombreVisible(p.nombre)}</strong>
          <small>Documento {p.documentoParcial} · {p.activo ? 'Identidad activa' : 'Identidad inactiva'}</small>
          {p.yaIncorporada && <small>Ya tiene un vínculo vigente en su empresa en este período.</small>}</div>
          <Boton variante="primario" disabled={!p.activo || p.yaIncorporada} onClick={() => setPersona(p)}>Continuar</Boton></li>)}</ul>
      : <div className="ct-vacio-compacto"><p>No existe una persona registrada con ese documento.</p><Boton variante="primario" onClick={() => setPersona('nueva')}>Registrar nueva persona</Boton></div>)}
    {persona && <form aria-label="Datos de incorporación" onSubmit={incorporar} noValidate>
      <fieldset disabled={ocupado}>
        {persona === 'nueva'
          ? <><h5 className="ct-subtitulo">Nueva persona · Documento {documento.trim()}</h5>
            <div className="campos-rejilla">
              <Campo etiqueta="Nombres" obligatorio><input name="nombres" aria-invalid={!!errores.nombres} /></Campo>
              <Campo etiqueta="Apellido paterno"><input name="apellidoPaterno" /></Campo>
              <Campo etiqueta="Apellido materno"><input name="apellidoMaterno" /></Campo>
              <Campo etiqueta="Teléfono"><input name="telefono" inputMode="tel" /></Campo>
            </div>{campoError('nombres')}</>
          : <h5 className="ct-subtitulo">{nombreVisible(persona.nombre)}</h5>}
        <div className="campos-rejilla">
          <Campo etiqueta="Inicio del vínculo" obligatorio><input type="date" name="inicio" min={fechaInicio} max={fechaFin} defaultValue={fechaInicio} aria-invalid={!!errores.inicio} /></Campo>
          <Campo etiqueta="Fin del vínculo" obligatorio ayuda={`Hasta ${fechaFin} como máximo.`}><input type="date" name="fin" min={fechaInicio} max={fechaFin} defaultValue={fechaFin} aria-invalid={!!errores.fin} /></Campo>
        </div>{campoError('inicio')}{campoError('fin')}
        <fieldset className="grupo-casillas"><legend>Función operativa</legend>
          {datos.funciones.map(f => <label className="casilla" key={f.id}><input type="checkbox" name="funcion" value={f.id} />{f.nombre}</label>)}
        </fieldset>{campoError('funciones')}
        <Campo etiqueta="Motivo" obligatorio><textarea name="motivo" maxLength={4000} rows={2} aria-invalid={!!errores.motivo} /></Campo>{campoError('motivo')}
        <p className="ct-nota">La función describe la tarea operativa; no concede permisos de acceso.</p>
        <div className="acciones-formulario"><Boton type="submit" variante="primario" ocupado={ocupado}>Incorporar</Boton>
          <Boton type="button" variante="terciario" onClick={() => setPersona(null)}>Volver</Boton></div>
      </fieldset>
    </form>}
  </DialogoConfirmacion>;
}

/** Cierre o ajuste del fin/estado de un vínculo de la empresa; inicio y funciones se conservan (historia). */
function GestionarVinculo({ fila, datos, periodo, cerrar, exito }: { fila: FilaPersonal; datos: EquipoEmpresa; periodo: string; cerrar: () => void; exito: (t: string) => void }) {
  const [error, setError] = useState(''), [errores, setErrores] = useState<Record<string, string>>({}), [ocupado, setOcupado] = useState(false);
  const solicitud = useRef<CierreVinculoEmpresa | null>(null);
  async function guardar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault(); if (ocupado) return;
    const f = new FormData(e.currentTarget), fin = String(f.get('fin')), motivo = String(f.get('motivo') ?? '').trim(), err: Record<string, string> = {};
    if (!fin || fin < fila.fechaInicio || fin > datos.contexto.fechaFin) err.fin = `Debe estar entre ${fechaBolivia(fila.fechaInicio)} y ${fechaBolivia(datos.contexto.fechaFin)}.`;
    if (!motivo) err.motivo = 'Indique el motivo del cambio.';
    setErrores(err); if (Object.keys(err).length) return;
    const nueva = { fechaFin: fin, activo: f.has('activo'), motivo };
    if (!solicitud.current || JSON.stringify({ ...solicitud.current, solicitudId: '' }) !== JSON.stringify({ solicitudId: '', ...nueva })) solicitud.current = { solicitudId: crypto.randomUUID(), ...nueva };
    setOcupado(true); setError('');
    try { await apiPersonal.actualizarVinculoEmpresa(periodo, fila.id, solicitud.current); exito(`Vínculo de ${nombreVisible(fila.nombre)} actualizado; su historia se conserva.`); }
    catch (x) { setError(fallo(x)); if (x instanceof ErrorHttp && x.estado < 500) solicitud.current = null; }
    finally { setOcupado(false); }
  }
  return <DialogoConfirmacion titulo="Gestionar vínculo" ocupado={ocupado} alCancelar={cerrar}>
    {error && <Notificacion tipo="error">{error}</Notificacion>}
    <p><strong>{nombreVisible(fila.nombre)}</strong> · {fila.funciones || 'Sin función registrada'}<br />Vínculo desde {fechaBolivia(fila.fechaInicio)}</p>
    <form aria-label="Cambio de vínculo" onSubmit={guardar} noValidate><fieldset disabled={ocupado}>
      <Campo etiqueta="Fin del vínculo" obligatorio ayuda="Para cambiar la función, cierre este vínculo e incorpore nuevamente a la persona.">
        <input type="date" name="fin" min={fila.fechaInicio} max={datos.contexto.fechaFin} defaultValue={fila.fechaFin ?? datos.contexto.fechaFin} aria-invalid={!!errores.fin} />
      </Campo>{errores.fin && <small className="ct-error-campo" role="alert">{errores.fin}</small>}
      <label className="casilla"><input type="checkbox" name="activo" defaultChecked={fila.activo} />Vínculo vigente</label>
      <Campo etiqueta="Motivo" obligatorio><textarea name="motivo" maxLength={4000} rows={2} aria-invalid={!!errores.motivo} /></Campo>
      {errores.motivo && <small className="ct-error-campo" role="alert">{errores.motivo}</small>}
      <div className="acciones-formulario"><Boton type="submit" variante="primario" ocupado={ocupado}>Guardar cambios</Boton>
        <Boton type="button" variante="terciario" onClick={cerrar}>Cancelar</Boton></div>
    </fieldset></form>
  </DialogoConfirmacion>;
}
