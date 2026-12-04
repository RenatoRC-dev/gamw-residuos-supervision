import { SelectorColectiva } from '../../planificacion/jornadas/componentes/SelectorColectiva';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import type { Feature, FeatureCollection } from 'geojson';
import { useSesionActual } from '../../administracion/identidad/aplicacion/contextoAutenticacion';
import { crearMapaDia, type CapaDia } from '../../../shared/map/adaptadorMapaDia';
import { referenciasApi, type ReferenciaEspacial } from '../../planificacion/referencias/api/referenciasEspaciales';
import { PestanasMonitoreo } from '../PestanasMonitoreo';
import { colorDe, mapaDiaApi, type JornadaDia, type MapaDia } from './api/mapaDia';
import { fechaBolivia, fechaHoraBolivia, horaBolivia } from '../../../shared/ui/fecha';
import { contextoDesdeMapaDia, PanelVehiculoJornada } from '../PanelVehiculoJornada';
import { ErrorHttp } from '../../../shared/api/http';
import { Icono } from '../../../shared/ui/Icono';

const hoyBolivia = () => new Date(Date.now() - 4 * 3600000).toISOString().slice(0, 10);
const EJECUCION: Record<string, string> = { SIN_INICIO_REGISTRADO: 'Sin inicio registrado', INICIO_REGISTRADO: 'Iniciada', FIN_REGISTRADO: 'Finalizada' };
const NOMBRES_CAPA: Record<CapaDia, string> = { planificadas: 'Rutas planificadas (versión de la jornada)', trayectorias: 'Trayectorias GPS observadas', muestras: 'Muestras GPS', ultimas: 'Última posición por jornada', referencias: 'Puntos de control y geocercas' };
type Comparacion = 'ambos' | 'plan' | 'gps';

/** Espacio SIG del día: todas las jornadas autorizadas de una fecha, comparación planificado/observado y capas independientes. */
export function PaginaMapaDia() {
  const { sesion } = useSesionActual();
  // La fecha llega desde tableros (?fecha=AAAA-MM-DD) y se conserva al navegar.
  const [parametros, setParametros] = useSearchParams();
  const colectiva = parametros.get('colectiva') ?? '';
  const [revision, setRevision] = useState(0);
  const [fecha, setFecha] = useState(() => /^\d{4}-\d{2}-\d{2}$/.test(parametros.get('fecha') ?? '') ? parametros.get('fecha')! : hoyBolivia()), [datos, setDatos] = useState<MapaDia | null>(null), [error, setError] = useState(''), [cargando, setCargando] = useState(false);
  const [referencias, setReferencias] = useState<ReferenciaEspacial[] | null>(null);
  const [empresa, setEmpresa] = useState(parametros.get('empresa')??''), [ruta, setRuta] = useState(parametros.get('ruta')??''), [estado, setEstado] = useState(parametros.get('estado')??''), [conGps, setConGps] = useState(parametros.get('gps')??''), [buscar, setBuscar] = useState(parametros.get('buscar')??'');
  useEffect(()=>{setParametros(p=>{const n=new URLSearchParams(p);Object.entries({empresa,ruta,estado,gps:conGps,buscar}).forEach(([k,v])=>v?n.set(k,v):n.delete(k));return n;},{replace:true});},[empresa,ruta,estado,conGps,buscar,setParametros]);
  const [ocultas, setOcultas] = useState<Set<string>>(new Set()), [seleccion, setSeleccion] = useState(''), [comparacion, setComparacion] = useState<Comparacion>('ambos');
  const [capas, setCapas] = useState<Record<CapaDia, boolean>>({ referencias: true, planificadas: true, trayectorias: true, muestras: false, ultimas: true });
  const [aviso, setAviso] = useState('');
  const [filtrosAbiertos, setFiltrosAbiertos] = useState(false);
  const [directorioAbierto, setDirectorioAbierto] = useState(true);
  const [expandidos, setExpandidos] = useState<Set<string>>(new Set());
  // Capas visibles por defecto en escritorio; en teléfono se pliegan para no cubrir el mapa.
  const [capasAbiertas, setCapasAbiertas] = useState(false);
  const nodo = useRef<HTMLDivElement>(null), mapa = useRef<ReturnType<typeof crearMapaDia> | null>(null), ajustar = useRef(true);

  useEffect(() => {
    const a = new AbortController(); setCargando(true); setError(''); setDatos(null); setOcultas(new Set()); setSeleccion(''); ajustar.current = true;
    mapaDiaApi.obtener(fecha, a.signal, colectiva).then(d => { if (!a.signal.aborted) { ajustar.current = true; setDatos(d); } })
      .catch(e => { if (!a.signal.aborted) setError(e instanceof ErrorHttp && e.estado === 403 ? 'Su cuenta no tiene autorización para consultar trayectorias.' : 'No se pudo consultar el mapa del día.'); })
      .finally(() => { if (!a.signal.aborted) setCargando(false); });
    return () => a.abort();
  }, [fecha, colectiva, revision]);
  useEffect(() => {
    if (!sesion) return; const a = new AbortController();
    referenciasApi.listar(sesion.tokenAcceso, 0, a.signal).then(r => { if (!a.signal.aborted) setReferencias(r.referencias); }).catch(() => { if (!a.signal.aborted) setReferencias(null); });
    return () => a.abort();
  }, [sesion]);
  const seleccionar = useCallback((id: string) => {setSeleccion(id);if(window.innerWidth<=1200)requestAnimationFrame(()=>nodo.current?.scrollIntoView({block:'start'}));}, []);
  useEffect(()=>{if(typeof window.matchMedia!=='function')return;const m=window.matchMedia('(max-width:1200px)');const atender=()=>{if(m.matches&&seleccion)nodo.current?.scrollIntoView({block:'start'});};m.addEventListener('change',atender);return()=>m.removeEventListener('change',atender);},[seleccion]);
  useEffect(() => {
    if (!nodo.current) return;
    try { mapa.current = crearMapaDia(nodo.current, setAviso, seleccionar); } catch { setAviso('No se pudo iniciar el mapa.'); }
    return () => { mapa.current?.destruir(); mapa.current = null; };
  }, [seleccionar]);

  const jornadas = datos?.jornadas ?? [];
  const filtradas = useMemo(() => jornadas.filter(j => (!empresa || j.empresaId === empresa) && (!ruta || j.rutaId === ruta) && (!estado || j.ejecucion === estado)
    && (!conGps || (conGps === 'si' ? j.gps.muestras > 0 : j.gps.muestras === 0))
    && (!buscar.trim() || `${j.placa ?? ''} ${j.conductor ?? ''} ${j.nombreRuta} ${j.codigoRuta}`.toLowerCase().includes(buscar.trim().toLowerCase()))), [jornadas, empresa, ruta, estado, conGps, buscar]);
  const visibles = useMemo(() => filtradas.filter(j => !ocultas.has(j.id)), [filtradas, ocultas]);
  // Una observación por vehículo: nunca un camión por cada servicio histórico.
  const ultimasPorVehiculo = useMemo(() => [...visibles.reduce((m, j) => {
    if (!j.vehiculoId || !j.gps.ultimaPosicion) return m;
    const previa = m.get(j.vehiculoId);
    if (!previa || j.gps.ultimaPosicion.capturadoEn > previa.gps.ultimaPosicion!.capturadoEn) m.set(j.vehiculoId, j);
    return m;
  }, new Map<string, JornadaDia>()).values()], [visibles]);
  const vehiculos = useMemo(() => [...filtradas.reduce((m, j) => m.set(j.vehiculoId ?? 'sin', [...(m.get(j.vehiculoId ?? 'sin') ?? []), j]), new Map<string, JornadaDia[]>())], [filtradas]);
  const clave = (j: JornadaDia) => j.vehiculoId ?? j.id;
  const versiones = new Set(visibles.map(j => j.rutaVersionId));

  useEffect(() => {
    const f = (geometry: Feature['geometry'], j: JornadaDia, extra = {}): Feature => ({ type: 'Feature', geometry, properties: { id: j.id, color: colorDe(clave(j)), etiqueta: `${j.placa ?? 'Sin vehículo'} · ${j.nombreRuta} · ${horaBolivia(j.inicioProgramado)}`, ...extra } });
    const fc = (features: Feature[]): FeatureCollection => ({ type: 'FeatureCollection', features });
    mapa.current?.mostrar({
      planificadas: fc(visibles.map(j => f(j.rutaPlanificada, j))),
      trayectorias: fc(visibles.flatMap(j => j.gps.tramos.filter(t => t.length > 1).map(t => f({ type: 'LineString', coordinates: t.map(m => [m.lon, m.lat]) }, j)))),
      muestras: fc(visibles.flatMap(j => j.gps.tramos.flat().map(m => f({ type: 'Point', coordinates: [m.lon, m.lat] }, j)))),
      ultimas: fc(ultimasPorVehiculo.flatMap(j => j.gps.ultimaPosicion ? [f({ type: 'Point', coordinates: [j.gps.ultimaPosicion.lon, j.gps.ultimaPosicion.lat] }, j)] : [])),
      referencias: fc((referencias ?? []).filter(r => versiones.has(r.rutaVersionId) && !r.vigenteHasta).map(r => ({ type: 'Feature', geometry: r.geometria, properties: { nombre: r.nombre } }))),
    }, ajustar.current, ultimasPorVehiculo.flatMap(j => j.gps.ultimaPosicion ? [{ id: j.id, placa: `${j.placa ?? '—'} ${horaBolivia(j.inicioProgramado).slice(0, 5)}`, color: colorDe(clave(j)),
      lon: j.gps.ultimaPosicion.lon, lat: j.gps.ultimaPosicion.lat, antigua: j.ejecucion !== 'INICIO_REGISTRADO',
      titulo: `${j.placa ?? 'Sin vehículo'} · ${j.nombreRuta} · última muestra ${fechaHoraBolivia(j.gps.ultimaPosicion.capturadoEn)}` }] : []));
    if (visibles.length) ajustar.current = false;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visibles, ultimasPorVehiculo, referencias]);
  useEffect(() => {
    mapa.current?.capas({ ...capas, planificadas: capas.planificadas && comparacion !== 'gps', trayectorias: capas.trayectorias && comparacion !== 'plan', muestras: capas.muestras && comparacion !== 'plan', ultimas: capas.ultimas && comparacion !== 'plan' });
  }, [capas, comparacion]);
  useEffect(() => { mapa.current?.seleccionar(seleccion); }, [seleccion]);

  const alternar = (ids: string[], mostrar: boolean) => setOcultas(o => { const n = new Set(o); ids.forEach(id => mostrar ? n.delete(id) : n.add(id)); return n; });
  const elegida = jornadas.find(j => j.id === seleccion) ?? null;
  const empresas = [...new Map(jornadas.map(j => [j.empresaId, j.empresa])).entries()], rutas = [...new Map(jornadas.map(j => [j.rutaId, `${j.codigoRuta} · ${j.nombreRuta}`])).entries()];
  const conteo: Record<CapaDia, number> = { planificadas: visibles.length, trayectorias: visibles.filter(j => j.gps.muestras > 1).length, muestras: visibles.reduce((t, j) => t + j.gps.muestras, 0),
    ultimas: ultimasPorVehiculo.length, referencias: (referencias ?? []).filter(r => versiones.has(r.rutaVersionId) && !r.vigenteHasta).length };

  const chipEjecucion = (j: JornadaDia) => j.ejecucion ? <span className={`ct-chip ${j.ejecucion === 'FIN_REGISTRADO' ? 'ok' : j.ejecucion === 'INICIO_REGISTRADO' ? 'aviso' : 'neutro'}`}>{EJECUCION[j.ejecucion]}</span> : null;
  const sinGps = (j: JornadaDia) => j.gps.muestras === 0 ? <span className="ct-chip neutro">Sin GPS</span> : null;
  const vehiculosVisibles = new Set(visibles.map(j => j.vehiculoId).filter(Boolean)).size;

  return <main className="ct-espacio-sig ct-mapa-dia">
    <PestanasMonitoreo activa="/monitoreo/mapa-dia" jornada={seleccion} />
    <header className="ct-encabezado">
      <div><h1>Mapa operativo del día</h1><p>Planificación y evidencia GPS autorizada.</p></div>
      {datos && <p className="ct-sig-resumen" aria-label="Resumen del día">
        <span><strong>{vehiculosVisibles}</strong> vehículos distintos</span><span><strong>{visibles.length}</strong> servicios individuales</span>
        <span><strong>{visibles.filter(j => j.gps.muestras > 0).length}</strong> con evidencia GPS</span><span>{fechaBolivia(datos.fecha)}</span></p>}
    </header>
    <form className="ct-herramientas" role="search" aria-label="Filtros del mapa" onSubmit={e => e.preventDefault()}>
      <SelectorColectiva valor={colectiva} fecha={fecha} cambiar={(id,dia) => { ajustar.current = true; if(dia)setFecha(dia); setParametros(p => { const n = new URLSearchParams(p); id ? n.set('colectiva', id) : n.delete('colectiva'); n.set('fecha', dia??fecha); return n; }); }} />
      <div className="ct-encabezado-acciones">{[['Hoy',hoyBolivia()],['Ayer',new Date(Date.now()-28*3600000).toISOString().slice(0,10)]].map(([titulo,dia])=><button key={titulo} type="button" onClick={()=>{setFecha(dia);setParametros({fecha:dia});}}>{titulo}</button>)}</div>
      <details className="ct-sig-filtros" open={filtrosAbiertos} onToggle={e => setFiltrosAbiertos(e.currentTarget.open)}><summary>Otra fecha y filtros</summary><div className="ct-sig-filtros-campos">
      <label>Fecha de servicio<input type="date" value={fecha} onChange={e => e.target.value && (setFecha(e.target.value), setParametros(p => { const n = new URLSearchParams(p); n.set('fecha', e.target.value); n.delete('colectiva'); return n; }))} /></label>
      <label>Empresa<select value={empresa} onChange={e => setEmpresa(e.target.value)}><option value="">Todas</option>{empresas.map(([id, n]) => <option key={id} value={id}>{n}</option>)}</select></label>
      <label>Ruta<select value={ruta} onChange={e => setRuta(e.target.value)}><option value="">Todas</option>{rutas.map(([id, n]) => <option key={id} value={id}>{n}</option>)}</select></label>
      {datos?.ejecucionVisible && <label>Ejecución<select value={estado} onChange={e => setEstado(e.target.value)}><option value="">Todas</option>{Object.entries(EJECUCION).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>}
      <label>Evidencia GPS<select value={conGps} onChange={e => setConGps(e.target.value)}><option value="">Todas</option><option value="si">Con muestras</option><option value="no">Sin muestras</option></select></label>
      <button type="button" className="boton boton-secundario" onClick={() => mapa.current?.encuadrar()}><Icono nombre="encuadrar" tamano={18} />Ajustar a lo visible</button>
      <button type="button" className="boton boton-secundario" disabled={cargando} onClick={() => setRevision(r => r + 1)}>Actualizar evidencia</button>
      <button type="button" className="boton boton-terciario" onClick={()=>{setEmpresa('');setRuta('');setEstado('');setConGps('');setBuscar('');setOcultas(new Set());setParametros({fecha});}}>Limpiar filtros</button>
      <span className="ct-herramientas-resumen">Inicio programado en la fecha · hora de Bolivia</span>
      </div></details>
      <button type="button" className="boton boton-terciario ct-sig-directorio-control" aria-expanded={directorioAbierto} onClick={() => setDirectorioAbierto(v=>!v)}>{directorioAbierto?'Ocultar vehículos':'Mostrar vehículos'}</button>
    </form>
    {error && <p role="alert">{error}</p>}
    {aviso && <p role="status" className="ct-chip aviso">{aviso}</p>}
    <div className={`ct-sig-trabajo ct-sig-operacion ${directorioAbierto?'':'ct-directorio-cerrado'} ${elegida?'ct-con-inspector':''}`}>
      <aside hidden={!directorioAbierto} className="ct-sig-directorio-panel" aria-label="Vehículos y servicios del día">
        <header>
          <h2>Vehículos <span className="ct-suave">{visibles.length}/{filtradas.length} servicios visibles</span></h2>
          <input type="search" aria-label="Buscar placa, conductor o ruta" placeholder="Placa, responsable o ruta" value={buscar} onChange={e => setBuscar(e.target.value)} />
          <span className="ct-suave"><button type="button" className="boton-enlace" onClick={() => { setBuscar(''); setOcultas(new Set()); ajustar.current = true; }}>Ver operación completa</button> · <button type="button" className="boton-enlace" onClick={() => alternar(filtradas.map(j => j.id), true)}>Mostrar todos</button> · <button type="button" className="boton-enlace" onClick={() => alternar(filtradas.map(j => j.id), false)}>Ocultar todos</button></span>
        </header>
        {cargando && <p role="status" className="ct-suave" style={{ padding: '0 14px' }}>Consultando jornadas…</p>}
        {!cargando && datos && !filtradas.length && <p className="ct-suave" style={{ padding: '0 14px' }}>No hay servicios autorizados para estos filtros.</p>}
        <ul className="ct-sig-lista">{vehiculos.map(([v, js]) => {
          const color = colorDe(clave(js[0])), responsables = [...new Set(js.map(j => j.conductor).filter(Boolean))];
          const unico = js.length === 1 ? js[0] : null, abierto = expandidos.has(v), elegido = js.some(j => j.id === seleccion);
          const fila = <div className="ct-sig-vehiculo-fila">
            <input type="checkbox" aria-label={`Mostrar ${js[0].placa ?? 'servicio sin vehículo'}`} checked={js.every(j => !ocultas.has(j.id))} onChange={e => alternar(js.map(j => j.id), e.target.checked)} />
            <span className="ct-sig-franja" style={{ background: color }} aria-hidden="true" />
            <button type="button" className="ct-sig-elegir" onClick={() => { seleccionar((unico ?? js.find(j => j.id === seleccion) ?? js[0]).id); if (!unico) setExpandidos(x => new Set(x).add(v)); }}>
              <strong>{js[0].placa ?? 'Sin vehículo asignado'}</strong>
              <span>{responsables.length > 1 ? `${responsables.length} responsables` : responsables[0] ?? 'Sin responsable registrado'}</span>
              <span>{unico ? `${horaBolivia(unico.inicioProgramado).slice(0, 5)} · ${unico.codigoRuta} · ${unico.nombreRuta}` : `${js.length} servicios · ${[...new Set(js.map(j => j.codigoRuta))].join(', ')}`}</span>
            </button>
            <span className="ct-sig-estado">{unico ? <>{chipEjecucion(unico)}{sinGps(unico)}</>
              : <button type="button" className="ct-sig-expandir" aria-expanded={abierto} onClick={() => setExpandidos(x => { const n = new Set(x); if (n.has(v)) n.delete(v); else n.add(v); return n; })}>{abierto ? 'Ocultar' : 'Servicios'}</button>}</span>
          </div>;
          return unico
            ? <li key={v} data-jornada={unico.id} data-visible={!ocultas.has(unico.id)} aria-selected={elegido}>{fila}</li>
            : <li key={v} data-vehiculo="" aria-selected={elegido}>{fila}
              <ul className="ct-sig-servicios" hidden={!abierto}>{js.map(j => <li key={j.id} aria-selected={j.id === seleccion} data-jornada={j.id} data-visible={!ocultas.has(j.id)}>
                <input type="checkbox" aria-label={`Mostrar ${j.nombreRuta} ${horaBolivia(j.inicioProgramado)}`} checked={!ocultas.has(j.id)} onChange={e => alternar([j.id], e.target.checked)} />
                <button type="button" className="boton-enlace" onClick={() => seleccionar(j.id)}>{horaBolivia(j.inicioProgramado).slice(0, 5)} · {j.codigoRuta}{j.conductor ? ` · ${j.conductor}` : ''}</button>
                {chipEjecucion(j)}{sinGps(j)}</li>)}</ul></li>;
        })}</ul>
        {datos?.truncado && <p className="ct-suave" style={{ padding: '0 14px 12px' }}>Se muestran los primeros 200 servicios del día.</p>}
      </aside>
      <div className="ct-sig-lienzo">
        <div ref={nodo} className="ct-mapa" role="region" aria-label="Mapa operativo del día" />
        <details className="ct-sig-capas-flotante" open={capasAbiertas} onToggle={e => setCapasAbiertas((e.target as HTMLDetailsElement).open)}>
          <summary><span><Icono nombre="capas" tamano={18} /> Capas</span></summary>
          <div aria-label="Capas" role="group">
            <div className="ct-segmentado" role="radiogroup" aria-label="Comparación">
              {([['ambos', 'Plan y GPS'], ['plan', 'Solo plan'], ['gps', 'Solo GPS']] as [Comparacion, string][]).map(([k, t]) => <button key={k} type="button" role="radio" aria-checked={comparacion === k} aria-selected={comparacion === k} onClick={() => setComparacion(k)}>{t}</button>)}
            </div>
            <ul className="ct-sig-capas">{(Object.keys(NOMBRES_CAPA) as CapaDia[]).map(c => <li key={c} data-capa={c} data-conteo={conteo[c]}><label className="ct-casilla"><input type="checkbox" checked={capas[c]} onChange={e => setCapas({ ...capas, [c]: e.target.checked })} /><span className={`ct-sig-simbolo ${c}`} aria-hidden="true" />{NOMBRES_CAPA[c]} <span className="ct-suave">({conteo[c]})</span></label></li>)}</ul>
            <label className="ct-suave">Opacidad de rutas planificadas<input type="range" min="0.2" max="1" step="0.1" defaultValue="0.9" onChange={e => mapa.current?.opacidadPlan(Number(e.target.value))} /></label>
          </div>
        </details>
        <div className="ct-sig-leyenda" aria-label="Leyenda"><span className="plan">Planificada</span><span>GPS registrado (se interrumpe sin muestras)</span><span className="control">Control y geocercas</span></div>
      </div>
        {elegida && <div className="ct-sig-inspector ct-inspector-columna">
          <button type="button" className="boton-icono ct-sig-inspector-cerrar" aria-label="Cerrar inspector" onClick={() => setSeleccion('')}><Icono nombre="cerrar" /></button>
          <PanelVehiculoJornada d={contextoDesdeMapaDia(elegida, datos?.huecoSegundos, colorDe(clave(elegida)), datos?.ejecucionVisible)} acciones={{
            centrar: () => mapa.current?.centrarEn([...elegida.rutaPlanificada.coordinates, ...elegida.gps.tramos.flat().map(m => [m.lon, m.lat])]),
            aislar: () => { setOcultas(new Set(filtradas.filter(j => clave(j) !== clave(elegida)).map(j => j.id))); ajustar.current = true; },
            todasDelVehiculo: () => { setOcultas(new Set()); setBuscar(elegida.placa ?? ''); ajustar.current = true; },
          }} />
        </div>}
    </div>
    <p className="ct-suave">Las trayectorias se dibujan con una muestra de cada varias, conservando los extremos de cada intervalo sin muestras; la evidencia original no se modifica. GPS es evidencia técnica, no prueba de recolección.</p>
  </main>;
}
