import { Fragment, useEffect, useRef, useState, type FormEvent } from 'react';
import { coordenadaLegible, duracionLegible, fechaHoraBolivia, horaBolivia, metrosLegible } from '../../../../shared/ui/fecha';
import { Link, useSearchParams } from 'react-router-dom';
import { useSesionActual } from '../../../administracion/identidad/aplicacion/contextoAutenticacion';
import { ErrorRevisionGps, revisarGps, type ParametrosRevision, type RevisionGps, type TipoRevision } from '../api/revisionGps';
import { MapaRevisionGps } from '../componentes/MapaRevisionGps';
import { PestanasMonitoreo } from '../../PestanasMonitoreo';
import { actuacionesApi, ErrorActuacion, type Incidencia } from '../../../correctivas/api/actuaciones';
import { SelectorJornadaRevision } from '../componentes/SelectorJornadaRevision';

const nombresEstado:Record<string,string>={REVISION_TECNICA:'Revisión técnica disponible',REVISION_PARCIAL:'Revisión parcial',EVIDENCIA_INSUFICIENTE:'Evidencia insuficiente',EVIDENCIA_INSUFICIENTE_SIN_REFERENCIAS_APLICABLES:'Sin referencias aplicables',EVIDENCIA_INSUFICIENTE_SIN_MUESTRAS_APLICABLES:'Sin muestras aplicables',REVISION_PARCIAL_DETENCIONES_INDETERMINADAS:'Revisión parcial; detenciones indeterminadas',COINCIDENCIA_OBSERVADA:'Coincidencia observada',SIN_COINCIDENCIA_OBSERVADA:'Sin coincidencia observada',POR_REVISAR:'Por revisar'};
const nombreSenal=(codigo:string)=>nombresEstado[codigo]??codigo.toLowerCase().replaceAll('_',' ').replace(/^./,c=>c.toUpperCase());

export function PaginaRevisionGps() {
  const { sesion, cerrar } = useSesionActual(); const [parametros] = useSearchParams();
  return <main className="pagina-sig ct-espacio-sig"><header className="ct-encabezado"><div><h1>Revisión técnica de evidencia GPS</h1>
    <p>Señales para revisión humana; no son sanciones, fraude comprobado ni cumplimiento de recolección.</p></div></header>
    {sesion ? <PanelRevisionGps key={`${sesion.tokenAcceso}:${parametros.get('jornada') ?? ''}`} token={sesion.tokenAcceso} inicial={parametros.get('jornada') ?? ''} vencer={cerrar} conPestanas /> : <Link to="/acceso">Autenticarse</Link>}
  </main>;
}
const iniciales: ParametrosRevision = { huecoSegundos: 120, precisionMetros: 50, velocidadKmh: 120,
  desvioMetros: 100, radioDetencionMetros: 25, detencionSegundos: 180, antiguedadSegundos: 120 };
const etiquetas: Record<keyof ParametrosRevision, string> = { huecoSegundos: 'Separación temporal (s)', precisionMetros: 'Precisión reportada máxima (m)',
  velocidadKmh: 'Velocidad candidata máxima (km/h)', desvioMetros: 'Separación de ruta (m)', radioDetencionMetros: 'Radio técnico de agrupación (m)',
  detencionSegundos: 'Duración candidata de detención (s)', antiguedadSegundos: 'Antigüedad de captura (s)' };
/**
 * H-08 · CU-19: contexto de SOLO LECTURA con las incidencias ya registradas de la misma jornada, mediante la consulta existente
 * /api/correctivas/jornadas/{id} y su permiso existente CORRECTIVA_CONSULTAR (no se crea permiso ni asociación). No se cruzan
 * automáticamente con las señales: una incidencia no explica, justifica ni excusa una separación o detención candidata.
 */
function ContextoIncidencias({ token, jornada }: { token: string; jornada: string }) {
  const [estado, setEstado] = useState<{ incidencias: Incidencia[] } | { error: string } | null>(null);
  useEffect(() => {
    const abort = new AbortController();
    actuacionesApi.expediente(token, jornada, abort.signal)
      .then(e => { if (!abort.signal.aborted) setEstado({ incidencias: [...e.incidencias].sort((a, b) => a.ocurridaEn.localeCompare(b.ocurridaEn)) }); })
      .catch(e => { if (!abort.signal.aborted) setEstado({ error: e instanceof ErrorActuacion && e.estado === 403
        ? 'Su cuenta no puede consultar incidencias: no se muestran las de esta jornada.'
        : 'No se pudo consultar las incidencias de la jornada; la revisión técnica no cambia.' }); });
    return () => abort.abort();
  }, [token, jornada]);
  return <section aria-label="Incidencias registradas de la jornada"><h3>Incidencias registradas de la jornada (contexto)</h3>
    <p>Solo contexto declarado para la revisión humana: no se asocian automáticamente a las señales ni explican, justifican o excusan una separación o detención.</p>
    {!estado ? <p role="status">Consultando incidencias autorizadas…</p>
      : 'error' in estado ? <p>{estado.error}</p>
        : !estado.incidencias.length ? <p>Sin incidencias registradas para esta jornada; no se infiere ninguna causa.</p>
          : <ul>{estado.incidencias.map(i => <li key={i.id} data-ocurrida={i.ocurridaEn}>Hecho: {fechaHoraBolivia(i.ocurridaEn)} · Registro: {fechaHoraBolivia(i.registradaEn)} · {i.descripcion}{i.lugarDescripcion ? ` · Lugar declarado: ${i.lugarDescripcion}` : ''}</li>)}</ul>}
  </section>;
}

/** Identidad inmutable de una consulta: un resultado solo se muestra si coincide con el contexto visible del formulario. */
const claveConsulta = (token: string, jornada: string, tipo: TipoRevision, p: ParametrosRevision) => JSON.stringify([token, jornada.trim(), tipo, p]);
export function PanelRevisionGps({ token, inicial, vencer, conPestanas }: { token: string; inicial: string; vencer?: (mensaje?: string) => void; conPestanas?: boolean }) {
  const [jornada, setJornada] = useState(inicial), [tipo, setTipo] = useState<TipoRevision>('integridad');
  const [parametros, setParametros] = useState<ParametrosRevision>(iniciales);
  const [resultado, setResultado] = useState<{ clave: string; datos: RevisionGps } | null>(null);
  const [error, setError] = useState(''), [avisoMapa, setAvisoMapa] = useState(''), [cargando, setCargando] = useState(false);
  const peticion = useRef<AbortController | null>(null);
  // H-01: cualquier cambio de jornada, tipo, umbral o sesión cancela la consulta pendiente y retira el resultado o error anterior.
  const invalidar = () => { peticion.current?.abort(); peticion.current = null; setResultado(null); setError(''); setAvisoMapa(''); setCargando(false); };
  useEffect(() => () => { peticion.current?.abort(); peticion.current = null; }, [token]);
  const vigente = claveConsulta(token, jornada, tipo, parametros);
  const datos = resultado && resultado.clave === vigente ? resultado.datos : null;
  const consultar = async (e: FormEvent) => {
    e.preventDefault(); peticion.current?.abort(); const abort = new AbortController(); peticion.current = abort;
    if (!jornada.trim()) { setError('Seleccione una jornada para revisar.'); peticion.current = null; return; }
    const clave = vigente, solicitada = { jornada: jornada.trim(), tipo, parametros };
    setResultado(null); setError(''); setAvisoMapa(''); setCargando(true);
    const actual = () => peticion.current === abort && !abort.signal.aborted;
    try {
      const r = await revisarGps(token, solicitada.jornada, solicitada.tipo, solicitada.parametros, abort.signal);
      if (actual()) setResultado({ clave, datos: r });
    } catch (err) {
      if (!actual()) return;
      setError((err as Error).message);
      if (err instanceof ErrorRevisionGps && err.estado === 401) vencer?.('Sesión vencida. Vuelva a autenticarse.');
    } finally { if (actual()) { setCargando(false); peticion.current = null; } }
  };
  const resumen = datos ? Object.entries(datos.hallazgos.reduce<Record<string, number>>((a, h) => ({ ...a, [h.tipo]: (a[h.tipo] ?? 0) + 1 }), {})) : [];
  return <>
    {conPestanas && <PestanasMonitoreo activa="/revision-gps" jornada={jornada} />}
    <form onSubmit={consultar} className="ct-formulario-revision ct-herramientas">
      <div className="ct-fila-revision">
        <SelectorJornadaRevision token={token} valor={jornada} cambiar={id=>{invalidar();setJornada(id);}}/>
        <label>Revisión<select value={tipo} onChange={e => { invalidar(); setTipo(e.target.value as TipoRevision); }}>
          <option value="integridad">Continuidad e integridad</option><option value="coincidencias">Coincidencias espaciales</option>
          <option value="desvios">Separaciones y detenciones candidatas</option></select></label>
        <button type="submit" disabled={cargando}>Revisar muestras recibidas</button>
      </div>
      <details className="ct-avanzado"><summary>Parámetros técnicos avanzados (provisionales, no contractuales)</summary>
        <fieldset className="ct-parametros"><legend>Umbrales técnicos PROVISIONALES, no contractuales</legend>
          {(Object.keys(etiquetas) as (keyof ParametrosRevision)[]).map(k => <label key={k}>{etiquetas[k]}
            <input type="number" required min="0.001" max="1000000" step="any" value={parametros[k]} onChange={e => { invalidar(); setParametros(p => ({ ...p, [k]: Number(e.target.value) })); }} />
          </label>)}
        </fieldset>
        <p className="ct-suave">Valores técnicos de referencia para revisión humana; aún no hay umbrales oficiales aprobados. Recalcular no altera los datos originales.</p>
      </details>
    </form>
    {cargando && <p role="status">Calculando revisión autorizada…</p>}{error && <p role="alert">{error}</p>}
    {!datos && !cargando && !error && <p className="ct-suave">Seleccione una jornada o ábrala desde monitoreo, trayectoria o su expediente. Cada revisión exige su propia autorización.</p>}
    {datos && <section aria-label="Resultado técnico de revisión" data-estado={datos.estado} data-jornada={datos.jornadaId} data-ruta-version={datos.rutaVersionId}>
      <div className="ct-sig-trabajo ct-sig-trabajo-derecha">
        <div className="ct-sig-lienzo">
          {avisoMapa && <p role="status" className="ct-chip aviso">{avisoMapa}</p>}
          <MapaRevisionGps datos={datos} aviso={setAvisoMapa} />
          <div className="ct-leyenda-mapa" aria-label="Leyenda"><span className="plan">Ruta histórica</span><span className="punto">Muestra recibida</span><span className="hueco">Intervalo sin muestras (señal técnica)</span><span className="control">Referencia espacial</span></div>
        </div>
        <aside className="ct-sig-directorio-panel ct-sig-evidencia" aria-label="Resumen de la revisión">
          <div className="ct-detalle-simple">
            <h2>Resultado de revisión técnica</h2>
            <p role="status"><span className="ct-chip">{nombreSenal(datos.estado)}</span>{datos.parcial && <span className="ct-chip aviso">Resultado parcial</span>}</p>
            <dl className="ct-detalle-lista">
              <dt>Muestras</dt><dd>{datos.muestrasAnalizadas} analizadas de {datos.muestrasDisponibles} recibidas</dd>
              <dt>Última captura</dt><dd>{datos.ultimaCaptura ? fechaHoraBolivia(datos.ultimaCaptura) : 'No disponible'}</dd>
              <dt>Última recepción</dt><dd>{datos.ultimaRecepcion ? fechaHoraBolivia(datos.ultimaRecepcion) : 'No disponible'}</dd>
              <dt>Señales</dt><dd>{datos.hallazgos.length ? resumen.map(([t, n]) => `${nombreSenal(t)}: ${n}`).join(' · ') : 'ninguna listada'}</dd>
            </dl>
            <p className="ct-suave">Señales para revisión humana; solo se evalúa la evidencia recibida y pueden faltar capturas offline. No son sanciones ni determinación de cumplimiento.</p>
            <p><Link to={`/trayectorias?jornada=${encodeURIComponent(datos.jornadaId)}`}>Consultar trayectoria (permiso independiente)</Link></p>
          </div>
          {datos.referencias.length > 0 && <div className="ct-detalle-simple"><h3>Referencias espaciales</h3>
            <ul className="ct-lista-simple">{datos.referencias.map(r => <li key={r.versionId} data-estado={r.estado} data-primera={r.primera ?? undefined} data-ultima={r.ultima ?? undefined}><strong>{r.nombre}</strong> v{r.numeroVersion} · {nombreSenal(r.estado)}
              <br /><span className="ct-suave">{r.observadas} coincidencias entre {r.muestras} muestras aplicables · distancia mínima {metrosLegible(r.distanciaMinimaMetros)}{r.primera ? ` · ${horaBolivia(r.primera)}–${horaBolivia(r.ultima)}` : ''}</span>
              <br /><span className="ct-suave">{r.limitacion}</span></li>)}</ul></div>}
          {tipo === 'coincidencias' && !datos.referencias.length && <p className="ct-tarjeta">Sin referencias aplicables disponibles; no equivale a no haber pasado.</p>}
        </aside>
      </div>
      <h3>Señales técnicas</h3>
      {!datos.hallazgos.length ? <p>Sin señales listadas bajo estos parámetros; no certifica continuidad, autenticidad ni ausencia de detenciones.</p>
        : <div className="ct-tabla-contenedor"><table className="ct-tabla-compacta ct-tabla-evidencia"><thead><tr><th>Señal</th><th>Estado</th><th>Desde</th><th>Hasta</th><th className="ct-num">Medición</th><th>Evidencia</th><th>Limitación</th></tr></thead>
          <tbody>{datos.hallazgos.map((h, i) => <tr key={i} data-tipo={h.tipo} data-estado={h.estado} data-desde={h.desde ?? undefined} data-hasta={h.hasta ?? undefined}><td data-etiqueta="Señal">{nombreSenal(h.tipo)}</td><td data-etiqueta="Estado"><span className="ct-chip">{nombreSenal(h.estado)}</span></td>
            <td data-etiqueta="Desde" className="ct-mono">{h.desde ? fechaHoraBolivia(h.desde) : '—'}</td><td data-etiqueta="Hasta" className="ct-mono">{h.hasta ? fechaHoraBolivia(h.hasta) : '—'}</td>
            <td data-etiqueta="Medición" className="ct-num">{medicion(h.valor, h.unidad)}</td>
            <td data-etiqueta="Evidencia">{h.capturas.length} muestra(s){h.coordenadas.length >= 2 ? <><br /><span className="ct-mono ct-suave">{coordenadaLegible(h.coordenadas[0], h.coordenadas[1])}</span></> : null}</td>
            <td data-etiqueta="Limitación" className="ct-suave">{h.detalle}</td></tr>)}</tbody></table></div>}
      {tipo === 'desvios'
        ? <ContextoIncidencias key={`${token}:${datos.jornadaId}`} token={token} jornada={datos.jornadaId} />
        : <p className="ct-suave">Incidencias operativas y verificación de causas no se cruzan con estas señales; no se inventa una explicación.</p>}
      <details className="ct-avanzado"><summary>Diagnóstico técnico del cálculo</summary>
        <p>{datos.estado}</p><p>Política: {datos.politica}</p>
        <p data-jornada-consultada={datos.jornadaId}>Resultado de la consulta vigente: revisión {tipo} de la jornada seleccionada.</p>
        <p>Calculado {fechaHoraBolivia(datos.calculadoEn)} · {datos.metadatosUbicacion}</p>
        <dl className="ct-detalle-lista">{(Object.keys(etiquetas) as (keyof ParametrosRevision)[]).map(k => <Fragment key={k}><dt>{etiquetas[k]}</dt><dd>{datos.parametros[k]}</dd></Fragment>)}</dl>
      </details>
    </section>}
  </>;
}
function medicion(valor: number, unidad: string) {
  const u = unidad.toLowerCase();
  if (u === 's' || u.startsWith('segundo')) return duracionLegible(valor);
  if (u === 'm' || u.startsWith('metro')) return metrosLegible(valor);
  return `${Number.isInteger(valor) ? valor : valor.toFixed(1)} ${unidad}`;
}
