import { SeleccionContextoHistorico } from '../componentes/SeleccionContextoHistorico';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useSesionActual } from '../../administracion/identidad/aplicacion/contextoAutenticacion';
import { apiHistorialServicio, validarFiltros, type DetalleHistorico, type FiltrosHistorial, type ResumenJornadaHistorica } from '../api/historialServicio';
import { periodoBolivia } from '../../../shared/ui/fecha';
import { EncabezadoPagina } from '../../../shared/ui/Institucional';

const formato = (v: string | null) => (v ? new Date(v).toLocaleString('es-BO', { timeZone: 'America/La_Paz' }) : '—');
const VACIO: FiltrosHistorial = { jornadaId: '', periodoId: '', empresaId: '', rutaId: '', desde: '', hasta: '' };
const ETIQUETA: Record<string, string> = {
  CON_REGISTROS: 'Con registros', SIN_REGISTROS: 'Sin registros', ACCESO_NO_PERMITIDO: 'Acceso no permitido (se desconoce si existen)', NO_CONSULTADO: 'No consultado',
};

export function PaginaHistorialServicio() {
  const { sesion } = useSesionActual();
  const [parametros, setParametros] = useSearchParams();
  return <main className="pagina pagina-amplia">
    <EncabezadoPagina seccion="Reclamos y consulta" titulo="Historial institucional del servicio" descripcion="Valores registrados en cada jornada (empresa, período, versión de ruta y asignaciones), no los vigentes hoy." />
    {!sesion ? <p><Link to="/acceso">Autentíquese para consultar.</Link></p>
      : <Historial key={sesion.tokenAcceso} jornadaId={parametros.get('jornada') ?? ''} elegir={id => setParametros(id ? { jornada: id } : {})} />}
  </main>;
}

function Historial({ jornadaId, elegir }: { jornadaId: string; elegir: (id: string) => void }) {
  const [filtros, setFiltros] = useState<FiltrosHistorial>(VACIO);
  const [aplicados, setAplicados] = useState<FiltrosHistorial | null>(null);
  const [desplazamiento, setDesplazamiento] = useState(0);
  const [lista, setLista] = useState<ResumenJornadaHistorica[] | null>(null);
  const [siguiente, setSiguiente] = useState<number | null>(null);
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!aplicados) return undefined;
    const abort = new AbortController();
    setCargando(true); setError('');
    apiHistorialServicio.buscar(aplicados, desplazamiento, abort.signal)
      .then(r => { if (!abort.signal.aborted) { setLista(r.jornadas); setSiguiente(r.siguiente); } })
      .catch(e => { if (!abort.signal.aborted) { setLista(null); setError(mensaje(e)); } })
      .finally(() => { if (!abort.signal.aborted) setCargando(false); });
    return () => abort.abort();
  }, [aplicados, desplazamiento]);

  function buscar(e: FormEvent) {
    e.preventDefault();
    const problema = validarFiltros(filtros);
    if (problema) { setError(problema); setLista(null); return; }
    setError(''); setDesplazamiento(0); setAplicados({ ...filtros });
  }
  // Sin resultados cargados (enlace directo), el detalle ocupa la vista; con resultados, se abre junto a la tabla.
  if (jornadaId && !lista) return <DetalleJornadaHistorica id={jornadaId} volver={() => elegir('')} elegir={elegir} />;
  return <>
    <form onSubmit={buscar} aria-label="Filtros del historial" className="ct-herramientas ct-filtros-historial">
      <label>Desde <input type="date" value={filtros.desde} onChange={e => setFiltros({ ...filtros, desde: e.target.value })} /></label>
      <label>Hasta <input type="date" value={filtros.hasta} onChange={e => setFiltros({ ...filtros, hasta: e.target.value })} /></label>
      <SeleccionContextoHistorico valor={filtros} cambiar={c => setFiltros(f => ({...f,...c}))} />
      <span className="ct-encabezado-acciones"><button type="submit" className="boton boton-primario" disabled={cargando}>Buscar</button>
      <button type="button" className="boton boton-secundario" onClick={() => { setFiltros(VACIO); setAplicados(null); setLista(null); setError(''); }}>Limpiar</button></span>
      <details className="ct-ayuda-filtros"><summary>Cómo se interpretan los filtros</summary><p>Las fechas se interpretan como fecha de servicio en America/La_Paz. Para filtrar por empresa, periodo o ruta use «Filtrar» en un resultado. Los nombres de empresa, vehículo y persona son los registrados hoy en el maestro; la identidad, el periodo, la versión de ruta y las asignaciones son las históricas de la jornada.</p></details>
    </form>
    {error && <p role="alert">{error}</p>}
    {cargando && <p role="status">Consultando historial…</p>}
    {!aplicados && !error && <p>Defina filtros (o ninguno) y pulse Buscar.</p>}
    {lista && lista.length === 0 && <p role="status">La consulta no encontró antecedentes para esos filtros. No se creó ni modificó ningún registro.</p>}
    {lista && lista.length > 0 && <div className="ct-maestro" data-detalle={jornadaId ? 'abierto' : undefined}><div>
      <div className="ct-tabla-contenedor"><table><thead><tr><th>Inicio programado</th><th>Empresa operadora (nombre actual del maestro)</th><th>Periodo (histórico)</th><th>Ruta / versión</th><th>Estado</th><th>Asignaciones</th><th /></tr></thead>
        <tbody>{lista.map(j => <tr key={j.id} aria-selected={j.id === jornadaId}>
          <td>{formato(j.inicioProgramado)}</td>
          <td>{j.empresa.razonSocial} <button type="button" onClick={() => { const f = { ...filtros, empresaId: j.empresa.id }; setFiltros(f); setDesplazamiento(0); setAplicados(f); }}>Filtrar</button></td>
          <td>{periodoBolivia(j.periodo.fechaInicio, j.periodo.fechaFin)} <button type="button" onClick={() => { const f = { ...filtros, periodoId: j.periodo.id }; setFiltros(f); setDesplazamiento(0); setAplicados(f); }}>Filtrar</button></td>
          <td>{j.ruta.nombre} · v{j.ruta.numeroVersion} <button type="button" onClick={() => { const f = { ...filtros, rutaId: j.ruta.rutaId }; setFiltros(f); setDesplazamiento(0); setAplicados(f); }}>Filtrar</button></td>
          <td>{j.vigente ? 'Vigente' : 'Reprogramada (sustituida)'}{j.antecedenteId ? ' · tiene antecedente' : ''}</td>
          <td>{j.cantidadAsignaciones}</td>
          <td><button type="button" className="boton-tabla" onClick={() => elegir(j.id)}>Ver detalle</button></td></tr>)}</tbody></table></div>
      <p className="ct-paginacion">
        <button type="button" disabled={desplazamiento === 0 || cargando} onClick={() => setDesplazamiento(Math.max(0, desplazamiento - 50))}>Anterior</button>{' '}
        <button type="button" disabled={siguiente === null || cargando} onClick={() => siguiente !== null && setDesplazamiento(siguiente)}>Siguiente</button>
      </p></div>
      {jornadaId && <DetalleJornadaHistorica key={jornadaId} id={jornadaId} volver={() => elegir('')} elegir={elegir} lateral />}
    </div>}
  </>;
}

function mensaje(e: unknown) {
  const texto = e instanceof Error ? e.message : '';
  if (texto.includes('(403)') || /autoriz|permiso|Forbidden/i.test(texto)) return 'No tiene autorización municipal para consultar el historial de jornadas.';
  return texto || 'No se pudo leer el historial. Los registros no fueron modificados; reintente.';
}

function DetalleJornadaHistorica({ id, volver, elegir, lateral = false }: { id: string; volver: () => void; elegir: (id: string) => void; lateral?: boolean }) {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => { if (lateral) ref.current?.focus({ preventScroll: true }); }, [id, lateral]);
  const [datos, setDatos] = useState<DetalleHistorico | null>(null);
  const [error, setError] = useState('');
  useEffect(() => {
    const abort = new AbortController();
    setDatos(null); setError('');
    apiHistorialServicio.detalle(id, abort.signal)
      .then(d => { if (!abort.signal.aborted) setDatos(d); })
      .catch(e => { if (!abort.signal.aborted) setError(mensaje(e)); });
    return () => abort.abort();
  }, [id]);
  return <section ref={ref} tabIndex={-1} aria-label="Detalle histórico de jornada" className={lateral ? 'ct-detalle-panel ct-detalle-simple' : undefined} data-empresa-id={datos?.jornada.empresa.id} data-jornada-id={datos ? id : undefined}>
    <p><button type="button" className="boton-enlace" onClick={volver}>{lateral ? 'Cerrar detalle' : '← Volver a resultados'}</button></p>
    {error && <p role="alert">{error}</p>}
    {!datos && !error && <p role="status">Cargando detalle…</p>}
    {datos && <>
      <h2>Jornada {formato(datos.jornada.inicioProgramado)}</h2>
      <dl>
        <dt>Nombre actual de esa empresa en el maestro (puede diferir del vigente al momento de la jornada)</dt><dd>{datos.jornada.empresa.razonSocial}</dd>
        <dt>Periodo de servicio</dt><dd>{periodoBolivia(datos.jornada.periodo.fechaInicio, datos.jornada.periodo.fechaFin)}</dd>
        <dt>Ruta y versión originales</dt><dd>{datos.jornada.ruta.nombre} · versión {datos.jornada.ruta.numeroVersion} (vigencia {formato(datos.jornada.ruta.vigenteDesde)} → {formato(datos.jornada.ruta.vigenteHasta)})</dd>
        <dt>Estado de la programación</dt><dd>{datos.jornada.vigente ? 'Vigente' : 'Reprogramada: sustituida por una sucesora'}{datos.jornada.motivoReprogramacion ? ` · motivo: ${datos.jornada.motivoReprogramacion}` : ''}</dd>
      </dl>
      {datos.inconsistencias.length > 0 && <div role="note"><h3>Observaciones sobre los registros</h3><ul>{datos.inconsistencias.map(i => <li key={i}>{i}</li>)}</ul></div>}
      <h3>Cadena de reprogramación</h3>
      <ol>{datos.cadena.map(c => <li key={c.id}>{c.id === id ? <strong>{formato(c.inicioProgramado)} (esta jornada)</strong> : <button type="button" onClick={() => elegir(c.id)}>{formato(c.inicioProgramado)}</button>}
        {' '}— {c.empresa.razonSocial}, v{c.ruta.numeroVersion}, {c.vigente ? 'vigente' : 'sustituida'}{c.motivoReprogramacion ? `, motivo: ${c.motivoReprogramacion}` : ''}</li>)}</ol>
      <h3>Historial de asignaciones de recursos</h3>
      {datos.asignaciones.length === 0 ? <p>No hay asignaciones registradas para esta jornada.</p>
        : <table><thead><tr><th>Desde</th><th>Hasta</th><th>Vehículo (placa actual del maestro)</th><th>Responsable (nombre actual del maestro)</th><th>Motivo</th></tr></thead>
          <tbody>{datos.asignaciones.map(a => <tr key={a.id}><td>{formato(a.vigenteDesde)}</td><td>{a.vigenteHasta ? formato(a.vigenteHasta) : 'Abierta'}</td><td>{a.placa}</td><td>{a.responsable}</td><td>{a.motivoCambio ?? '—'}</td></tr>)}</tbody></table>}
      <h3>Evidencias (vistas existentes)</h3>
      <p>El recuento solo se muestra cuando su cuenta tiene el permiso propio de cada módulo. «Acceso no permitido» no significa que no existan registros. El GPS y las inspecciones son evidencia; no concluyen cumplimiento.</p>
      <ul>{datos.enlaces.map(l => <li key={l.modulo}><Link to={l.ruta}>{l.modulo}</Link> — <strong>{ETIQUETA[l.estado] ?? l.estado}{l.cantidad !== null ? ` (${l.cantidad})` : ''}</strong>. {l.nota}</li>)}</ul>
    </>}
  </section>;
}
