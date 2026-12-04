import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { LineaTiempo } from '../../../shared/ui/LineaTiempo';
import { AccionReporte } from '../../historial/componentes/AccionReporte';
import { DirectorioJornadas } from '../../historial/componentes/DirectorioJornadas';
import { Link, useSearchParams } from 'react-router-dom';
import { useSesionActual } from '../../administracion/identidad/aplicacion/contextoAutenticacion';
import { actuacionesApi, ErrorActuacion, type ExpedienteCorrectivo, type HistoriaCorrectiva } from '../api/actuaciones';
import type { JornadaTrayectoria } from '../../monitoreo/trayectorias/api/trayectorias';
import type { ContextoFiscal } from '../../fiscalizacion/api/fiscalizacion';
import { Contexto as ContextoFiscalizacion } from '../../fiscalizacion/paginas/PaginaFiscalizacion';
import { SeleccionBuscable } from '../../../shared/ui/SeleccionBuscable';
import { fechaHoraBolivia } from '../../../shared/ui/fecha';
import { EncabezadoPagina } from '../../../shared/ui/Institucional';

export function PaginaCorrectivas() {
  const { sesion, cerrar } = useSesionActual(); const [busqueda, setBusqueda] = useSearchParams();
  const [sinDirectorio, setSinDirectorio] = useState(false);
  const jornada = busqueda.get('jornada') ?? '';
  const abrir = (id: string) => setBusqueda(p => { const n = new URLSearchParams(p); n.set('jornada', id); return n; });
  const volver = () => setBusqueda(p => { const n = new URLSearchParams(p); n.delete('jornada'); return n; });
  const sinPermiso = useCallback(() => setSinDirectorio(true), []);
  return <main className="pagina pagina-amplia">
    {jornada && sesion && <button type="button" className="boton-enlace ct-volver" onClick={volver}>← Volver al directorio</button>}
    <EncabezadoPagina seccion={jornada ? 'Expediente correctivo' : 'Fiscalización municipal'} titulo="Incidencias y acciones correctivas"
      descripcion="La atención de la empresa y la verificación municipal son actuaciones distintas; no hay sanciones automáticas." />
    {!sesion ? <Link to="/acceso">Autentíquese para continuar.</Link>
      : jornada ? <Expediente key={`${sesion.tokenAcceso}:${jornada}`} token={sesion.tokenAcceso} jornada={jornada} vencer={cerrar} />
      : sinDirectorio ? <Seleccion key={sesion.tokenAcceso} token={sesion.tokenAcceso} inicial="" vencer={cerrar} />
      : <DirectorioJornadas modo="correctivas" abrir={abrir} alNoAutorizado={sinPermiso} />}
  </main>;
}
/** Línea de tiempo de una acción: incidencia (si es su origen) → solicitud municipal → respuestas de la empresa → verificaciones. */
function LineaAccion({ h, incidencias }: { h: HistoriaCorrectiva; incidencias: ExpedienteCorrectivo['incidencias'] }) {
  const origen = h.accion.incidenciaId ? incidencias.find(i => i.id === h.accion.incidenciaId) : undefined;
  return <LineaTiempo eventos={[
    ...(origen ? [{ instante: origen.ocurridaEn, titulo: 'Incidencia registrada', detalle: origen.descripcion.slice(0, 120), tipo: 'incidencia' as const }] : []),
    { instante: h.accion.creadaEn, titulo: 'Solicitud municipal', detalle: h.accion.descripcion.slice(0, 120), tipo: 'municipal' },
    ...h.respuestas.map(r => ({ instante: r.registradaEn, titulo: 'Respuesta de la empresa', detalle: r.descripcion.slice(0, 120), tipo: 'empresa' as const })),
    ...h.verificaciones.map(v => ({ instante: v.registradaEn, titulo: `Verificación municipal: ${v.resultado}`, tipo: 'municipal' as const })),
  ]} />;
}
function Seleccion({ token, inicial, vencer }: { token: string; inicial: string; vencer: (s?: string) => void }) {
  const [jornadas, setJornadas] = useState<JornadaTrayectoria[]>([]), [desde, setDesde] = useState(0), [siguiente, setSiguiente] = useState<number | null>(null);
  const [id, setId] = useState(inicial), [error, setError] = useState(''), [cargando, setCargando] = useState(false);
  useEffect(() => {
    const abort = new AbortController(); setCargando(true); setError('');
    actuacionesApi.jornadas(token, desde, abort.signal).then(r => { if (!abort.signal.aborted) { setJornadas(r.jornadas); setSiguiente(r.siguiente); } })
      .catch(e => { if (!abort.signal.aborted) { setJornadas([]); setId(''); setError((e as Error).message); if (e instanceof ErrorActuacion && e.estado === 401) vencer('Sesión vencida.'); } })
      .finally(() => { if (!abort.signal.aborted) setCargando(false); });
    return () => abort.abort();
  }, [token, desde, vencer]);
  return <><p role="alert">{error}</p>{cargando && <p role="status">Cargando jornadas autorizadas…</p>}
    {!cargando && !jornadas.length && <p>Sin jornadas disponibles en esta página.</p>}
    <SeleccionBuscable etiqueta="Jornada" valor={id} cambiar={setId} disabled={cargando}
      opciones={jornadas.map(j=>({id:j.jornadaId,nombre:`${j.nombreRuta} - ${fechaHoraBolivia(j.inicioProgramado)}`,detalle:j.empresaOperadora}))} />
    <button disabled={desde === 0 || cargando} onClick={() => setDesde(Math.max(0, desde - 50))}>Anterior</button>
    <button disabled={siguiente === null || cargando} onClick={() => siguiente !== null && setDesde(siguiente)}>Siguiente</button>
    {id && <Expediente key={`${token}:${id}`} token={token} jornada={id} vencer={vencer} />}</>;
}
function Expediente({ token, jornada, vencer }: { token: string; jornada: string; vencer: (s?: string) => void }) {
  const [datos, setDatos] = useState<ExpedienteCorrectivo | null>(null), [revision, setRevision] = useState(0), [error, setError] = useState('');
  const [ocupado, setOcupado] = useState(false), [aviso, setAviso] = useState('');
  const vida = useRef<AbortController | null>(null);
  useEffect(() => { const a = new AbortController(); vida.current = a; return () => a.abort(); }, []);
  function fallo(e: unknown) {
    setError(e instanceof Error ? e.message : 'Operación no confirmada.');
    if (e instanceof ErrorActuacion && e.estado === 401) vencer('Sesión vencida.');
    if (e instanceof ErrorActuacion && e.estado === 403) setDatos(null);
  }
  useEffect(() => {
    const a = new AbortController();
    actuacionesApi.expediente(token, jornada, a.signal).then(d => { if (!a.signal.aborted) setDatos(d); })
      .catch(e => { if (!a.signal.aborted) fallo(e); });
    return () => a.abort();
  // La instancia está aislada por jornada/token; revisar no cambia identidad.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [revision, token, jornada]);
  async function guardar(accion: string | null, cuerpo: unknown): Promise<boolean> {
    if (ocupado || !vida.current || vida.current.signal.aborted) return false;
    setOcupado(true); setError(''); setAviso('');
    try {
      if (accion === null) await actuacionesApi.crear(token, jornada, cuerpo, vida.current.signal);
      else await actuacionesApi.verificar(token, accion, cuerpo, vida.current.signal);
      if (vida.current.signal.aborted) return false;
      setAviso('Registro confirmado por el servidor; historial anterior conservado.'); setRevision(n => n + 1); return true;
    } catch (e) {
      if (!vida.current.signal.aborted) {
        fallo(e);
        // 400/409 son rechazos definitivos: se liberan los datos para corregirlos. Solo un resultado incierto (red, 5xx) conserva la solicitud.
        if (e instanceof ErrorActuacion && (e.estado === 400 || e.estado === 409)) throw e;
      }
      return false;
    }
    finally { if (!vida.current.signal.aborted) setOcupado(false); }
  }
  return <section className="ct-expediente"><p role="alert">{error}</p><p role="status">{aviso}</p>
    <div className="ct-acciones-detalle"><button type="button" className="boton boton-secundario" disabled={ocupado} onClick={() => { setError(''); setRevision(n => n + 1); }}>Actualizar expediente</button>{datos&&<AccionReporte tipo="CORRECTIVAS" servicio={jornada} inicio={datos.contexto.jornada.inicioProgramado}/>}</div>
    {!datos ? <p>Expediente no disponible o cargando.</p> : <>
      <ContextoFiscalizacion datos={datos.contexto} /><p>{datos.limitaciones}</p>
      <p><Link to={`/fiscalizacion?jornada=${jornada}`}>Inspecciones y fiscalización</Link> · <Link to={`/trayectorias?jornada=${jornada}`}>Trayectoria GPS (permiso independiente)</Link></p>
      <h2>Incidencias operativas</h2>{!datos.incidencias.length && <p>Sin incidencias registradas; no se infiere cumplimiento.</p>}
      {datos.incidencias.map(i => <article key={i.id} data-incidencia-id={i.id}><h3>Incidencia del {fechaHoraBolivia(i.ocurridaEn)} <span className="ct-chip">No georreferenciada</span></h3><p>{i.descripcion}</p>
        <p>Hecho declarado: {fechaHoraBolivia(i.ocurridaEn)}; recepción: {fechaHoraBolivia(i.registradaEn)}.</p>
        <p>Lugar declarado: {i.lugarDescripcion || 'No informado'}. Soporte declarado: {i.evidenciaDeclarada || 'No informado'}.</p></article>)}
      {datos.puedeSolicitar && <Solicitud key={jornada} datos={datos} ocupado={ocupado} guardar={c => guardar(null, c)} />}
      <h2>Historial correctivo</h2>{!datos.acciones.length && <p>Sin acciones; una incidencia no genera una acción automáticamente.</p>}
      {datos.acciones.map(h => <article key={h.accion.id} data-accion-id={h.accion.id} data-solicitante={h.accion.usuarioId}><h3>Solicitud del {fechaHoraBolivia(h.accion.creadaEn)}</h3><p>{h.accion.descripcion}</p>
        <p>Origen: {h.accion.incidenciaId ? 'Incidencia registrada' : h.accion.inspeccionId ? 'Inspección de campo' : 'Determinación de fiscalización'}.</p>
        <LineaAccion h={h} incidencias={datos.incidencias} />
        <details><summary>Contexto conservado al solicitar</summary><ContextoHistorico json={h.accion.antecedentes} /></details>
        {!h.respuestas.length && <p>Sin atención empresarial disponible. Se requiere una respuesta autorizada antes de verificar.</p>}
        {h.respuestas.map(r => <section key={r.id} data-respuesta-id={r.id} data-autor={r.usuarioId}><h4>Atención empresarial</h4><p>{r.descripcion}</p><p>{r.evidenciaDeclarada}</p>
          <p>Comunicación {fechaHoraBolivia(r.comunicadaEn)} · recepción {fechaHoraBolivia(r.registradaEn)}</p>
          <p>Evidencias históricas referenciadas: {r.evidenciasReferenciadas.length}</p></section>)}
        {h.verificaciones.map(v => <section key={v.id} data-verificacion-id={v.id} data-respuesta-evaluada={v.respuestaId} data-autor={v.usuarioId}><h4>Verificación humana: {v.resultado}</h4><p>{v.observaciones}</p>
          <p>Registrada {fechaHoraBolivia(v.registradaEn)} · referencia de aprobación {v.referenciaAprobacion}</p>
          {v.inspeccionId && <p>Con inspección de soporte vinculada.</p>}</section>)}
        {datos.puedeVerificar && <Verificar key={h.accion.id} historia={h} datos={datos} ocupado={ocupado} guardar={c => guardar(h.accion.id, c)} />}
      </article>)}
      <p>La atención empresarial requiere autorización específica para el período; no sustituye la verificación municipal.</p>
    </>}
  </section>;
}
function ContextoHistorico({ json }: { json: string }) {
  try { return <ContextoFiscalizacion datos={JSON.parse(json) as ContextoFiscal} />; }
  catch { return <p>Contexto no disponible en esta presentación; no se reemplaza.</p>; }
}
function Solicitud({ datos, ocupado, guardar }: { datos: ExpedienteCorrectivo; ocupado: boolean; guardar: (c: unknown) => Promise<boolean> }) {
  const [pendiente, setPendiente] = useState<object | null>(null);
  async function enviar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault(); const form = e.currentTarget, f = new FormData(form);
    const [tipo, id] = String(f.get('origen')).split(':');
    const c = pendiente ?? { solicitudId: crypto.randomUUID(), incidenciaId: tipo === 'incidencia' ? id : null,
      inspeccionId: tipo === 'inspeccion' ? id : null, fiscalizacionId: tipo === 'fiscalizacion' ? id : null, descripcion: f.get('descripcion') };
    setPendiente(c);
    try { if (await guardar(c)) { setPendiente(null); form.reset(); } }
    catch { setPendiente(null); } // Rechazo definitivo (400/409): permite corregir datos.
  }
  const hayOrigen = datos.incidencias.length + datos.inspecciones.length + (datos.fiscalizacion ? 1 : 0) > 0;
  return <form onSubmit={enviar}><h2>Solicitar corrección municipal</h2><fieldset disabled={ocupado || !!pendiente || !hayOrigen}>
    <label>Antecedente<select required name="origen" defaultValue=""><option value="">Seleccione</option>
      {datos.incidencias.map(i => <option key={i.id} value={`incidencia:${i.id}`}>Incidencia {fechaHoraBolivia(i.ocurridaEn)} · {i.descripcion.slice(0, 80)}</option>)}
      {datos.inspecciones.map(i => <option key={i.id} value={`inspeccion:${i.id}`}>Inspección {fechaHoraBolivia(i.realizadaEn)} · {i.observaciones.slice(0, 80)}</option>)}
      {datos.fiscalizacion && <option value={`fiscalizacion:${datos.fiscalizacion.id}`}>Fiscalización {datos.fiscalizacion.resultado.nombre}</option>}
    </select></label><label>Corrección requerida<textarea name="descripcion" required maxLength={20000} /></label>
  </fieldset><button disabled={ocupado || !hayOrigen}>{pendiente ? 'Reintentar misma solicitud' : 'Registrar solicitud'}</button>
    {pendiente && <p>Datos fijados para reintento idempotente. Actualice el historial ante una respuesta incierta; no genere otra solicitud equivalente.</p>}
    {!hayOrigen && <p>Registre primero un antecedente válido; no se crean actuaciones sin origen.</p>}</form>;
}
function Verificar({ historia, datos, ocupado, guardar }: { historia: HistoriaCorrectiva; datos: ExpedienteCorrectivo; ocupado: boolean; guardar: (c: unknown) => Promise<boolean> }) {
  const [pendiente, setPendiente] = useState<object | null>(null), [resultado, setResultado] = useState('');
  const respuestas = historia.respuestas.filter(r => !historia.verificaciones.some(v => v.respuestaId === r.id));
  const categoria = datos.resultados.find(c => c.id === resultado);
  if (!respuestas.length) return null;
  if (!datos.resultados.length) return <p>Verificación bloqueada: catálogo de resultados aprobado pendiente.</p>;
  async function enviar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault(); const form = e.currentTarget, f = new FormData(form);
    const c = pendiente ?? { solicitudId: crypto.randomUUID(), respuestaId: f.get('respuesta'), resultadoId: f.get('resultado'),
      observaciones: f.get('observaciones'), inspeccionId: f.get('inspeccion') || null };
    setPendiente(c);
    try { if (await guardar(c)) { setPendiente(null); setResultado(''); form.reset(); } }
    catch { setPendiente(null); }
  }
  return <form onSubmit={enviar}><h4>Registrar verificación municipal</h4><fieldset disabled={ocupado || !!pendiente}>
    <label>Atención a evaluar<select required name="respuesta" defaultValue=""><option value="">Seleccione</option>{respuestas.map(r => <option key={r.id} value={r.id}>{fechaHoraBolivia(r.comunicadaEn)} · {r.descripcion.slice(0, 80)}</option>)}</select></label>
    <label>Resultado aprobado<select required name="resultado" value={resultado} onChange={e => setResultado(e.target.value)}><option value="">Seleccione</option>{datos.resultados.map(c => <option key={c.id} value={c.id}>{c.nombre}</option>)}</select></label>
    {categoria && <p>Referencia de política: {categoria.referenciaAprobacion}</p>}
    <label>Observaciones<textarea name="observaciones" required={categoria?.observacionesObligatorias} maxLength={20000} /></label>
    <label>Inspección de soporte<select name="inspeccion" defaultValue=""><option value="">Sin referencia adicional</option>{datos.inspecciones.map(i => <option key={i.id} value={i.id}>{fechaHoraBolivia(i.realizadaEn)} · {i.observaciones.slice(0, 60)}</option>)}</select></label>
    <label><input type="checkbox" required />Confirmo la evaluación humana; no constituye sanción ni cierre automático.</label>
  </fieldset><button disabled={ocupado}>{pendiente ? 'Reintentar misma verificación' : 'Registrar verificación'}</button></form>;
}
