import { Link } from 'react-router-dom';
import { useCapacidades } from '../../app/capacidades';
import { antiguedadLegible, coordenadaLegible, duracionLegible, fechaHoraBolivia, horaBolivia, metrosLegible } from '../../shared/ui/fecha';

/** Datos normalizados de vehículo y jornada (solo lo autorizado y registrado; lo ausente se omite o se muestra «—»). */
export interface ContextoVehiculoJornada {
  jornadaId: string; placa: string | null; color?: string; empresa: string; periodo?: string | null;
  responsable?: string | null; ruta: string; codigoRuta: string; numeroVersion: number;
  inicioProgramado: string; finProgramado?: string | null;
  ejecucion?: string | null; inicioRegistrado?: string | null; finRegistrado?: string | null;
  ultimaCaptura?: string | null; ultimaRecepcion?: string | null; precisionMetros?: number | null; posicion?: [number, number] | null;
  muestras?: number | null; distanciaEstimadaMetros?: number | null; longitudPlanificadaMetros?: number | null;
  intervalosSinMuestras?: number | null; huecoSegundos?: number | null; incidencias?: number | null; aviso?: string | null;
  fuenteAsignacion?: 'evidencia' | 'programacion';
}
/** Adaptador único desde una jornada en ejecución (monitoreo municipal o de empresa). */
export function contextoDesdeMonitoreo(j: import('./posicion/api/monitoreo').JornadaMonitoreada, aviso?: string): ContextoVehiculoJornada {
  const p = j.ultimaPosicion;
  return { jornadaId: j.contexto.jornadaId, placa: j.placa, empresa: j.contexto.empresaOperadora, ruta: j.contexto.nombreRuta, codigoRuta: j.contexto.codigoRuta,
    numeroVersion: j.contexto.numeroVersion, responsable: j.responsable ?? null, inicioProgramado: j.contexto.inicioProgramado, finProgramado: j.contexto.finProgramado, ejecucion: 'INICIO_REGISTRADO',
    inicioRegistrado: j.inicioRegistrado, finRegistrado: null, ultimaCaptura: p?.capturadoEn ?? null, ultimaRecepcion: p?.recibidoEn ?? null,
    precisionMetros: p?.precisionMetros ?? null, posicion: p ? [p.longitud, p.latitud] : null, aviso: aviso ?? null };
}
/** Adaptador único desde el mapa del día (incluye responsable histórico, período e incidencias). */
export function contextoDesdeMapaDia(j: import('./dia/api/mapaDia').JornadaDia, huecoSegundos?: number, color?: string, conEjecucion = true): ContextoVehiculoJornada {
  return { jornadaId: j.id, placa: j.placa, color, empresa: j.empresa, periodo: `${j.periodoInicio.split('-').reverse().join('/')} – ${j.periodoFin.split('-').reverse().join('/')}`,
    responsable: j.conductor, ruta: j.nombreRuta, codigoRuta: j.codigoRuta, numeroVersion: j.numeroVersion, inicioProgramado: j.inicioProgramado, finProgramado: j.finProgramado,
    ejecucion: j.ejecucion, ...(conEjecucion ? { inicioRegistrado: j.inicioRegistrado, finRegistrado: j.finRegistrado } : {}),
    ultimaCaptura: j.gps.ultima, ultimaRecepcion: j.gps.ultimaRecepcion, precisionMetros: j.gps.ultimaPrecisionMetros, muestras: j.gps.muestras,
    distanciaEstimadaMetros: j.gps.distanciaEstimadaMetros, longitudPlanificadaMetros: j.longitudPlanificadaMetros, intervalosSinMuestras: j.gps.intervalosSinMuestras,
    huecoSegundos, incidencias: j.incidencias, fuenteAsignacion: j.gps.muestras > 0 || conEjecucion && j.ejecucion !== null && j.ejecucion !== 'SIN_INICIO_REGISTRADO' ? 'evidencia' : 'programacion' };
}
const EJECUCION: Record<string, string> = { SIN_INICIO_REGISTRADO: 'Sin inicio registrado', INICIO_REGISTRADO: 'Iniciada (sin FIN)', FIN_REGISTRADO: 'Finalizada' };

/**
 * Panel único de contexto (monitoreo, mapa del día, tableros, empresa). El responsable es la persona de la ASIGNACIÓN de la
 * jornada (histórica), no el personal vigente. No se muestra supervisor: no existe relación histórica jornada-supervisor.
 */
export function PanelVehiculoJornada({ d, ahora = Date.now(), acciones }: { d: ContextoVehiculoJornada; ahora?: number;
  acciones?: { centrar?: () => void; aislar?: () => void; todasDelVehiculo?: () => void } }) {
  const { accesos } = useCapacidades();
  const puede = (r: string) => accesos[r] === 'permitido' || accesos[r] === 'sin-verificar';
  const q = `?jornada=${encodeURIComponent(d.jornadaId)}`;
  return <section className="ct-tarjeta ct-panel-contexto" aria-label="Vehículo y jornada seleccionados">
    <header><span className="ct-sig-color" style={{ background: d.color ?? '#0D7965' }} aria-hidden="true" />
      <div><h2>{d.placa ?? 'Sin vehículo asignado'}</h2><p className="ct-suave">{d.ruta} · {d.codigoRuta} v{d.numeroVersion}</p></div>
      {d.ejecucion && <span className={`ct-chip ${d.ejecucion === 'FIN_REGISTRADO' ? 'ok' : d.ejecucion === 'INICIO_REGISTRADO' ? 'aviso' : ''}`}>{EJECUCION[d.ejecucion] ?? d.ejecucion}</span>}
    </header>
    {d.aviso && <p role="status" className="ct-chip alerta">{d.aviso}</p>}
    <h3>Identificación</h3>
    <dl className="ct-detalle-lista">
      <dt>Responsable asignado</dt><dd className="ct-responsable-destacado" title="Asignación histórica del servicio"><strong>{d.responsable ?? 'Responsable no informado'}</strong></dd>
      <dt>Empresa</dt><dd>{d.empresa}</dd>
      {d.periodo && <><dt>Período</dt><dd>{d.periodo}</dd></>}
    </dl>
    <h3>Operación</h3>
    <dl className="ct-detalle-lista">
      <dt>Programada</dt><dd>{fechaHoraBolivia(d.inicioProgramado)}{d.finProgramado ? ` – ${horaBolivia(d.finProgramado)}` : ''}</dd>
      {d.inicioRegistrado !== undefined && <><dt>Registrada</dt><dd>{d.inicioRegistrado ? horaBolivia(d.inicioRegistrado) : '—'}{d.finRegistrado ? ` – ${horaBolivia(d.finRegistrado)}` : d.inicioRegistrado ? ' · sin FIN' : ''}</dd></>}
      {d.ultimaCaptura !== undefined && <><dt>Última captura</dt><dd>{d.ultimaCaptura ? `${fechaHoraBolivia(d.ultimaCaptura)} (${antiguedadLegible(d.ultimaCaptura, ahora)})` : '—'}</dd></>}
      {d.muestras != null && <><dt>Muestras GPS</dt><dd>{d.muestras}</dd></>}
      {d.distanciaEstimadaMetros != null && (d.muestras ?? 0) > 1 && <><dt>Distancia estimada</dt><dd>{metrosLegible(d.distanciaEstimadaMetros)} <span className="ct-suave">(aprox.)</span></dd></>}
      {d.longitudPlanificadaMetros != null && <><dt>Longitud planificada</dt><dd>{metrosLegible(d.longitudPlanificadaMetros)}</dd></>}
      {d.intervalosSinMuestras != null && <><dt>Intervalos sin muestras</dt><dd>{d.intervalosSinMuestras}{d.huecoSegundos ? ` (> ${duracionLegible(d.huecoSegundos)}, parámetro técnico)` : ''}</dd></>}
      {d.incidencias !== undefined && <><dt>Incidencias</dt><dd>{d.incidencias == null ? 'Sin acceso' : d.incidencias}</dd></>}
    </dl>
    <details><summary>Detalles de captura y responsabilidad</summary><dl className="ct-detalle-lista">
      {d.fuenteAsignacion && <><dt>Origen de la responsabilidad</dt><dd>{d.fuenteAsignacion === 'evidencia' ? 'Asignación vinculada a la última evidencia registrada.' : 'Recursos de la programación.'}</dd></>}
      {d.ultimaRecepcion && <><dt>Recepción</dt><dd>{fechaHoraBolivia(d.ultimaRecepcion)}</dd></>}
      {d.precisionMetros != null && <><dt>Precisión</dt><dd>±{Math.round(d.precisionMetros)} m</dd></>}
      {d.posicion && <><dt>Posición</dt><dd className="ct-mono">{coordenadaLegible(d.posicion[0], d.posicion[1])}</dd></>}
    </dl></details>
    {acciones && <div className="ct-acciones-contexto">
      {acciones.centrar && <button type="button" onClick={acciones.centrar}>Centrar en el mapa</button>}
      {acciones.aislar && <button type="button" onClick={acciones.aislar}>Aislar este vehículo</button>}
      {acciones.todasDelVehiculo && <button type="button" onClick={acciones.todasDelVehiculo}>Ver sus jornadas del día</button>}
    </div>}
    <nav className="ct-acciones-contexto" aria-label="Abrir">
      {puede('/trayectorias') && <Link to={`/trayectorias${q}`}>Trayectoria</Link>}
      {puede('/revision-gps') && <Link to={`/revision-gps${q}`}>Revisión GPS</Link>}
      {puede('/fiscalizacion') && <Link to={`/fiscalizacion${q}`}>Expediente</Link>}
      {puede('/correctivas') && <Link to={`/correctivas${q}`}>Incidencias y correctivas</Link>}
      {accesos['/reportes-servicio']==='permitido' && <Link to={`/reportes-servicio?tipo=SERVICIO&servicioId=${encodeURIComponent(d.jornadaId)}&desde=${new Date(Date.parse(d.inicioProgramado)-4*3600000).toISOString().slice(0,10)}&hasta=${new Date(Date.parse(d.inicioProgramado)-4*3600000).toISOString().slice(0,10)}`}>Preparar reporte</Link>}
    </nav>
    <p className="ct-suave">Evidencia técnica: no determina recolección ni cumplimiento.</p>
  </section>;
}
