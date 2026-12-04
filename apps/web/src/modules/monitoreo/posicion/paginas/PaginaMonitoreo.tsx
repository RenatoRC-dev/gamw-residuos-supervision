import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useSesionActual } from '../../../administracion/identidad/aplicacion/contextoAutenticacion';
import { consultarMonitoreo, ErrorMonitoreo, type JornadaMonitoreada, type VistaMonitoreo } from '../api/monitoreo';
import { MapaMonitoreo } from '../componentes/MapaMonitoreo';
import { PestanasMonitoreo } from '../../PestanasMonitoreo';
import { contextoDesdeMonitoreo, PanelVehiculoJornada } from '../../PanelVehiculoJornada';
import { antiguedadLegible, coordenadaLegible, duracionLegible, fechaHoraBolivia, horaBolivia } from '../../../../shared/ui/fecha';

const configurado = Number(import.meta.env.VITE_MONITOREO_POLL_SEGUNDOS || 15);
const intervalo = Number.isFinite(configurado) ? Math.max(5, Math.min(300, configurado)) * 1000 : 15000;

export function PaginaMonitoreo() {
  const { sesion, cerrar } = useSesionActual();
  return <main className="pagina-sig ct-espacio-sig"><header className="ct-encabezado"><div><h1>Monitoreo de posiciones</h1>
    <p>Últimas posiciones de los servicios con ejecución abierta. GPS es evidencia técnica; no determina recolección ni cumplimiento.</p></div></header>
    {!sesion ? <Link to="/acceso">Autentíquese para consultar.</Link>
      : <Consulta key={sesion.tokenAcceso} token={sesion.tokenAcceso} vencer={cerrar} />}
  </main>;
}
function Consulta({ token, vencer }: { token: string; vencer: (s?: string) => void }) {
  const [vista, setVista] = useState<VistaMonitoreo | null>(null);
  const [recibida, setRecibida] = useState(0);
  const [seleccion, setSeleccion] = useState('');
  const [desplazamiento, setDesplazamiento] = useState(0);
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState('');
  const [avisoMapa, setAvisoMapa] = useState('');
  const [revision, setRevision] = useState(0);
  const [, reloj] = useState(0);
  useEffect(() => { const t = window.setInterval(() => reloj(n => n + 1), 1000); return () => window.clearInterval(t); }, []);
  useEffect(() => {
    let detenido = false, ocupado = false, bloqueado = false, fallos = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let abort: AbortController | null = null;
    const actualizar = async () => {
      if (detenido || ocupado || bloqueado) return;
      ocupado = true; abort = new AbortController(); setCargando(true);
      try {
        const nueva = await consultarMonitoreo(token, desplazamiento, abort.signal);
        if (detenido) return;
        setVista(nueva); setRecibida(Date.now()); setError(''); fallos = 0;
        // Por defecto, la jornada con la captura más reciente (evidencia más actual), no la primera de la lista.
        const masReciente = [...nueva.jornadas].sort((a, b) => Date.parse(b.ultimaPosicion?.capturadoEn ?? '0') - Date.parse(a.ultimaPosicion?.capturadoEn ?? '0'))[0];
        setSeleccion(anterior => nueva.jornadas.some(j => j.contexto.jornadaId === anterior) ? anterior : masReciente?.contexto.jornadaId ?? '');
      } catch (e) {
        if (detenido) return;
        fallos = Math.min(fallos + 1, 3);
        if (e instanceof ErrorMonitoreo && [401, 403].includes(e.estado)) {
          bloqueado = true; setVista(null); setSeleccion('');
          if (e.estado === 401) vencer('Sesión vencida. Vuelva a autenticarse.');
        }
        setError(e instanceof ErrorMonitoreo ? e.message : 'Sin actualización de red. Se conserva la última evidencia recibida, no una ubicación actual garantizada.');
      } finally {
        ocupado = false;
        if (!detenido) {
          setCargando(false);
          if (!bloqueado) timer = setTimeout(actualizar, intervalo * (1 << fallos));
        }
      }
    };
    const reanudar = () => { if (!ocupado) { clearTimeout(timer); void actualizar(); } };
    const visible = () => { if (document.visibilityState === 'visible') reanudar(); };
    window.addEventListener('online', reanudar); document.addEventListener('visibilitychange', visible);
    void actualizar();
    return () => { detenido = true; clearTimeout(timer); abort?.abort(); window.removeEventListener('online', reanudar); document.removeEventListener('visibilitychange', visible); };
  }, [token, desplazamiento, revision, vencer]);
  const ahora = vista ? Date.parse(vista.consultadoEn) + Math.max(0, Date.now() - recibida) : Date.now();
  const umbral = vista?.umbralAntiguedadSegundos ?? 0;
  const estado = (j: JornadaMonitoreada) => {
    const p = j.ultimaPosicion;
    if (!p) return { clase: 'sin-dato', texto: 'Sin posiciones recibidas', edad: null as number | null };
    const edad = Math.floor((ahora - Date.parse(p.capturadoEn)) / 1000);
    return edad > umbral ? { clase: 'antigua', texto: 'Sin lectura reciente', edad } : { clase: '', texto: 'Lectura reciente', edad };
  };
  const elegida = vista?.jornadas.find(j => j.contexto.jornadaId === seleccion) ?? null;
  // Posición actual = UNA por vehículo: la jornada abierta con la captura más reciente (o el inicio más reciente si no hay GPS).
  // Si un vehículo tiene varias jornadas con INICIO y sin FIN, se informa como inconsistencia en lugar de ocultarla.
  const marca = (j: JornadaMonitoreada) => Date.parse(j.ultimaPosicion?.capturadoEn ?? j.inicioRegistrado);
  const grupos = [...(vista?.jornadas ?? []).reduce((m, j) => m.set(j.vehiculoId, [...(m.get(j.vehiculoId) ?? []), j]), new Map<string, JornadaMonitoreada[]>()).values()]
    .map(js => [...js].sort((a, b) => marca(b) - marca(a)));
  const representantes = grupos.map(g => g[0]);
  const abiertasDe = (j: JornadaMonitoreada) => grupos.find(g => g[0].vehiculoId === j.vehiculoId)?.length ?? 1;
  const inconsistentes = grupos.filter(g => g.length > 1).length;
  return <>
    <PestanasMonitoreo activa="/monitoreo" jornada={seleccion} />
    <div className="ct-herramientas-mapa">
      <button disabled={cargando} onClick={() => setRevision(n => n + 1)}>Actualizar ahora</button>
      <span className="ct-suave">{vista ? `Consultado ${horaBolivia(vista.consultadoEn)} (hora de Bolivia) · ` : ''}actualización cada {intervalo / 1000} s; no es seguimiento instantáneo.</span>
      {cargando && <span role="status" className="ct-suave">Consultando…</span>}
    </div>
    {error && <p role="alert">{error}</p>}
    {avisoMapa && <p role="status" className="ct-chip aviso">{avisoMapa}</p>}
    {vista && <div className="ct-espacio-mapa">
      <div>
        <MapaMonitoreo jornadas={representantes} seleccion={seleccion} ahora={ahora} umbral={umbral} aviso={setAvisoMapa} seleccionar={setSeleccion} />
        <div className="ct-leyenda-mapa" aria-label="Leyenda"><span className="punto">Última muestra dentro del umbral técnico</span><span className="antigua">Lectura antigua (no implica detención)</span><span className="plan">Ruta histórica de la jornada seleccionada</span></div>
      </div>
      <aside className="ct-panel-mapa" aria-label="Vehículos en jornada">
        <div className="ct-tarjeta"><h2>Vehículos con ejecución abierta ({representantes.length})</h2>
          <p className="ct-suave">Un marcador por vehículo: la jornada abierta con la captura más reciente. Umbral técnico de antigüedad: {duracionLegible(umbral)} (no contractual).</p>
          {inconsistentes > 0 && <p role="status" className="ct-chip alerta">{inconsistentes} vehículo(s) con varias jornadas iniciadas sin FIN registrado: revise la ejecución.</p>}
          {!vista.jornadas.length ? <p>No hay jornadas en ejecución registrada en esta página autorizada.</p>
            : <ul className="ct-lista-vehiculos">{representantes.map(j => { const e = estado(j); return <li key={j.contexto.jornadaId}>
              <button type="button" aria-pressed={j.contexto.jornadaId === seleccion} onClick={() => setSeleccion(j.contexto.jornadaId)}>
                <span className={`ct-punto-estado ${e.clase}`} aria-hidden="true" /><strong>{j.placa}</strong>
                <span className={`ct-chip ${e.clase === '' ? 'ok' : e.clase === 'antigua' ? 'aviso' : ''}`}>{e.edad === null ? e.texto : e.edad < 0 ? 'Reloj desfasado' : antiguedadLegible(j.ultimaPosicion?.capturadoEn, ahora)}</span>
                <small>{j.contexto.nombreRuta} · {j.contexto.empresaOperadora}{abiertasDe(j) > 1 ? ` · ${abiertasDe(j)} jornadas abiertas sin FIN` : ''}</small>
              </button></li>; })}</ul>}
          <div className="ct-paginacion">
            <button disabled={!desplazamiento || cargando} onClick={() => { setVista(null); setDesplazamiento(Math.max(0, desplazamiento - 50)); }}>Anterior</button>
            <button disabled={vista.siguiente === null || cargando} onClick={() => { setVista(null); setDesplazamiento(vista.siguiente!); }}>Siguiente</button>
          </div>
        </div>
        {elegida && <PanelVehiculoJornada ahora={ahora} d={contextoDesdeMonitoreo(elegida,
          abiertasDe(elegida) > 1 ? `${abiertasDe(elegida)} jornadas de este vehículo figuran iniciadas sin FIN registrado.` : `${estado(elegida).texto}.`)} />}
      </aside>
    </div>}
    {vista && vista.jornadas.length > 0 && <section aria-label="Respaldo tabular de posiciones">
      <h2>Respaldo tabular</h2>
      <div className="ct-tabla-contenedor"><table className="ct-tabla-compacta ct-tabla-evidencia"><thead><tr><th>Vehículo</th><th>Jornada / empresa</th><th>Última captura</th><th>Recepción</th><th>Posición (±precisión)</th><th>Antigüedad</th></tr></thead>
        <tbody>{vista.jornadas.map(j => { const p = j.ultimaPosicion, e = estado(j); return <tr key={j.contexto.jornadaId} aria-selected={j.contexto.jornadaId === seleccion} data-jornada={j.contexto.jornadaId}
          data-capturado={p?.capturadoEn} data-recibido={p?.recibidoEn} data-coordenadas={p ? `${p.longitud}, ${p.latitud}` : undefined} data-precision={p?.precisionMetros}>
          <td data-etiqueta="Vehículo"><button type="button" className="boton-enlace" onClick={() => setSeleccion(j.contexto.jornadaId)}>{j.placa}</button></td>
          <td data-etiqueta="Jornada / empresa">{j.contexto.nombreRuta}<br /><span className="ct-suave">{j.contexto.empresaOperadora} · {j.contexto.codigoRuta} v{j.contexto.numeroVersion}</span></td>
          <td data-etiqueta="Última captura" className="ct-mono">{p ? fechaHoraBolivia(p.capturadoEn) : 'Sin posiciones recibidas'}</td>
          <td data-etiqueta="Recepción" className="ct-mono">{p ? fechaHoraBolivia(p.recibidoEn) : '—'}</td>
          <td data-etiqueta="Posición" className="ct-mono">{p ? `${coordenadaLegible(p.longitud, p.latitud)} · ±${Math.round(p.precisionMetros)} m` : 'Ubicación no disponible'}</td>
          <td data-etiqueta="Antigüedad">{e.edad === null ? 'Sin dato' : e.edad < 0 ? 'Captura posterior al reloj de consulta' : `${duracionLegible(e.edad)}${e.clase === 'antigua' ? ' · Sin lectura reciente' : ''}`}</td></tr>; })}</tbody></table></div>
    </section>}
  </>;
}
