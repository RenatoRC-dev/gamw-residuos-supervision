import { useCallback, useEffect, useRef, useState } from 'react';
import { AccionReporte } from '../../historial/componentes/AccionReporte';
import { Link, useSearchParams } from 'react-router-dom';
import { useSesionActual } from '../../administracion/identidad/aplicacion/contextoAutenticacion';
import { fiscalizacionApi, ErrorFiscal, type ContextoFiscal, type ExpedienteFiscal, type EvidenciaCampo } from '../api/fiscalizacion';
import type { JornadaTrayectoria, DetalleTrayectoria } from '../../monitoreo/trayectorias/api/trayectorias';
import { MapaTrayectoria } from '../../monitoreo/trayectorias/componentes/MapaTrayectoria';
import { PanelRevisionGps } from '../../monitoreo/revision/paginas/PaginaRevisionGps';
import { FormularioInspeccion } from '../componentes/FormularioInspeccion';
import { FormularioDecisionFiscal } from '../componentes/FormularioDecisionFiscal';
import { Pestanas } from '../../../shared/ui/Pestanas';
import { SeleccionBuscable } from '../../../shared/ui/SeleccionBuscable';
import { coordenadaLegible, fechaHoraBolivia, horaBolivia, periodoBolivia } from '../../../shared/ui/fecha';
import { LineaTiempo, type EventoLinea } from '../../../shared/ui/LineaTiempo';
import { DirectorioJornadas } from '../../historial/componentes/DirectorioJornadas';
import { EncabezadoPagina } from '../../../shared/ui/Institucional';

export function PaginaFiscalizacion() {
  const { sesion, cerrar } = useSesionActual(); const [busqueda, setBusqueda] = useSearchParams();
  const [sinDirectorio, setSinDirectorio] = useState(false);
  const jornada = busqueda.get('jornada') ?? '';
  const abrir = (id: string) => setBusqueda(p => { const n = new URLSearchParams(p); n.set('jornada', id); return n; });
  const volver = () => setBusqueda(p => { const n = new URLSearchParams(p); n.delete('jornada'); return n; });
  const sinPermiso = useCallback(() => setSinDirectorio(true), []);
  return <main className="pagina pagina-amplia ct-fiscalizacion">
    {jornada && sesion && <button type="button" className="boton-enlace ct-volver" onClick={volver}>← Volver al directorio de jornadas</button>}
    <EncabezadoPagina seccion={jornada ? 'Expediente de jornada' : 'Fiscalización municipal'} titulo="Inspección y fiscalización municipal"
      descripcion={jornada ? 'Recursos, ejecución registrada, evidencia GPS, inspecciones y determinación humana.' : 'Elija una jornada para abrir su expediente. La evidencia GPS no determina cumplimiento.'} />
    {!sesion ? <Link to="/acceso">Autentíquese para continuar.</Link>
      : jornada ? <Expediente key={`${sesion.tokenAcceso}:${jornada}`} token={sesion.tokenAcceso} jornada={jornada} vencer={cerrar} />
      : sinDirectorio ? <Seleccion key={sesion.tokenAcceso} token={sesion.tokenAcceso} inicial="" vencer={cerrar} />
      : <DirectorioJornadas modo="fiscalizacion" abrir={abrir} alNoAutorizado={sinPermiso} />}
  </main>;
}
/** Selector anterior: solo si la cuenta no puede consultar el directorio operativo (JORNADAS_CONSULTAR). */
function Seleccion({ token, inicial, vencer }: { token: string; inicial: string; vencer: (s?: string) => void }) {
  const [jornadas, setJornadas] = useState<JornadaTrayectoria[]>([]), [desde, setDesde] = useState(0), [siguiente, setSiguiente] = useState<number | null>(null);
  const [id, setId] = useState(inicial), [error, setError] = useState(''), [cargando, setCargando] = useState(false);
  useEffect(() => {
    const abort = new AbortController(); setCargando(true); setError('');
    fiscalizacionApi.jornadas(token, desde, abort.signal).then(r => {
      if (!abort.signal.aborted) { setJornadas(r.jornadas); setSiguiente(r.siguiente); }
    }).catch(e => { if (!abort.signal.aborted) { setJornadas([]); setId(''); setError((e as Error).message); if (e instanceof ErrorFiscal && e.estado === 401) vencer('Sesión vencida.'); } })
      .finally(() => { if (!abort.signal.aborted) setCargando(false); });
    return () => abort.abort();
  }, [token, desde, vencer]);
  return <>
    {cargando && <p role="status">Consultando jornadas autorizadas…</p>}{error && <p role="alert">{error}</p>}
    {!cargando && !error && !jornadas.length && <p>Sin jornadas disponibles en esta página autorizada.</p>}
    <SeleccionBuscable etiqueta="Jornada" valor={id} disabled={cargando} cambiar={setId}
      opciones={jornadas.map(j => ({id:j.jornadaId,nombre:`${j.nombreRuta} · ${fechaHoraBolivia(j.inicioProgramado)}`,detalle:`${j.empresaOperadora} · versión ${j.numeroVersion}`}))} />
    <button disabled={!desde || cargando} onClick={() => setDesde(Math.max(0, desde - 50))}>Página anterior</button>
    <button disabled={siguiente === null || cargando} onClick={() => setDesde(siguiente!)}>Página siguiente</button>
    {id && <Expediente key={`${token}:${id}`} token={token} jornada={id} vencer={vencer} />}
  </>;
}
export function Contexto({ datos, extra = [] }: { datos: ContextoFiscal; extra?: EventoLinea[] }) {
  const vigente = datos.asignaciones.find(a => !a.asignacion.vigenteHasta) ?? datos.asignaciones.at(-1);
  const ini = datos.eventos.find(e => e.tipoEvento === 'INICIO'), fin = datos.eventos.find(e => e.tipoEvento === 'FIN');
  const estado = fin ? 'Finalizada' : ini ? 'Iniciada' : 'Sin inicio registrado';
  const eventos: EventoLinea[] = [
    { instante: datos.jornada.inicioProgramado, titulo: 'Inicio programado', detalle: `${datos.ruta.codigo} · versión ${datos.rutaVersion.numeroVersion}`, tipo: 'plan' },
    ...datos.asignaciones.map(a => ({ instante: a.asignacion.vigenteDesde, titulo: 'Recursos asignados', detalle: `${a.placa} · ${a.nombres} ${a.apellidoPaterno ?? ''}`.trim(), tipo: 'plan' as const })),
    ...datos.eventos.map(e => ({ instante: e.capturadoEn, titulo: e.tipoEvento === 'INICIO' ? 'Inicio registrado' : 'Fin registrado', detalle: `recibido ${fechaHoraBolivia(e.recibidoEn)}`, tipo: 'ejecucion' as const })),
    ...(datos.gps.ultimaCaptura ? [{ instante: datos.gps.ultimaCaptura, titulo: 'Última muestra GPS', detalle: `${datos.gps.cantidad} muestras recibidas`, tipo: 'evidencia' as const }] : []),
    ...extra,
  ];
  return <section aria-label="Contexto operacional e histórico" className="ct-expediente-resumen" data-jornada-id={datos.jornada.id} data-periodo-id={datos.periodo.id}>
    <header className="ct-expediente-cabecera">
      <div><p className="antetitulo">{datos.empresa.razonSocial}</p>
        <h2>{datos.ruta.nombre} <span className="ct-suave">· {datos.ruta.codigo} v{datos.rutaVersion.numeroVersion}</span></h2>
        <p className="ct-suave">{fechaHoraBolivia(datos.jornada.inicioProgramado)}{datos.jornada.finProgramado ? ` – ${horaBolivia(datos.jornada.finProgramado)}` : ''} · período {periodoBolivia(datos.periodo.fechaInicio, datos.periodo.fechaFin)}</p></div>
      <span className={`ct-chip ${fin ? 'ok' : ini ? 'aviso' : ''}`}>{estado}</span>
    </header>
    <dl className="ct-kpis ct-kpis-expediente">
      <div><dt>Vehículo asignado</dt><dd className="ct-dd-texto" data-vehiculo-id={vigente?.vehiculoId}>{vigente?.placa ?? '—'}</dd></div>
      <div><dt>Responsable asignado</dt><dd className="ct-dd-texto">{vigente ? `${vigente.nombres} ${vigente.apellidoPaterno ?? ''}` : '—'}</dd></div>
      <div><dt>Muestras GPS</dt><dd>{datos.gps.cantidad}</dd></div>
      <div><dt>Ejecución registrada</dt><dd className="ct-dd-texto">{ini ? horaBolivia(ini.capturadoEn).slice(0, 5) : '—'}{fin ? `–${horaBolivia(fin.capturadoEn).slice(0, 5)}` : ''}</dd></div>
    </dl>
    <h3>Línea de tiempo</h3>
    <LineaTiempo eventos={eventos} />
    {datos.asignaciones.length > 1 && <details><summary>Historial de asignaciones ({datos.asignaciones.length})</summary>
      <ul>{datos.asignaciones.map(a => <li key={a.asignacion.id}>{a.placa} · {a.nombres} {a.apellidoPaterno} {a.apellidoMaterno} · {fechaHoraBolivia(a.asignacion.vigenteDesde)} – {a.asignacion.vigenteHasta ? fechaHoraBolivia(a.asignacion.vigenteHasta) : 'abierta'}</li>)}</ul></details>}
    {!datos.eventos.length && <p className="ct-suave">Sin eventos de ejecución recibidos; no se presume ausencia de servicio.</p>}
  </section>;
}
function Expediente({ token, jornada, vencer }: { token: string; jornada: string; vencer: (s?: string) => void }) {
  const [pestana, setPestana] = useState('contexto');
  const [datos, setDatos] = useState<ExpedienteFiscal | null>(null), [gps, setGps] = useState<DetalleTrayectoria | null>(null);
  const [revision, setRevision] = useState(0), [pagina, setPagina] = useState({ desde: 0, corte: null as string | null });
  const [error, setError] = useState(''), [aviso, setAviso] = useState(''), [avisoMapa, setAvisoMapa] = useState(''), [cargando, setCargando] = useState(false);
  const descargas = useRef(new Set<AbortController>());
  useEffect(() => () => { descargas.current.forEach(c => c.abort()); descargas.current.clear(); }, []);
  const fallo = useCallback((e: unknown) => {
    setError(e instanceof Error ? e.message : 'No se pudo completar la operación.');
    if (e instanceof ErrorFiscal && e.estado === 401) vencer('Sesión vencida.');
    if (e instanceof ErrorFiscal && e.estado === 403) { setDatos(null); setGps(null); }
  }, [vencer]);
  useEffect(() => {
    const abort = new AbortController(); setCargando(true); setError('');
    fiscalizacionApi.expediente(token, jornada, abort.signal).then(r => { if (!abort.signal.aborted) setDatos(r); })
      .catch(e => { if (!abort.signal.aborted) fallo(e); }).finally(() => { if (!abort.signal.aborted) setCargando(false); });
    return () => abort.abort();
  }, [token, jornada, revision, fallo]);
  useEffect(() => {
    const abort = new AbortController(); setGps(null);
    fiscalizacionApi.gps(token, jornada, pagina.desde, pagina.corte, abort.signal).then(r => { if (!abort.signal.aborted) setGps(r); })
      .catch(e => { if (!abort.signal.aborted) fallo(e); });
    return () => abort.abort();
  }, [token, jornada, pagina, fallo]);
  const descargar = async (evidencia: EvidenciaCampo) => {
    const abort = new AbortController(); descargas.current.add(abort);
    try { await fiscalizacionApi.descargar(token, jornada, evidencia, abort.signal); }
    catch (e) { if (!abort.signal.aborted) fallo(e); }
    finally { descargas.current.delete(abort); }
  };
  const guardado = () => { setAviso('Registro confirmado por el servidor. Se conserva como antecedente histórico.'); setRevision(n => n + 1); };
  return <>
    <div className="ct-acciones-detalle"><button type="button" className="boton boton-secundario" onClick={() => { setRevision(n => n + 1); setPagina({ desde: 0, corte: null }); }} disabled={cargando}>Actualizar antecedentes</button></div>
    {cargando && <p role="status">Consultando expediente…</p>}{error && <p role="alert">{error}</p>}{aviso && <p role="status">{aviso}</p>}
    {datos && <AccionReporte tipo="FISCALIZACION" servicio={jornada} inicio={datos.contexto.jornada.inicioProgramado} />}
    {datos && <Pestanas id="expediente" etiqueta="Evidencia de la jornada" activa={pestana} alCambiar={setPestana} pestanas={[
      {id:'contexto',titulo:'Resumen',contenido:<>
      <Contexto datos={datos.contexto} extra={[
        ...datos.inspecciones.map(i => ({ instante: i.realizadaEn, titulo: 'Inspección de campo', detalle: i.lugarDescripcion ?? undefined, tipo: 'municipal' as const })),
        ...(datos.fiscalizacion ? [{ instante: datos.fiscalizacion.registradaEn, titulo: 'Resultado humano registrado', detalle: datos.fiscalizacion.resultado.nombre, tipo: 'municipal' as const }] : []),
      ]} />
      <h3>Otros antecedentes de la jornada</h3>
      <ul className="ct-lista-simple">{datos.referencias.map(r => <li key={r.modulo}><Link to={r.ruta}>{r.modulo}</Link> · <span className={`ct-chip ${r.estado === 'CON_REGISTROS' ? 'ok' : ''}`}>{r.estado === 'ACCESO_NO_PERMITIDO' ? 'Sin acceso' : r.estado === 'CON_REGISTROS' ? `${r.cantidad} registro(s)` : 'Sin registros'}</span></li>)}</ul>
      <details className="ct-avanzado"><summary>Limitaciones del expediente</summary><p>{datos.limitaciones}</p></details>
      </>}, {id:'gps',titulo:'Evidencia GPS',contenido:<>
      <h2>GPS recibido: evidencia técnica, no dictamen</h2>
      <p>La cantidad recibida no informa cuántos registros siguen pendientes en teléfonos. No se inventan muestras ni cumplimiento.</p>
      {avisoMapa && <p role="status">{avisoMapa}</p>}
      {gps && <><MapaTrayectoria datos={gps} unir={false} aviso={setAvisoMapa} />
        <p>Muestras de esta página: {gps.seguimiento.trayectoria.features.length}; corte de recepción {fechaHoraBolivia(gps.seguimiento.corteRecepcion)}.
          {gps.seguimiento.siguiente !== null || pagina.desde > 0 ? ' Vista parcial paginada.' : ' Solo capturas recibidas en el corte.'}</p>
        {!gps.seguimiento.trayectoria.features.length && <p>Sin muestras GPS en la consulta; no es incumplimiento automático.</p>}
        <button disabled={!pagina.desde} onClick={() => setPagina({ desde: Math.max(0, pagina.desde - 500), corte: gps.seguimiento.corteRecepcion })}>GPS anteriores</button>
        <button disabled={gps.seguimiento.siguiente === null} onClick={() => setPagina({ desde: gps.seguimiento.siguiente!, corte: gps.seguimiento.corteRecepcion })}>GPS siguientes</button>
      </>}
      <details><summary>Continuidad, coincidencias y desvíos</summary><PanelRevisionGps token={token} inicial={jornada} /></details>
      </>}, {id:'inspecciones',titulo:'Inspecciones',resumen:datos.inspecciones.length,contenido:<>
      <h2>Inspecciones conservadas</h2>
      {!datos.inspecciones.length && <p>No hay inspecciones recibidas.</p>}
      {datos.inspecciones.map((i, indice) => <article key={i.id} data-inspeccion-id={i.id} data-inspector={i.inspectorUsuarioId}><h3>Inspección {indice + 1}</h3>
        <p>Realizada {fechaHoraBolivia(i.realizadaEn)} · registrada {fechaHoraBolivia(i.registradaEn)}</p>
        <p>{i.observaciones}</p><p>Lugar: {i.lugarDescripcion ?? 'No informado'} · Coordenadas declaradas: {i.longitud != null && i.latitud != null ? coordenadaLegible(i.longitud, i.latitud) : 'No disponibles'}</p>
        {!i.evidencias.length && <p>Sin fotografías anexas; no se deduce ausencia de inspección.</p>}
        <ul>{i.evidencias.map(e => <li key={e.id}>{e.nombreOriginal} · {e.tipoMime} · {e.tamanoBytes} bytes · SHA-256 {e.sha256}
          <br />Procedencia: {e.origen} · {e.descripcion} · Captura declarada: {e.capturadaEn ? fechaHoraBolivia(e.capturadaEn) : 'Desconocida'} · Incorporación: {fechaHoraBolivia(e.incorporadaEn)}
          <br />Política: {e.referenciaPolitica} · <span data-autor={e.autorUsuarioId}>Autor conservado en el antecedente</span> <button type="button" className="boton-tabla" onClick={() => void descargar(e)}>Descargar evidencia autorizada</button></li>)}</ul>
      </article>)}
      {datos.puedeRegistrarInspeccion ? <FormularioInspeccion token={token} jornada={jornada} politica={datos.politicaEvidencias} guardado={guardado} fallo={fallo} />
        : <p>Sin permiso de registro de inspección. La consulta no concede facultad de escritura.</p>}
      </>}, {id:'resultado',titulo:'Fiscalización humana',contenido:<>
      {datos.fiscalizacion && <section aria-label="Determinación histórica registrada"><h2>Resultado humano registrado</h2>
        <p>{datos.fiscalizacion.resultado.nombre}</p>
        <p>Registro {fechaHoraBolivia(datos.fiscalizacion.registradaEn)} · Corte {fechaHoraBolivia(datos.fiscalizacion.corteEvidenciaEn)}</p>
        <p>{datos.fiscalizacion.observaciones}</p><p>Referencia de catálogo: {datos.fiscalizacion.resultado.referenciaAprobacion}</p>
        <p>Inspecciones referenciadas: {datos.fiscalizacion.inspeccionesReferenciadas.length}.</p>
        <p>GPS referenciados al emitir: {datos.fiscalizacion.antecedentes.gps.cantidad}. Identificadores conservados en el antecedente.</p>
        {(datos.fiscalizacion.posicionesNoReferenciadas > 0 || datos.fiscalizacion.inspeccionesPosteriores > 0) && <p role="status">
          Hay {datos.fiscalizacion.posicionesNoReferenciadas} posiciones no incluidas en el antecedente y {datos.fiscalizacion.inspeccionesPosteriores} inspecciones posteriores. La determinación original no se modifica; rectificación pendiente de procedimiento.</p>}
        <details><summary>Contexto original conservado al emitir</summary><Contexto datos={datos.fiscalizacion.antecedentes} /></details>
      </section>}
      {datos.puedeEmitirResultado ? <FormularioDecisionFiscal token={token} jornada={jornada} expediente={datos} guardado={guardado} fallo={fallo} />
        : <p>No dispone de permiso para emitir resultados. Puede mantener una revisión sin dictamen.</p>}
      </>}
    ]} />}
  </>;
}
