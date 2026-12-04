import { Icono } from '../../../shared/ui/Icono';
import { fechaFlexible, fechaHoraBolivia, periodoBolivia } from '../../../shared/ui/fecha';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { useSesionActual } from '../../administracion/identidad/aplicacion/contextoAutenticacion';
import { correctivasEmpresaApi, type ResumenEmpresa, type DetalleEmpresa, type SoporteEmpresa } from '../api/correctivasEmpresa';
import { ErrorActuacion } from '../api/actuaciones';
import { EncabezadoPagina } from '../../../shared/ui/Institucional';

export function PaginaCorrectivasEmpresa() {
  const { sesion, cerrar } = useSesionActual();
  return <main className="pagina pagina-amplia">
    <EncabezadoPagina seccion="Mi empresa" titulo="Atención empresarial de acciones correctivas" descripcion="Solicitudes municipales de los períodos concedidos: registre la respuesta y su respaldo." />
    {sesion ? <Seleccion key={sesion.tokenAcceso} token={sesion.tokenAcceso} vencer={cerrar} /> : <Link to="/acceso">Inicie sesión.</Link>}
  </main>;
}
function Seleccion({ token, vencer }: { token: string; vencer: (m?: string) => void }) {
  const [acciones, setAcciones] = useState<ResumenEmpresa[]>([]), [desde, setDesde] = useState(0), [siguiente, setSiguiente] = useState<number | null>(null);
  const [seleccion, setSeleccion] = useState(''), [error, setError] = useState(''), [cargando, setCargando] = useState(true), [revision, setRevision] = useState(0);
  useEffect(() => {
    const a = new AbortController(); setCargando(true); setError(''); setAcciones([]); setSeleccion('');
    correctivasEmpresaApi.listar(token, desde, a.signal).then(r => { if (!a.signal.aborted) { setAcciones(r.acciones); setSiguiente(r.siguiente); } })
      .catch(e => { if (!a.signal.aborted) { setError(e instanceof Error ? e.message : 'Consulta no disponible.'); if (e instanceof ErrorActuacion && e.estado === 401) vencer('Sesión vencida.'); } })
      .finally(() => { if (!a.signal.aborted) setCargando(false); });
    return () => a.abort();
  }, [token, desde, revision, vencer]);
  return <div className="ct-maestro" data-detalle={seleccion ? 'abierto' : undefined}><div><p role="alert">{error}</p>{cargando && <p role="status">Consultando acciones autorizadas…</p>}
    {!cargando && !error && !acciones.length && <p>No hay acciones disponibles en los periodos expresamente concedidos.</p>}
    <div className="ct-acciones-detalle"><button className="boton boton-secundario" disabled={cargando} onClick={() => setRevision(n => n + 1)}>Actualizar acceso y acciones</button></div>
    {/* Directorio único de solicitudes recibidas (sin selector redundante): la fila abre el detalle junto a la lista. */}
    {!!acciones.length && <div className="ct-tabla-contenedor"><table className="ct-tabla-compacta ct-tabla-evidencia" aria-label="Solicitudes correctivas recibidas">
      <thead><tr><th scope="col">Recibida</th><th scope="col">Solicitud</th><th scope="col">Jornada</th><th scope="col"><span className="visualmente-oculto">Acción</span></th></tr></thead>
      <tbody>{acciones.map(a => <tr key={a.id} data-fila="" data-accion={a.id} aria-selected={a.id === seleccion} onClick={e => { if (!(e.target as HTMLElement).closest('button')) setSeleccion(a.id); }}>
        <td data-etiqueta="Recibida" className="ct-mono">{fechaHoraBolivia(a.creadaEn)}</td>
        <td data-etiqueta="Solicitud">{a.descripcion}<br /><span className="ct-suave">{a.razonSocial}</span></td>
        <td data-etiqueta="Jornada" className="ct-mono">{fechaHoraBolivia(a.inicioProgramado)}</td>
        <td><button type="button" className="boton-tabla" aria-pressed={a.id === seleccion} onClick={() => setSeleccion(a.id)}>Abrir</button></td></tr>)}</tbody></table></div>}
    <div className="ct-paginacion"><button disabled={cargando || desde === 0} onClick={() => setDesde(Math.max(0, desde - 50))}>Anterior</button>
    <button disabled={cargando || siguiente === null} onClick={() => siguiente !== null && setDesde(siguiente)}>Siguiente</button></div></div>
    {seleccion && <div className="ct-detalle-panel ct-detalle-simple" aria-label="Solicitud seleccionada" role="region"><button type="button" className="boton-icono ct-detalle-cerrar" aria-label="Cerrar detalle" onClick={() => setSeleccion('')}><Icono nombre="cerrar" /></button>
      <Detalle key={`${token}:${seleccion}`} token={token} id={seleccion} vencer={vencer} /></div>}</div>;
}
function Detalle({ token, id, vencer }: { token: string; id: string; vencer: (m?: string) => void }) {
  const [datos, setDatos] = useState<DetalleEmpresa | null>(null), [revision, setRevision] = useState(0), [error, setError] = useState('');
  const [ocupado, setOcupado] = useState(false), [aviso, setAviso] = useState('');
  const peticiones = useRef(new Set<AbortController>());
  useEffect(() => () => { peticiones.current.forEach(a => a.abort()); peticiones.current.clear(); }, []);
  function fallo(e: unknown) {
    setError(e instanceof Error ? e.message : 'Operación no confirmada.');
    if (e instanceof ErrorActuacion && (e.estado === 401 || e.estado === 403)) setDatos(null);
    if (e instanceof ErrorActuacion && e.estado === 401) vencer('Sesión vencida.');
  }
  useEffect(() => {
    const a = new AbortController();
    correctivasEmpresaApi.detalle(token, id, a.signal).then(d => { if (!a.signal.aborted) setDatos(d); })
      .catch(e => { if (!a.signal.aborted) fallo(e); });
    return () => a.abort();
  // Instancia aislada por token/acción; sin identidad obtenida de parámetros.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token, id, revision]);
  async function responder(cuerpo: unknown): Promise<boolean> {
    if (ocupado) return false;
    const a = new AbortController(); peticiones.current.add(a); setOcupado(true); setError(''); setAviso('');
    try {
      await correctivasEmpresaApi.responder(token, id, cuerpo, a.signal);
      if (a.signal.aborted) return false;
      setAviso('Respuesta registrada. No equivale a verificación municipal.'); setRevision(n => n + 1); return true;
    } catch (e) {
      // 400/409 son rechazos definitivos: se liberan los datos para corregirlos. Solo un resultado incierto (red, 5xx) conserva la solicitud.
      if (!a.signal.aborted) { fallo(e); if (e instanceof ErrorActuacion && (e.estado === 400 || e.estado === 409)) throw e; }
      return false;
    } finally { peticiones.current.delete(a); if (!a.signal.aborted) setOcupado(false); }
  }
  async function descargar(e: SoporteEmpresa) {
    const a = new AbortController(); peticiones.current.add(a);
    try { await correctivasEmpresaApi.descargar(token, id, e, a.signal); }
    catch (errorDescarga) { if (!a.signal.aborted) fallo(errorDescarga); }
    finally { peticiones.current.delete(a); }
  }
  return <section><p role="alert">{error}</p><p role="status">{aviso}</p>
    <button disabled={ocupado} onClick={() => { setError(''); setRevision(n => n + 1); }}>Actualizar historial</button>
    {!datos ? <p>Detalle no disponible o cargando.</p> : <>
      <h2>Solicitud municipal</h2><p>{datos.solicitud.descripcion}</p>
      <dl className="ct-detalle-lista">
        <dt>Solicitada</dt><dd>{fechaHoraBolivia(datos.solicitud.creadaEn)}</dd>
        <dt>Empresa</dt><dd>{datos.contexto.empresa.razonSocial}</dd>
        <dt>Período</dt><dd>{periodoBolivia(datos.contexto.periodo.fechaInicio, datos.contexto.periodo.fechaFin)}</dd>
        <dt>Jornada</dt><dd>{fechaHoraBolivia(datos.contexto.jornada.inicioProgramado)}{datos.contexto.jornada.finProgramado ? ` – ${fechaHoraBolivia(datos.contexto.jornada.finProgramado)}` : ''}</dd>
        <dt>Ruta</dt><dd>{datos.contexto.ruta.codigo} · {datos.contexto.ruta.nombre} · versión histórica {datos.contexto.rutaVersion.numeroVersion}</dd>
      </dl>
      <h3>Antecedente compartido</h3><p>{datos.antecedente.tipo.toLowerCase().replaceAll('_',' ')} · {fechaFlexible(datos.antecedente.fecha)}</p><p>{datos.antecedente.descripcion}</p>
      <h3>Soporte histórico disponible</h3>{!datos.evidenciasDisponibles.length && <p>Sin archivos compartidos por el antecedente.</p>}
      {datos.evidenciasDisponibles.map(e => <article key={e.id}><p>{e.nombreOriginal} · {e.descripcion} · procedencia: {e.origen}</p>
        <p>Captura declarada {e.capturadaEn ? fechaHoraBolivia(e.capturadaEn) : 'No disponible'} · incorporación {fechaHoraBolivia(e.incorporadaEn)}</p>
        <details className="ct-avanzado"><summary>Integridad del archivo</summary><p className="ct-mono">SHA-256 {e.sha256}</p></details>
        <button data-evidencia={e.id} onClick={() => descargar(e)}>Descargar {e.nombreOriginal}</button></article>)}
      <h3>Atenciones anteriores</h3>{!datos.respuestas.length && <p>Sin respuesta empresarial registrada.</p>}
      {datos.respuestas.map((r, i) => <article key={r.id} data-respuesta={r.id} data-autor={r.usuarioId}><h4>Respuesta {i + 1}</h4><p>{r.descripcion}</p><p>{r.evidenciaDeclarada}</p>
        <p>Comunicada {fechaHoraBolivia(r.comunicadaEn)} · recibida {fechaHoraBolivia(r.registradaEn)}</p>
        <p>Evidencias referenciadas: {r.evidenciasReferenciadas.map(id => datos.evidenciasDisponibles.find(e => e.id === id)?.nombreOriginal ?? 'Documento del antecedente').join(', ') || 'Ninguna'}</p></article>)}
      <h3>Verificaciones municipales registradas</h3>{!datos.verificaciones.length && <p>Sin verificación; la atención no se declara validada automáticamente.</p>}
      {datos.verificaciones.map(v => <article key={v.id} data-respuesta-evaluada={v.respuestaId} data-autor={v.usuarioId}><p>{v.resultado} · {v.observaciones}</p>
        <p>Registrada {fechaHoraBolivia(v.registradaEn)} · política {v.referenciaAprobacion}</p></article>)}
      {datos.puedeResponder ? <FormularioRespuesta datos={datos} ocupado={ocupado} enviar={responder} /> : <p>Consulta únicamente: no hay concesión vigente de respuesta para esta jornada.</p>}
    </>}
  </section>;
}
function FormularioRespuesta({ datos, ocupado, enviar }: { datos: DetalleEmpresa; ocupado: boolean; enviar: (c: unknown) => Promise<boolean> }) {
  const [pendiente, setPendiente] = useState<object | null>(null);
  async function registrar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault(); const form = e.currentTarget, f = new FormData(form);
    const solicitud = pendiente ?? { solicitudId: crypto.randomUUID(), comunicadaEn: new Date(`${String(f.get('fecha'))}-04:00`).toISOString(),
      observaciones: f.get('observaciones'), evidenciaDeclarada: f.get('soporte'), evidenciasReferenciadas: f.getAll('evidencia') };
    setPendiente(solicitud);
    try { if (await enviar(solicitud)) { setPendiente(null); form.reset(); } }
    catch { setPendiente(null); } // Rechazo definitivo (400/409): permite corregir con una solicitud nueva.
  }
  return <form onSubmit={registrar}><h3>Comunicar atención empresarial</h3>
    <fieldset disabled={ocupado || !!pendiente}>
      <label>Fecha/hora de comunicación (Bolivia UTC−04:00)<input required name="fecha" type="datetime-local" step="1" /></label>
      <label>Observaciones y atención realizada<textarea required name="observaciones" maxLength={20000} /></label>
      <label>Soporte y procedencia declarados (opcional, sin archivos nuevos)<textarea name="soporte" maxLength={10000} /></label>
      <p>Referencias históricas opcionales; no modifican los archivos originales:</p>
      {datos.evidenciasDisponibles.map(e => <label key={e.id}><input type="checkbox" name="evidencia" value={e.id} />{e.nombreOriginal} · {e.id}</label>)}
      <label><input type="checkbox" required />Confirmo la respuesta empresarial, sin sustituir la solicitud ni emitir una verificación municipal.</label>
    </fieldset><button disabled={ocupado}>{pendiente ? 'Reintentar misma respuesta' : 'Registrar atención'}</button>
    {pendiente && <p>Solicitud fijada para reintento idempotente. Ante una respuesta incierta, consulte el historial antes de generar otra actuación.</p>}
  </form>;
}
