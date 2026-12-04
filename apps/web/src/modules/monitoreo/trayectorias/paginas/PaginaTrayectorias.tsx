import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useSesionActual } from '../../../administracion/identidad/aplicacion/contextoAutenticacion';
import { ErrorTrayectoria, trayectoriasApi, type JornadaTrayectoria, type DetalleTrayectoria } from '../api/trayectorias';
import { MapaTrayectoria } from '../componentes/MapaTrayectoria';
import { PestanasMonitoreo } from '../../PestanasMonitoreo';
import { contextoDesdeMapaDia, PanelVehiculoJornada } from '../../PanelVehiculoJornada';
import { mapaDiaApi, type JornadaDia } from '../../dia/api/mapaDia';
import { SeleccionBuscable } from '../../../../shared/ui/SeleccionBuscable';
import { coordenadaLegible, duracionLegible, fechaHoraBolivia, horaBolivia } from '../../../../shared/ui/fecha';
import { Icono } from '../../../../shared/ui/Icono';

export function PaginaTrayectorias() {
  const { sesion, cerrar } = useSesionActual();
  const [parametros] = useSearchParams();
  return <main className="pagina-sig ct-espacio-sig"><header className="ct-encabezado"><div><h1>Trayectoria GPS de jornada</h1>
    <p>Ruta planificada (versión histórica) frente a las muestras GPS recibidas. Evidencia técnica, no prueba de recolección.</p></div></header>
    {!sesion ? <p><Link to="/acceso">Autentíquese para consultar.</Link></p>
      : <Consulta key={`${sesion.tokenAcceso}:${parametros.get('jornada') ?? ''}`} token={sesion.tokenAcceso} vencer={cerrar} jornadaInicial={parametros.get('jornada') ?? ''} />}
  </main>;
}

function Consulta({ token, vencer, jornadaInicial }: { token: string; vencer: (mensaje?: string) => void; jornadaInicial: string }) {
  const [jornadas, setJornadas] = useState<JornadaTrayectoria[]>([]);
  const [inicioLista, setInicioLista] = useState(0);
  const [siguienteLista, setSiguienteLista] = useState<number | null>(null);
  const [seleccion, setSeleccion] = useState(jornadaInicial);
  const [pagina, setPagina] = useState({ desplazamiento: 0, corte: null as string | null });
  const [datos, setDatos] = useState<DetalleTrayectoria | null>(null);
  const [error, setError] = useState('');
  const [avisoMapa, setAvisoMapa] = useState('');
  const [cargandoLista, setCargandoLista] = useState(false);
  const [cargando, setCargando] = useState(false);
  const [unir, setUnir] = useState(false);
  const [revision, setRevision] = useState(0);
  const fallo = useCallback((e: unknown) => {
    setDatos(null);
    if (e instanceof ErrorTrayectoria && e.estado === 401) vencer('Sesión vencida. Vuelva a autenticarse.');
    if (e instanceof ErrorTrayectoria && e.estado === 403) { setJornadas([]); setSeleccion(''); }
    setError(e instanceof ErrorTrayectoria ? e.message : 'No se pudo consultar. Revise la conexión y reintente.');
  }, [vencer]);
  useEffect(() => {
    const abort = new AbortController();
    setCargandoLista(true); setError(''); setSeleccion(inicioLista === 0 ? jornadaInicial : ''); setDatos(null); setJornadas([]);
    trayectoriasApi.jornadas(token, inicioLista, abort.signal).then(async r => {
      if (abort.signal.aborted) return;
      setJornadas(r.jornadas); setSiguienteLista(r.siguiente);
      if (inicioLista === 0 && !jornadaInicial) {
        // Preferir la jornada autorizada más reciente que ya tenga evidencia GPS (no una jornada futura sin muestras).
        const candidatas = r.jornadas.filter(j => Date.parse(j.inicioProgramado) <= Date.now())
          .sort((a, b) => Date.parse(b.inicioProgramado) - Date.parse(a.inicioProgramado)).slice(0, 6);
        for (const j of candidatas) {
          const d = await trayectoriasApi.obtener(token, j.jornadaId, 0, null, abort.signal).catch(() => null);
          if (abort.signal.aborted) return;
          if (d && d.seguimiento.trayectoria.features.length) { setSeleccion(j.jornadaId); return; }
        }
        if (candidatas[0]) setSeleccion(candidatas[0].jornadaId);
      }
    }).catch(e => { if (!abort.signal.aborted) fallo(e); })
      .finally(() => { if (!abort.signal.aborted) setCargandoLista(false); });
    return () => abort.abort();
  }, [token, inicioLista, revision, fallo, jornadaInicial]);
  useEffect(() => {
    if (!seleccion) return;
    const abort = new AbortController();
    setCargando(true); setError(''); setAvisoMapa(''); setDatos(null);
    trayectoriasApi.obtener(token, seleccion, pagina.desplazamiento, pagina.corte, abort.signal).then(r => {
      if (!abort.signal.aborted) setDatos(r);
    }).catch(e => { if (!abort.signal.aborted) fallo(e); })
      .finally(() => { if (!abort.signal.aborted) setCargando(false); });
    return () => abort.abort();
  }, [token, seleccion, pagina, fallo]);
  // Contexto de responsabilidad (vehículo y persona de la asignación histórica) desde la consulta del día, con el mismo permiso.
  const [contexto, setContexto] = useState<{ j: JornadaDia; hueco: number; ejec: boolean } | null>(null);
  useEffect(() => {
    setContexto(null); if (!datos) return;
    const a = new AbortController(), dia = new Date(Date.parse(datos.contexto.inicioProgramado) - 4 * 3600000).toISOString().slice(0, 10);
    mapaDiaApi.obtener(dia, a.signal).then(m => { const j = m.jornadas.find(x => x.id === datos.contexto.jornadaId); if (!a.signal.aborted && j) setContexto({ j, hueco: m.huecoSegundos, ejec: m.ejecucionVisible }); }).catch(() => undefined);
    return () => a.abort();
  }, [datos]);
  const puntos = datos?.seguimiento.trayectoria.features ?? [];
  // Separaciones observadas entre muestras consecutivas (dato, no umbral): se informa la mayor, sin calificarla.
  const separaciones = puntos.slice(1).map((p, i) => (Date.parse(p.properties.capturadoEn) - Date.parse(puntos[i].properties.capturadoEn)) / 1000);
  const mayor = separaciones.length ? Math.max(...separaciones) : null;
  // Intervalos sin muestras según el parámetro técnico del servidor (si está disponible); se dibujan en la línea temporal.
  const umbral = contexto?.hueco ?? null;
  const t0 = puntos.length ? Date.parse(puntos[0].properties.capturadoEn) : 0, total = puntos.length > 1 ? Date.parse(puntos[puntos.length - 1].properties.capturadoEn) - t0 : 0;
  const huecos = umbral && total > 0 ? separaciones.map((s, i) => ({ s, i })).filter(x => x.s > umbral)
    .map(x => ({ inicio: (Date.parse(puntos[x.i].properties.capturadoEn) - t0) / total, ancho: (x.s * 1000) / total, s: x.s, desde: puntos[x.i].properties.capturadoEn })) : [];
  const [inspector, setInspector] = useState(true);
  return <>
    <PestanasMonitoreo activa="/trayectorias" jornada={seleccion} />
    <div className="ct-herramientas ct-herramientas-jornada">
      <SeleccionBuscable etiqueta="Jornada autorizada" valor={seleccion} disabled={cargandoLista}
        opciones={(datos && !jornadas.some(j => j.jornadaId === datos.contexto.jornadaId) ? [datos.contexto, ...jornadas] : jornadas).map(j => ({id:j.jornadaId,nombre:`${j.nombreRuta} · ${fechaHoraBolivia(j.inicioProgramado)}`,detalle:`${j.empresaOperadora} · versión ${j.numeroVersion}`}))}
        cambiar={id => { setDatos(null); setSeleccion(id); setPagina({ desplazamiento: 0, corte: null }); setUnir(false); setInspector(true); }} />
      <span className="ct-encabezado-acciones">
        <button disabled={!inicioLista || cargandoLista} onClick={() => setInicioLista(Math.max(0, inicioLista - 50))}>Jornadas anteriores</button>
        <button disabled={siguienteLista === null || cargandoLista} onClick={() => setInicioLista(siguienteLista!)}>Más jornadas</button>
        <button className="boton boton-secundario" onClick={() => setRevision(v => v + 1)} disabled={cargandoLista || cargando}><Icono nombre="actualizar" tamano={17} />Actualizar</button>
      </span>
      {!cargandoLista && !error && !jornadas.length && <p>Sin jornadas disponibles en el alcance autorizado.</p>}
    </div>
    {error && <p role="alert">{error}</p>}
    {avisoMapa && <p role="status" className="ct-chip aviso">{avisoMapa}</p>}
    <div className="ct-sig-trabajo ct-sig-trabajo-derecha">
      <div className="ct-sig-lienzo">
        {datos ? <MapaTrayectoria datos={datos} unir={unir} aviso={setAvisoMapa} />
          : <div className="ct-mapa ct-mapa-vacio" role="status">{cargandoLista || cargando ? 'Consultando evidencia autorizada…' : 'Seleccione una jornada para ver su ruta planificada y las muestras GPS recibidas.'}</div>}
        {contexto && !inspector && <button type="button" className="boton boton-secundario ct-sig-abrir-inspector" onClick={() => setInspector(true)}>Vehículo y responsable</button>}
      </div>
      <aside className="ct-sig-directorio-panel ct-sig-evidencia" aria-label="Jornada y evidencia">
        {contexto && inspector && <div className="ct-inspector-integrado">
          <button type="button" className="boton boton-terciario" aria-label="Cerrar inspector" onClick={() => setInspector(false)}>Ocultar identificación</button>
          <PanelVehiculoJornada d={contextoDesdeMapaDia(contexto.j, contexto.hueco, undefined, contexto.ejec)} />
        </div>}
        {!datos && <p className="ct-suave" style={{ padding: 14 }}>Sin evidencia cargada.</p>}
        {datos && <section className="ct-detalle-simple" aria-label="Evidencia de la jornada" data-jornada={datos.contexto.jornadaId} data-version-ruta={datos.contexto.rutaVersionId}>
          <h2>{datos.contexto.nombreRuta}</h2>
          <dl className="ct-detalle-lista">
            <dt>Empresa</dt><dd>{datos.contexto.empresaOperadora}</dd>
            <dt>Ruta</dt><dd>{datos.contexto.codigoRuta} · versión {datos.contexto.numeroVersion} (histórica de la jornada)</dd>
            <dt>Programación</dt><dd>{fechaHoraBolivia(datos.contexto.inicioProgramado)} – {datos.contexto.finProgramado ? horaBolivia(datos.contexto.finProgramado) : 'fin no informado'}</dd>
            <dt>Muestras</dt><dd>{puntos.length ? `${datos.seguimiento.desplazamiento + 1}–${datos.seguimiento.desplazamiento + puntos.length}` : 'ninguna'}{datos.seguimiento.siguiente !== null || datos.seguimiento.desplazamiento > 0 ? ' (vista paginada)' : ''}</dd>
            {puntos.length > 0 && <><dt>Primera / última</dt><dd>{horaBolivia(puntos[0].properties.capturadoEn)} / {horaBolivia(puntos[puntos.length - 1].properties.capturadoEn)}</dd></>}
            {mayor !== null && <><dt>Mayor separación</dt><dd>{duracionLegible(mayor)} entre capturas consecutivas</dd></>}
            <dt>Corte de recepción</dt><dd>{fechaHoraBolivia(datos.seguimiento.corteRecepcion)}</dd>
          </dl>
          {puntos.length > 1 && <figure className="ct-linea-muestras" aria-label="Distribución temporal de las muestras">
            <div className="ct-linea-pista">{huecos.map(h => <span key={h.desde} style={{ left: `${h.inicio * 100}%`, width: `${Math.max(h.ancho * 100, 1)}%` }} title={`Sin muestras ${duracionLegible(h.s)} desde ${horaBolivia(h.desde)}`} />)}</div>
            <div className="ct-columnas-eje"><span>{horaBolivia(puntos[0].properties.capturadoEn)}</span><span>{horaBolivia(puntos[puntos.length - 1].properties.capturadoEn)}</span></div>
            <figcaption className="ct-suave">{umbral ? `${huecos.length} ${huecos.length === 1 ? 'intervalo' : 'intervalos'} sin muestras mayores a ${duracionLegible(umbral)} (parámetro técnico), marcados en rojo.` : 'Parámetro técnico de intervalos no disponible para esta cuenta.'}</figcaption>
          </figure>}
          {!puntos.length && <p>No hay posiciones en esta consulta. No se fabrica una ubicación ni se concluye incumplimiento.</p>}
          {puntos.length === 1 && <p>Una muestra aislada no representa un recorrido continuo.</p>}
          <label className="ct-casilla"><input type="checkbox" checked={unir} onChange={e => setUnir(e.target.checked)} /><span>Unir muestras con trazos inferidos</span></label>
          {unir && <p className="ct-suave">Los trazos grises punteados son conexiones visuales inferidas, no recorrido físico confirmado.</p>}
          <p className="ct-suave">Los intervalos sin muestras no acreditan recorrido. Su detección técnica está en la revisión GPS.</p>
          <div className="ct-paginacion">
            <button disabled={!datos.seguimiento.desplazamiento || cargando} onClick={() => setPagina({ desplazamiento: Math.max(0, pagina.desplazamiento - 500), corte: datos.seguimiento.corteRecepcion })}>Muestras anteriores</button>
            <button disabled={datos.seguimiento.siguiente === null || cargando} onClick={() => setPagina({ desplazamiento: datos.seguimiento.siguiente!, corte: datos.seguimiento.corteRecepcion })}>Muestras siguientes</button>
            <button onClick={() => setPagina({ desplazamiento: 0, corte: null })}>Nuevas recepciones</button>
          </div>
          <p><Link to={`/revision-gps?jornada=${encodeURIComponent(datos.contexto.jornadaId)}`}>Revisión técnica GPS</Link> · <Link to={`/fiscalizacion?jornada=${encodeURIComponent(datos.contexto.jornadaId)}`}>Expediente municipal</Link></p>
        </section>}
      </aside>
    </div>
    {datos && <details><summary>Registro cronológico de muestras ({puntos.length} en esta página)</summary>
      <div className="ct-tabla-contenedor"><table className="ct-tabla-evidencia ct-tabla-compacta"><thead><tr><th>Capturado</th><th>Recibido</th><th>Latitud, longitud</th><th className="ct-num">Precisión</th></tr></thead>
        <tbody>{puntos.map(p => <tr key={p.id} data-captura={p.properties.capturaId} data-capturado={p.properties.capturadoEn} data-recibido={p.properties.recibidoEn} data-coordenadas={p.geometry.coordinates.join(', ')} data-precision={p.properties.precisionMetros} data-asignacion={p.properties.asignacionJornadaId}><td data-etiqueta="Capturado" className="ct-mono">{fechaHoraBolivia(p.properties.capturadoEn)}</td><td data-etiqueta="Recibido" className="ct-mono">{fechaHoraBolivia(p.properties.recibidoEn)}</td>
          <td data-etiqueta="Latitud, longitud" className="ct-mono">{coordenadaLegible(p.geometry.coordinates[0], p.geometry.coordinates[1])}</td><td data-etiqueta="Precisión" className="ct-num">±{Math.round(p.properties.precisionMetros)} m</td></tr>)}</tbody></table></div></details>}
  </>;
}
