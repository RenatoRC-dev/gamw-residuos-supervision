import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { consultarMonitoreo, unaPorVehiculo, type VistaMonitoreo } from '../modules/monitoreo/posicion/api/monitoreo';
import { MapaMonitoreo } from '../modules/monitoreo/posicion/componentes/MapaMonitoreo';
import { gpsEmpresaApi } from '../modules/monitoreo/empresa/api/gpsEmpresa';
import { contextoDesdeMonitoreo, PanelVehiculoJornada } from '../modules/monitoreo/PanelVehiculoJornada';
import { apiReportesServicio, type JornadaOperativa, type ReporteServicio, type TablaJornadas } from '../modules/historial/api/reportesServicio';
import { apiPersonal, type ContextoEmpresa, type EquipoEmpresa } from '../modules/administracion/registro-operativo/api/personal';
import { apiRegistroOperativo, type EmpresaOperadora, type PeriodoServicio } from '../modules/administracion/registro-operativo/api/registroOperativo';
import { jornadasEmpresaApi, type PlanEmpresa } from '../modules/planificacion/jornadas/api/jornadasEmpresa';
import { correctivasEmpresaApi, type ResumenEmpresa } from '../modules/correctivas/api/correctivasEmpresa';
import { useSesionActual } from '../modules/administracion/identidad/aplicacion/contextoAutenticacion';
import { Carga, EstadoError } from '../shared/ui/Institucional';
import { Icono } from '../shared/ui/Icono';
import { fechaBolivia, fechaHoraBolivia, horaBolivia, periodoBolivia } from '../shared/ui/fecha';
import { useCapacidades } from './capacidades';

export function rangoMesBolivia(ahora = new Date()) {
  const partes = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/La_Paz', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(ahora);
  const dato = (tipo: string) => partes.find(p => p.type === tipo)!.value;
  const hasta = `${dato('year')}-${dato('month')}-${dato('day')}`;
  return { desde: `${hasta.slice(0, 7)}-01`, hasta, periodoId: '', empresaId: '' };
}

/** Rótulos breves; la definición completa queda en el título (hover) y en Reportes. */
const CORTOS: Record<string, string> = {
  jornadasColectivas: 'Jornadas colectivas', jornadas: 'Servicios programados', vehiculosAsignados: 'Vehículos asignados', jornadasSustituidas: 'Sustituidas', jornadasConAsignacion: 'Con asignación',
  posicionesGps: 'Posiciones GPS', jornadasConGps: 'Jornadas con GPS', incidencias: 'Incidencias', inspecciones: 'Inspecciones',
  reclamosVinculados: 'Reclamos vinculados', reclamosRecibidos: 'Reclamos recibidos',
};
const PRIMARIAS = ['jornadasColectivas', 'jornadas', 'vehiculosAsignados', 'jornadasConGps', 'incidencias'];
const UNIDADES: Record<string, string> = {
  jornadasColectivas: 'planes coordinados registrados', vehiculosAsignados: 'vehículos distintos', jornadas: 'servicios individuales', jornadasConAsignacion: 'servicios con vehículo y responsable', jornadasConGps: 'servicios con muestras recibidas',
  incidencias: 'registros de incidencia', inspecciones: 'inspecciones registradas',
};
const EJECUCION: Record<string, { texto: string; clase: string }> = {
  SIN_INICIO_REGISTRADO: { texto: 'Sin inicio registrado', clase: '' }, INICIO_REGISTRADO: { texto: 'Iniciada', clase: 'aviso' }, FIN_REGISTRADO: { texto: 'Finalizada', clase: 'ok' },
};

/** No deduce perfiles: consulta únicamente las vistas confirmadas por el servidor. */
export function ResumenOperativo() {
  const { accesos, efectivas } = useCapacidades();
  const informes = accesos['/reportes-servicio'] === 'permitido', empresa = accesos['/mi-empresa'] === 'permitido' || accesos['/empresa/jornadas'] === 'permitido' || accesos['/empresa/correctivas'] === 'permitido';
  const verEmpresas = accesos['/operadores'] === 'permitido' && efectivas?.municipales?.includes('EMPRESAS_CONSULTAR') === true;
  return <>
    {informes && <TableroMunicipal verEmpresas={verEmpresas} verMonitoreo={accesos['/monitoreo'] === 'permitido'} />}
    {empresa && <TableroEmpresa jornadas={accesos['/empresa/jornadas'] === 'permitido'} correctivas={accesos['/empresa/correctivas'] === 'permitido'}
      equipo={accesos['/mi-empresa'] === 'permitido'} gps={accesos['/empresa/monitoreo'] === 'permitido'} />}
  </>;
}

/** Cada métrica abre su vista autorizada con el mismo rango de fechas (solo si el servidor autorizó esa vista). */
function destinoMetrica(clave: string, f: { desde: string; hasta: string }, accesos: Record<string, string>): string | null {
  const rango = `desde=${f.desde}&hasta=${f.hasta}`, ok = (r: string) => accesos[r] === 'permitido';
  if (clave === 'jornadasColectivas' && ok('/jornadas')) return `/jornadas?${rango}`;
  if (['jornadas','vehiculosAsignados'].includes(clave) && ok('/jornadas')) return `/jornadas?vista=servicios&${rango}`;
  if (['jornadas', 'jornadasConAsignacion', 'jornadasSustituidas'].includes(clave) && ok('/fiscalizacion')) return `/fiscalizacion?${rango}`;
  if (['posicionesGps', 'jornadasConGps'].includes(clave) && ok('/monitoreo/mapa-dia')) return `/monitoreo/mapa-dia?fecha=${f.hasta}`;
  if (clave === 'incidencias' && ok('/correctivas')) return `/correctivas?${rango}&incidencias=con`;
  if (clave === 'inspecciones' && ok('/fiscalizacion')) return `/fiscalizacion?${rango}&inspeccion=con`;
  if (clave.startsWith('reclamos') && ok('/reclamos')) return '/reclamos';
  return null;
}

/** Mapa operativo: últimas posiciones autorizadas (consulta única); al elegir un vehículo abre el Centro de monitoreo. */
function MapaOperativo() {
  const { sesion } = useSesionActual(); const navegar = useNavigate();
  const [vista, setVista] = useState<VistaMonitoreo | null>(null), [aviso, setAviso] = useState(''), [elegida, setElegida] = useState('');
  useEffect(() => { if (!sesion) return; const a = new AbortController();
    consultarMonitoreo(sesion.tokenAcceso, 0, a.signal).then(v => { if (!a.signal.aborted && Array.isArray(v?.jornadas)) setVista(v); }).catch(() => undefined); return () => a.abort(); }, [sesion]);
  if (!vista) return null;
  // Unidad explícita: vehículos distintos. Varias ejecuciones abiertas del mismo vehículo se informan aparte (no se suman).
  const distintos = unaPorVehiculo(vista.jornadas).length, abiertas = vista.jornadas.length;
  return <section className="ct-tarjeta" aria-label="Mapa operativo">
    <div className="ct-cabecera-tarjeta"><h3>Vehículos con ejecución abierta: {distintos}</h3><Link to="/monitoreo">Centro de monitoreo</Link></div>
    {abiertas > distintos && <p className="ct-chip aviso">{abiertas} ejecuciones abiertas para {distintos} vehículos: revise inicios sin FIN.</p>}
    {aviso && <p className="ct-suave">{aviso}</p>}
    <MapaMonitoreo jornadas={unaPorVehiculo(vista.jornadas)} seleccion={elegida} ahora={Date.parse(vista.consultadoEn)} umbral={vista.umbralAntiguedadSegundos} aviso={setAviso}
      seleccionar={setElegida} />
    {(() => { const e = vista.jornadas.find(j => j.contexto.jornadaId === elegida); return e ? <PanelVehiculoJornada d={contextoDesdeMonitoreo(e)} ahora={Date.parse(vista.consultadoEn)}
      acciones={{ centrar: () => navegar(`/monitoreo?jornada=${encodeURIComponent(e.contexto.jornadaId)}`) }} /> : null; })()}
    {!vista.jornadas.length && <p className="ct-suave">No hay jornadas con ejecución iniciada en este momento.</p>}
  </section>;
}

const diaLocal = (iso: string) => new Date(Date.parse(iso) - 4 * 3600000).toISOString().slice(0, 10);
/** Serie diaria descriptiva: jornadas programadas y, de ellas, con evidencia GPS recibida (dos series, leyenda explícita). */
function PorDia({ filas, gps }: { filas: JornadaOperativa[]; gps: boolean }) {
  const dias = [...filas.reduce((m, f) => { const d = diaLocal(f.inicioProgramado), x = m.get(d) ?? { total: 0, conGps: 0 }; x.total++; if ((f.muestrasGps ?? 0) > 0) x.conGps++; return m.set(d, x); }, new Map<string, { total: number; conGps: number }>())].sort();
  if (!dias.length) return null;
  const max = Math.max(...dias.map(([, x]) => x.total));
  return <figure className="ct-tarjeta ct-grafico" aria-labelledby="titulo-por-dia">
    <figcaption id="titulo-por-dia"><strong>Jornadas por día</strong></figcaption>
    <div className="ct-leyenda-simple"><span>Programadas</span>{gps && <span className="parte">Con evidencia GPS</span>}</div>
    <ol className="ct-columnas">{dias.map(([d, x]) => <li key={d} title={`${fechaBolivia(d)}: ${x.total} programadas${gps ? `, ${x.conGps} con GPS` : ''}`}>
      <span className="total" style={{ height: `${(x.total / max) * 100}%` }}>{gps && <span className="parte" style={{ height: `${x.total ? (x.conGps / x.total) * 100 : 0}%` }} />}</span></li>)}</ol>
    <div className="ct-columnas-eje"><span>{fechaBolivia(dias[0][0])}</span><span>{fechaBolivia(dias.at(-1)![0])}</span></div>
  </figure>;
}

/** Jornadas con antecedentes que conviene revisar (descriptivo; no es incumplimiento ni sanción). */
function RequierenRevision({ filas, fuentes }: { filas: JornadaOperativa[]; fuentes: TablaJornadas['fuentes'] }) {
  const motivos = (f: JornadaOperativa) => [
    fuentes.ejecucion && fuentes.gps && f.ejecucion === 'FIN_REGISTRADO' && f.muestrasGps === 0 ? 'Finalizada sin muestras GPS recibidas' : null,
    fuentes.ejecucion && f.ejecucion === 'SIN_INICIO_REGISTRADO' && Date.parse(f.inicioProgramado) < Date.now() - 6 * 3600000 ? 'Sin inicio registrado' : null,
    fuentes.correctivas && (f.correctivas ?? 0) > (f.correctivasRespondidas ?? 0) ? 'Correctiva sin respuesta de la empresa' : null,
    fuentes.correctivas && fuentes.fiscalizacion && (f.incidencias ?? 0) > 0 && (f.inspecciones ?? 0) === 0 ? 'Incidencia sin inspección registrada' : null,
  ].filter(Boolean) as string[];
  const lista = filas.map(f => ({ f, m: motivos(f) })).filter(x => x.m.length).slice(0, 8);
  return <section className="ct-tarjeta" aria-label="Requieren revisión">
    <h3>Requieren revisión ({filas.filter(f => motivos(f).length).length})</h3>
    {!lista.length ? <p className="ct-suave">Sin antecedentes pendientes en el filtro.</p>
      : <ul className="ct-cola">{lista.map(({ f, m }) => <li key={f.id}>{m.map(x => <span key={x} className="ct-chip aviso">{x}</span>)}
        <span><Link to={`/fiscalizacion?jornada=${encodeURIComponent(f.id)}`}><strong>{f.nombreRuta}</strong></Link>{f.placa ? ` · ${f.placa}` : ''}</span>
        <span className="ct-suave">{f.empresa} · {fechaHoraBolivia(f.inicioProgramado)}</span></li>)}</ul>}
    <p className="ct-suave">Señales descriptivas para priorizar la revisión humana; no determinan cumplimiento.</p>
  </section>;
}

function ActividadReciente({ filas }: { filas: JornadaOperativa[] }) {
  const eventos = filas.flatMap(f => [
    f.finRegistrado ? { t: f.finRegistrado, texto: `Fin registrado · ${f.placa ?? ''} · ${f.nombreRuta}`, id: f.id } : null,
    f.inicioRegistrado ? { t: f.inicioRegistrado, texto: `Inicio registrado · ${f.placa ?? ''} · ${f.nombreRuta}`, id: f.id } : null,
  ].filter(Boolean) as { t: string; texto: string; id: string }[]).sort((a, b) => b.t.localeCompare(a.t)).slice(0, 7);
  if (!eventos.length) return null;
  return <section className="ct-tarjeta" aria-label="Actividad reciente"><h3>Actividad reciente</h3>
    <ul className="ct-lista-simple">{eventos.map(e => <li key={e.t + e.id}><span className="ct-suave ct-mono">{fechaHoraBolivia(e.t)}</span> · <Link to={`/trayectorias?jornada=${encodeURIComponent(e.id)}`}>{e.texto}</Link></li>)}</ul>
  </section>;
}

function TableroMunicipal({ verEmpresas, verMonitoreo }: { verEmpresas: boolean; verMonitoreo: boolean }) {
  const { accesos } = useCapacidades();
  const inicial = useMemo(() => rangoMesBolivia(), []);
  const [filtros, setFiltros] = useState(inicial), [aplicados, setAplicados] = useState(inicial);
  const [empresas, setEmpresas] = useState<EmpresaOperadora[]>([]), [periodos, setPeriodos] = useState<PeriodoServicio[]>([]);
  const [reporte, setReporte] = useState<ReporteServicio | null>(null), [tabla, setTabla] = useState<TablaJornadas | null>(null);
  const [error, setError] = useState(''), [cargando, setCargando] = useState(false), [revision, setRevision] = useState(0);
  useEffect(() => {
    if (!verEmpresas) return;
    const a = new AbortController();
    apiRegistroOperativo.empresas(a.signal).then(r => { if (!a.signal.aborted) setEmpresas(r); }).catch(() => undefined);
    return () => a.abort();
  }, [verEmpresas]);
  useEffect(() => {
    setPeriodos([]);
    if (!filtros.empresaId) return;
    const a = new AbortController();
    apiRegistroOperativo.periodos(filtros.empresaId, a.signal).then(r => { if (!a.signal.aborted) setPeriodos(r); }).catch(() => undefined);
    return () => a.abort();
  }, [filtros.empresaId]);
  useEffect(() => {
    const a = new AbortController(); setCargando(true); setError('');
    void Promise.allSettled([
      apiReportesServicio.resumen(aplicados, a.signal).then(r => { if (!Array.isArray(r?.recuentos)) throw new Error('Resumen no disponible'); if (!a.signal.aborted) setReporte(r); }),
      apiReportesServicio.jornadas(aplicados, a.signal).then(r => { if (!Array.isArray(r?.jornadas) || !r.fuentes) throw new Error('Tabla no disponible'); if (!a.signal.aborted) setTabla(r); }),
    ]).then(res => {
      if (a.signal.aborted) return;
      if (res.some(r => r.status === 'rejected')) setError('Una consulta no está disponible. Revise los filtros (máximo 93 días para la tabla) o abra el área correspondiente.');
      setCargando(false);
    });
    return () => a.abort();
  }, [aplicados, revision]);
  const recuentos = reporte?.recuentos ?? [];
  const filas = tabla?.jornadas ?? [];
  const embudo = tabla ? [
    { nombre: 'Programadas', valor: filas.length },
    { nombre: 'Con recursos asignados', valor: filas.filter(f => f.placa).length },
    ...(tabla.fuentes.ejecucion ? [{ nombre: 'Con inicio registrado', valor: filas.filter(f => f.ejecucion && f.ejecucion !== 'SIN_INICIO_REGISTRADO').length },
      { nombre: 'Con fin registrado', valor: filas.filter(f => f.ejecucion === 'FIN_REGISTRADO').length }] : []),
    ...(tabla.fuentes.gps ? [{ nombre: 'Con evidencia GPS', valor: filas.filter(f => (f.muestrasGps ?? 0) > 0).length }] : []),
    ...(tabla.fuentes.fiscalizacion ? [{ nombre: 'Con inspección', valor: filas.filter(f => (f.inspecciones ?? 0) > 0).length }] : []),
  ] : [];
  return <section className="ct-resumen-operativo" aria-label="Resumen del servicio">
    <header><h2>Resumen del servicio</h2><button type="button" className="boton boton-secundario" disabled={cargando} onClick={() => setRevision(r => r + 1)}><Icono nombre="actualizar" tamano={17} />Actualizar resumen</button></header>
    <form className="ct-filtros-tablero ct-herramientas" onSubmit={e => { e.preventDefault(); setAplicados(filtros); }} aria-label="Filtros del resumen">
      <label>Desde<input type="date" required value={filtros.desde} onChange={e => setFiltros({ ...filtros, desde: e.target.value })} /></label>
      <label>Hasta<input type="date" required value={filtros.hasta} onChange={e => setFiltros({ ...filtros, hasta: e.target.value })} /></label>
      {verEmpresas && <label>Empresa<select value={filtros.empresaId} onChange={e => setFiltros({ ...filtros, empresaId: e.target.value, periodoId: '' })}>
        <option value="">Todas</option>{empresas.map(e => <option key={e.id} value={e.id}>{e.razonSocial}</option>)}</select></label>}
      {verEmpresas && <label>Período<select value={filtros.periodoId} disabled={!filtros.empresaId} onChange={e => setFiltros({ ...filtros, periodoId: e.target.value })}>
        <option value="">Todos</option>{periodos.map(p => <option key={p.id} value={p.id}>{periodoBolivia(p.fechaInicio, p.fechaFin)}</option>)}</select></label>}
      <button type="submit" className="boton boton-primario" disabled={cargando}>Aplicar</button>
      <span className="ct-herramientas-resumen">Fecha de servicio · hora de Bolivia</span>
    </form>
    {cargando && <Carga texto="Consultando registros autorizados…" />}
    {error && <EstadoError mensaje={error} reintentar={() => setRevision(r => r + 1)} />}
    {reporte && <>
      {/* Una pregunta por bloque: 5 indicadores principales; los demás recuentos quedan en una fila compacta. */}
      {([['ct-kpis', PRIMARIAS], ['ct-metricas-secundarias', Object.keys(CORTOS).filter(c => !PRIMARIAS.includes(c))]] as [string, string[]][]).map(([clase, claves]) =>
        <dl key={clase} className={clase} aria-label={clase === 'ct-kpis' ? 'Recuentos del período' : 'Otros recuentos del período'}>
        {recuentos.filter(r => claves.includes(r.clave)).sort((a, b) => claves.indexOf(a.clave) - claves.indexOf(b.clave)).map(r => { const destino = destinoMetrica(r.clave, aplicados, accesos); return <div key={r.clave} title={r.definicion} className={destino ? 'ct-metrica-enlace' : undefined}>
          <dt>{destino ? <Link to={destino}>{CORTOS[r.clave]}</Link> : CORTOS[r.clave]}</dt>
          <dd>{r.cantidad ?? '—'}</dd>
          {r.estado === 'ACCESO_NO_PERMITIDO' && <small>sin acceso a la fuente</small>}
          {r.estado === 'NO_APLICA' && <small>no aplica al filtro</small>}
          {clase === 'ct-kpis' && r.estado !== 'ACCESO_NO_PERMITIDO' && r.estado !== 'NO_APLICA' && <small>{UNIDADES[r.clave]}</small>}
        </div>; })}
      </dl>)}
      <p className="ct-suave">{fechaBolivia(reporte.filtros.desde + 'T12:00:00Z')} – {fechaBolivia(reporte.filtros.hasta + 'T12:00:00Z')} · Cada jornada es un servicio individual (ruta, vehículo y responsable). Recuentos descriptivos: no expresan cumplimiento. <Link to="/reportes-servicio">Definiciones</Link></p>
    </>}
    {tabla && <div className="ct-tablero-principal">
      <div>
        {verMonitoreo && <MapaOperativo />}
        <PorDia filas={filas} gps={tabla.fuentes.gps} />
      </div>
      <div>
        <RequierenRevision filas={filas} fuentes={tabla.fuentes} />
        <ActividadReciente filas={filas} />
      </div>
    </div>}
    {tabla && <div className="ct-tablero-grilla">
      <figure className="ct-tarjeta ct-grafico" aria-labelledby="titulo-embudo">
        <figcaption id="titulo-embudo"><strong>Jornadas del filtro: programación y registros</strong>
          <span className="ct-suave"> · cada barra cuenta jornadas con ese registro; no mide cumplimiento</span></figcaption>
        <BarrasHorizontales datos={embudo} total={filas.length} />
        {!tabla.fuentes.ejecucion && <p className="ct-suave">La ejecución registrada requiere permiso de monitoreo; no se muestra.</p>}
      </figure>
      <div className="ct-tarjeta">
        <h3>Actuaciones registradas</h3>
        <dl className="ct-detalle-lista">
          <dt>Incidencias</dt><dd>{tabla.fuentes.correctivas ? suma(filas, 'incidencias') : 'sin acceso'}</dd>
          <dt>Inspecciones</dt><dd>{tabla.fuentes.fiscalizacion ? suma(filas, 'inspecciones') : 'sin acceso'}</dd>
          <dt>Jornadas con resultado humano</dt><dd>{tabla.fuentes.fiscalizacion ? filas.filter(f => f.fiscalizada).length : 'sin acceso'}</dd>
          <dt>Acciones correctivas</dt><dd>{tabla.fuentes.correctivas ? suma(filas, 'correctivas') : 'sin acceso'}</dd>
          <dt>· con respuesta de la empresa</dt><dd>{tabla.fuentes.correctivas ? suma(filas, 'correctivasRespondidas') : '—'}</dd>
          <dt>· verificadas</dt><dd>{tabla.fuentes.correctivas ? suma(filas, 'correctivasVerificadas') : '—'}</dd>
        </dl>
        <p className="ct-suave">La determinación de cumplimiento es humana y no se resume aquí; aún no existe un catálogo oficial de resultados.</p>
      </div>
    </div>}
    {tabla && <TablaOperativa tabla={tabla} />}
  </section>;
}

function suma(filas: JornadaOperativa[], campo: 'incidencias' | 'inspecciones' | 'correctivas' | 'correctivasRespondidas' | 'correctivasVerificadas') {
  return filas.reduce((t, f) => t + (f[campo] ?? 0), 0);
}

/** Barras horizontales de una sola serie (un tono), con valor rotulado y título accesible por barra. */
function BarrasHorizontales({ datos, total }: { datos: { nombre: string; valor: number }[]; total: number }) {
  const maximo = Math.max(1, total, ...datos.map(d => d.valor));
  return <ul className="ct-barras" role="list">
    {datos.map(d => <li key={d.nombre} title={`${d.nombre}: ${d.valor} de ${total} jornadas`}>
      <span className="ct-barras-nombre">{d.nombre}</span>
      <span className="ct-barras-pista" aria-hidden="true"><span className="ct-barras-valor" style={{ width: `${(d.valor / maximo) * 100}%` }} /></span>
      <span className="ct-barras-cifra">{d.valor}</span>
    </li>)}
  </ul>;
}

function TablaOperativa({ tabla }: { tabla: TablaJornadas }) {
  const [buscar, setBuscar] = useState(''), [pagina, setPagina] = useState(0), [completa, setCompleta] = useState(false);
  // Por defecto solo las 8 más recientes; la tabla completa queda disponible bajo demanda (con búsqueda y paginación).
  const filas = tabla.jornadas.filter(f => `${f.nombreRuta} ${f.codigoRuta} ${f.empresa} ${f.placa ?? ''}`.toLowerCase().includes(buscar.trim().toLowerCase()))
    .sort((a, b) => b.inicioProgramado.localeCompare(a.inicioProgramado));
  const porPagina = completa ? 25 : 8;
  const visibles = filas.slice(pagina * porPagina, pagina * porPagina + porPagina);
  return <section aria-label="Jornadas del filtro" className="ct-tabla-operativa ct-tarjeta">
    <div className="ct-cabecera-tarjeta"><h3>{completa ? `Jornadas del filtro (${filas.length}${tabla.truncada ? '+, primeras 200' : ''})` : 'Jornadas recientes'}</h3>
      <span className="ct-encabezado-acciones">
      {completa && <><label className="visualmente-oculto" htmlFor="buscar-jornada-tablero">Buscar jornada</label>
      <input id="buscar-jornada-tablero" type="search" placeholder="Ruta, empresa o placa" value={buscar} onChange={e => { setBuscar(e.target.value); setPagina(0); }} /></>}
      {filas.length > 8 && <button type="button" className="boton boton-secundario" onClick={() => { setCompleta(!completa); setPagina(0); setBuscar(''); }}>{completa ? 'Mostrar solo recientes' : `Ver las ${filas.length} jornadas`}</button>}
      </span></div>
    <div className="ct-tabla-contenedor"><table className="ct-tabla-compacta ct-tabla-evidencia">
      <thead><tr><th>Programada</th><th>Ruta</th><th>Empresa</th><th>Vehículo</th><th>Ejecución registrada</th><th className="ct-num">GPS</th><th className="ct-num">Incid.</th><th className="ct-num">Inspec.</th><th className="ct-num">Correctivas</th><th></th></tr></thead>
      <tbody>{visibles.map(f => <tr key={f.id}>
        <td data-etiqueta="Programada" className="ct-mono">{fechaHoraBolivia(f.inicioProgramado)}{!f.vigente && <><br /><span className="ct-chip">Sustituida</span></>}</td>
        <td data-etiqueta="Ruta">{f.nombreRuta}<br /><span className="ct-suave">{f.codigoRuta} v{f.numeroVersion}</span></td>
        <td data-etiqueta="Empresa">{f.empresa}</td>
        <td data-etiqueta="Vehículo">{f.placa ?? <span className="ct-suave">Sin asignar</span>}</td>
        <td data-etiqueta="Ejecución">{f.ejecucion ? <span className={`ct-chip ${EJECUCION[f.ejecucion].clase}`}>{EJECUCION[f.ejecucion].texto}</span> : <span className="ct-suave">—</span>}
          {f.inicioRegistrado && <span className="ct-suave"> {horaBolivia(f.inicioRegistrado)}{f.finRegistrado ? `–${horaBolivia(f.finRegistrado)}` : ''}</span>}</td>
        <td data-etiqueta="GPS" className="ct-num">{f.muestrasGps ?? '—'}{f.ultimaCaptura && <><br /><span className="ct-suave">{horaBolivia(f.ultimaCaptura)}</span></>}</td>
        <td data-etiqueta="Incidencias" className="ct-num">{f.incidencias ?? '—'}</td>
        <td data-etiqueta="Inspecciones" className="ct-num">{f.inspecciones ?? '—'}{f.fiscalizada && <><br /><span className="ct-chip ok">Resultado humano</span></>}</td>
        <td data-etiqueta="Correctivas" className="ct-num">{f.correctivas == null ? '—' : `${f.correctivas}${f.correctivas ? ` · ${f.correctivasRespondidas} resp. · ${f.correctivasVerificadas} verif.` : ''}`}</td>
        <td data-etiqueta="Abrir"><Link to={`/trayectorias?jornada=${encodeURIComponent(f.id)}`}>Trayectoria</Link> · <Link to={`/fiscalizacion?jornada=${encodeURIComponent(f.id)}`}>Expediente</Link></td>
      </tr>)}</tbody></table></div>
    {!filas.length && <p className="ct-suave">Sin jornadas para este filtro.</p>}
    {completa && filas.length > porPagina && <div className="ct-paginacion"><button disabled={!pagina} onClick={() => setPagina(pagina - 1)}>Anterior</button>
      <span className="ct-suave">Página {pagina + 1} de {Math.ceil(filas.length / porPagina)}</span>
      <button disabled={(pagina + 1) * porPagina >= filas.length} onClick={() => setPagina(pagina + 1)}>Siguiente</button></div>}
    <p className="ct-suave">«—» indica que su cuenta no tiene permiso sobre esa fuente (no significa cero). Los enlaces abren vistas con su propio permiso.</p>
  </section>;
}

function Metrica({ a, t, v }: { a: string; t: string; v: number }) {
  return <div className="ct-metrica-enlace"><dt><Link to={a}>{t}</Link></dt><dd>{v}</dd></div>;
}

function PosicionesEmpresa({ token, periodo }: { token: string; periodo: string }) {
  const navegar = useNavigate();
  const [vista, setVista] = useState<VistaMonitoreo | null>(null), [aviso, setAviso] = useState(''), [elegida, setElegida] = useState('');
  useEffect(() => { const a = new AbortController(); gpsEmpresaApi.monitoreo(token, periodo, a.signal).then(v => { if (!a.signal.aborted && Array.isArray(v?.jornadas)) setVista(v); }).catch(() => undefined); return () => a.abort(); }, [token, periodo]);
  return <section className="ct-tarjeta" aria-label="Últimas posiciones de mi empresa">
    <div className="ct-cabecera-tarjeta"><h3>Últimas posiciones ({vista?.jornadas.length ?? 0})</h3><Link to="/empresa/monitoreo">Monitoreo de mi empresa</Link></div>
    {aviso && <p className="ct-suave">{aviso}</p>}
    {vista && <MapaMonitoreo jornadas={unaPorVehiculo(vista.jornadas)} seleccion={elegida} ahora={Date.parse(vista.consultadoEn)} umbral={vista.umbralAntiguedadSegundos} aviso={setAviso} seleccionar={setElegida} />}
    {vista && (() => { const e = vista.jornadas.find(j => j.contexto.jornadaId === elegida); return e ? <PanelVehiculoJornada d={contextoDesdeMonitoreo(e)} ahora={Date.parse(vista.consultadoEn)}
      acciones={{ centrar: () => navegar('/empresa/monitoreo') }} /> : null; })()}
    <p className="ct-suave">Evidencia técnica de su período concedido; la fiscalización corresponde al GAMW.</p>
  </section>;
}

/** Panel de la empresa: solo con APIs y concesiones de período existentes; nunca datos de otras empresas. */
function TableroEmpresa({ jornadas, correctivas, equipo, gps }: { jornadas: boolean; correctivas: boolean; equipo: boolean; gps: boolean }) {
  const { sesion } = useSesionActual();
  const token = sesion?.tokenAcceso ?? '';
  const [contextos, setContextos] = useState<ContextoEmpresa[]>([]), [periodo, setPeriodo] = useState('');
  const [plan, setPlan] = useState<PlanEmpresa[] | null>(null), [acciones, setAcciones] = useState<ResumenEmpresa[] | null>(null), [datosEquipo, setEquipo] = useState<EquipoEmpresa | null>(null);
  const [error, setError] = useState(''), [revision, setRevision] = useState(0);
  useEffect(() => {
    const a = new AbortController();
    apiPersonal.contextos(a.signal).then(r => { if (!a.signal.aborted && Array.isArray(r)) { setContextos(r); setPeriodo(p => p || r[0]?.id || ''); } }).catch(() => undefined);
    return () => a.abort();
  }, [revision]);
  useEffect(() => {
    const a = new AbortController(); setError('');
    const consultas: Promise<unknown>[] = [];
    setPlan(null); setAcciones(null);
    if (jornadas && token) consultas.push((async () => {
      const registros = new Map<string, PlanEmpresa>(); let desde = 0;
      for (;;) {
        a.signal.throwIfAborted();
        const r = await jornadasEmpresaApi.listar(token, desde, a.signal);
        if (!Array.isArray(r?.jornadas)) throw new Error('Consulta no disponible.');
        r.jornadas.forEach(j => registros.set(j.id, j));
        if (r.siguiente == null) break;
        if (r.siguiente <= desde) throw new Error('La consulta no pudo completarse.');
        desde = r.siguiente;
      }
      if (!a.signal.aborted) setPlan([...registros.values()]);
    })());
    if (correctivas && token) consultas.push((async () => {
      const registros = new Map<string, ResumenEmpresa>(); let desde = 0;
      for (;;) {
        a.signal.throwIfAborted();
        const r = await correctivasEmpresaApi.listar(token, desde, a.signal);
        if (!Array.isArray(r?.acciones)) throw new Error('Consulta no disponible.');
        r.acciones.forEach(c => registros.set(c.id, c));
        if (r.siguiente == null) break;
        if (r.siguiente <= desde) throw new Error('La consulta no pudo completarse.');
        desde = r.siguiente;
      }
      if (!a.signal.aborted) setAcciones([...registros.values()]);
    })());
    if (equipo && periodo) consultas.push(apiPersonal.equipo(periodo, a.signal).then(r => { if (!a.signal.aborted && Array.isArray(r?.personal)) setEquipo(r); }));
    void Promise.allSettled(consultas).then(r => { if (!a.signal.aborted && r.some(x => x.status === 'rejected')) setError('Una consulta de su empresa no está disponible.'); });
    return () => a.abort();
  }, [jornadas, correctivas, equipo, periodo, token, revision]);
  const delPeriodo = (plan ?? []).filter(j => !periodo || j.periodoServicioId === periodo);
  const hoy = rangoMesBolivia().hasta;
  const proximas = delPeriodo.filter(j => j.vigente && j.inicioProgramado.slice(0, 10) >= hoy).sort((a, b) => a.inicioProgramado.localeCompare(b.inicioProgramado));
  const contexto = contextos.find(c => c.id === periodo);
  return <section className="ct-resumen-operativo" aria-label="Resumen de mi empresa">
    <header><h2>Mi empresa{contexto ? ` · ${contexto.empresa}` : ''}</h2><button onClick={() => setRevision(r => r + 1)}>Actualizar</button></header>
    {contextos.length > 1 && <label>Período<select value={periodo} onChange={e => setPeriodo(e.target.value)}>{contextos.map(c => <option key={c.id} value={c.id}>{c.empresa} · {periodoBolivia(c.fechaInicio, c.fechaFin)}</option>)}</select></label>}
    {contexto && <p className="ct-suave">Período autorizado {periodoBolivia(contexto.fechaInicio, contexto.fechaFin)} (hora de Bolivia). Solo se muestran registros de este período.</p>}
    {error && <EstadoError mensaje={error} reintentar={() => setRevision(r => r + 1)} />}
    {/* Cada métrica abre su espacio autorizado conservando el período seleccionado. */}
    <dl className="ct-kpis">
      {plan && <><Metrica a={`/empresa/jornadas?periodo=${periodo}`} t="Servicios programados" v={delPeriodo.filter(j => j.vigente).length} />
        <Metrica a={`/empresa/jornadas?periodo=${periodo}`} t="Próximas" v={proximas.length} />
        <Metrica a={`/empresa/jornadas?periodo=${periodo}`} t="Sin recursos asignados" v={delPeriodo.filter(j => j.vigente && j.estadoAsignacion === 'SIN_ASIGNACIONES').length} />
        <Metrica a={`/empresa/jornadas?periodo=${periodo}`} t="Reprogramadas" v={delPeriodo.filter(j => !j.vigente).length} /></>}
      {acciones && <Metrica a="/empresa/correctivas" t="Correctivas por atender o consultar" v={acciones.filter(a => !periodo || a.periodoServicioId === periodo).length} />}
      {datosEquipo && <><Metrica a="/mi-empresa" t="Personal vigente" v={datosEquipo.personal.filter(p => p.activo).length} />
        <Metrica a="/mi-empresa" t="Vehículos vinculados" v={datosEquipo.vehiculos.filter(v => v.vinculoActivo).length} />
        <Metrica a="/mi-empresa" t="Personal sin cuenta" v={datosEquipo.personal.filter(p => p.activo && p.estadoAcceso === 'SIN_CUENTA').length} /></>}
    </dl>
    <div className="ct-tablero-grilla">
      {plan && <div className="ct-tarjeta"><h3>Próximos servicios</h3>
        {!proximas.length ? <p className="ct-suave">Sin servicios próximos programados.</p>
          : <ul className="ct-lista-simple">{proximas.slice(0, 6).map(j => <li key={j.id}><strong>{fechaHoraBolivia(j.inicioProgramado)}</strong> · {j.ruta} v{j.numeroVersion}
            <br /><span className={`ct-chip ${j.estadoAsignacion === 'CON_ASIGNACION' ? 'ok' : 'aviso'}`}>{j.estadoAsignacion === 'CON_ASIGNACION' ? `Asignada${j.asignaciones.find(a => !a.vigenteHasta) ? ` · ${j.asignaciones.find(a => !a.vigenteHasta)!.placa}` : ''}` : 'Sin recursos asignados'}</span></li>)}</ul>}
        <Link to="/empresa/jornadas">Programación de empresa</Link></div>}
      {acciones && <div className="ct-tarjeta"><h3>Acciones correctivas recientes</h3>
        {!acciones.length ? <p className="ct-suave">Sin acciones correctivas en sus períodos.</p>
          : <ul className="ct-lista-simple">{acciones.slice(0, 5).map(a => <li key={a.id}><strong>{fechaBolivia(a.creadaEn)}</strong> · {a.descripcion.slice(0, 90)}</li>)}</ul>}
        <Link to="/empresa/correctivas">Atención de correctivas</Link></div>}
      {gps && periodo && <PosicionesEmpresa token={token} periodo={periodo} />}
    </div>
  </section>;
}
