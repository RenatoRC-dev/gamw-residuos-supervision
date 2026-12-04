import { useEffect, useState } from 'react';
import { useSesionActual } from '../../administracion/identidad/aplicacion/contextoAutenticacion';
import { apiPersonal, type ContextoEmpresa } from '../../administracion/registro-operativo/api/personal';
import { MapaMonitoreo } from '../posicion/componentes/MapaMonitoreo';
import { MapaTrayectoria } from '../trayectorias/componentes/MapaTrayectoria';
import { unaPorVehiculo, type VistaMonitoreo } from '../posicion/api/monitoreo';
import type { DetalleTrayectoria, JornadaTrayectoria } from '../trayectorias/api/trayectorias';
import { SeleccionBuscable } from '../../../shared/ui/SeleccionBuscable';
import { antiguedadLegible, fechaHoraBolivia, horaBolivia, periodoBolivia } from '../../../shared/ui/fecha';
import { ErrorGpsEmpresa, gpsEmpresaApi } from './api/gpsEmpresa';
import { contextoDesdeMonitoreo, PanelVehiculoJornada } from '../PanelVehiculoJornada';
import { Icono } from '../../../shared/ui/Icono';

/**
 * Espacio de la empresa (V27, propuesta PO; D1 pendiente en producción): últimas posiciones y trayectorias de las jornadas
 * del período concedido. No muestra otras empresas, revisión técnica ni determinaciones de cumplimiento.
 */
export function PaginaMonitoreoEmpresa() {
  const { sesion, cerrar } = useSesionActual();
  const token = sesion?.tokenAcceso ?? '';
  const [contextos, setContextos] = useState<ContextoEmpresa[]>([]), [periodo, setPeriodo] = useState('');
  const [modo, setModo] = useState<'posiciones' | 'trayectoria'>('posiciones');
  const [vista, setVista] = useState<VistaMonitoreo | null>(null), [jornadas, setJornadas] = useState<JornadaTrayectoria[]>([]);
  const [seleccion, setSeleccion] = useState(''), [detalle, setDetalle] = useState<DetalleTrayectoria | null>(null);
  const [error, setError] = useState(''), [aviso, setAviso] = useState(''), [revision, setRevision] = useState(0);
  const fallo = (e: unknown) => { if (e instanceof ErrorGpsEmpresa && e.estado === 401) cerrar('Sesión vencida. Vuelva a autenticarse.'); setError((e as Error).message); };
  useEffect(() => {
    const a = new AbortController();
    apiPersonal.contextos(a.signal).then(r => { if (!a.signal.aborted && Array.isArray(r)) { setContextos(r); setPeriodo(p => p || r[0]?.id || ''); } }).catch(() => undefined);
    return () => a.abort();
  }, []);
  useEffect(() => {
    if (!periodo || !token) return;
    const a = new AbortController(); setError(''); setVista(null); setJornadas([]);
    gpsEmpresaApi.monitoreo(token, periodo, a.signal).then(v => { if (!a.signal.aborted) setVista(v); }).catch(e => { if (!a.signal.aborted) fallo(e); });
    gpsEmpresaApi.jornadas(token, periodo, a.signal).then(async r => {
      if (a.signal.aborted) return;
      setJornadas(r.jornadas);
      // Preferir la jornada más reciente ya iniciada que tenga muestras GPS.
      for (const j of r.jornadas.filter(x => Date.parse(x.inicioProgramado) <= Date.now()).slice(0, 6)) {
        const d = await gpsEmpresaApi.trayectoria(token, j.jornadaId, a.signal).catch(() => null);
        if (a.signal.aborted) return;
        if (d?.seguimiento.trayectoria.features.length) { setSeleccion(s => s || j.jornadaId); return; }
      }
    }).catch(e => { if (!a.signal.aborted) fallo(e); });
    const t = window.setInterval(() => gpsEmpresaApi.monitoreo(token, periodo, a.signal).then(v => { if (!a.signal.aborted) setVista(v); }).catch(() => undefined), 15000);
    return () => { a.abort(); window.clearInterval(t); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [periodo, token, revision]);
  useEffect(() => {
    if (!seleccion || !token) { setDetalle(null); return; }
    const a = new AbortController(); setDetalle(null);
    gpsEmpresaApi.trayectoria(token, seleccion, a.signal).then(d => { if (!a.signal.aborted) setDetalle(d); }).catch(e => { if (!a.signal.aborted) fallo(e); });
    return () => a.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [seleccion, token]);
  const contexto = contextos.find(c => c.id === periodo);
  const ahora = Date.now();
  const elegidaPos = vista?.jornadas.find(j => j.contexto.jornadaId === seleccion);
  const distintos = vista ? unaPorVehiculo(vista.jornadas).length : 0;
  return <main className="pagina-sig ct-espacio-sig">
    <header className="ct-encabezado"><div><p className="antetitulo">Mi empresa</p><h1>Monitoreo de mi empresa</h1>
      <p>Evidencia GPS del período concedido. La fiscalización y cualquier determinación corresponden al GAMW.</p></div>
      {contexto && <span className="ct-chip ok">{contexto.empresa} · {periodoBolivia(contexto.fechaInicio, contexto.fechaFin)}</span>}</header>
    <div className="ct-herramientas">
      {contextos.length > 1 && <label>Período<select value={periodo} onChange={e => { setPeriodo(e.target.value); setSeleccion(''); }}>{contextos.map(c => <option key={c.id} value={c.id}>{c.empresa} · {periodoBolivia(c.fechaInicio, c.fechaFin)}</option>)}</select></label>}
      <div role="tablist" aria-label="Vista" className="ct-segmentado">
        <button role="tab" aria-selected={modo === 'posiciones'} onClick={() => setModo('posiciones')}>Últimas posiciones</button>
        <button role="tab" aria-selected={modo === 'trayectoria'} onClick={() => setModo('trayectoria')}>Trayectoria de jornada</button>
      </div>
      <button className="boton boton-secundario" onClick={() => setRevision(r => r + 1)}>Actualizar</button>
      {modo === 'posiciones' && vista && <span className="ct-herramientas-resumen"><strong>{distintos}</strong> vehículos con ejecución abierta</span>}
    </div>
    {error && <p role="alert">{error}</p>}
    {aviso && <p role="status" className="ct-chip aviso">{aviso}</p>}
    {modo === 'posiciones' && vista && <div className={`ct-sig-trabajo ct-sig-operacion ${elegidaPos?'ct-con-inspector':''}`}>
      <aside className="ct-sig-directorio-panel" aria-label="Vehículos de mi empresa"><header><h2>En ejecución registrada ({vista.jornadas.length})</h2>
        {vista.jornadas.length > distintos && <p role="status" className="ct-chip alerta">{vista.jornadas.length - distintos} ejecución(es) abierta(s) adicional(es) del mismo vehículo: revise inicios sin FIN.</p>}</header>
        {!vista.jornadas.length ? <p className="ct-suave" style={{ padding: 14 }}>Ninguna jornada de su período tiene INICIO sin FIN registrados.</p>
          : <ul className="ct-lista-vehiculos ct-sig-lista">{vista.jornadas.map(j => { const p = j.ultimaPosicion, antigua = p ? ahora - Date.parse(p.capturadoEn) > vista.umbralAntiguedadSegundos * 1000 : true; return <li key={j.contexto.jornadaId}>
            <button type="button" aria-pressed={j.contexto.jornadaId === seleccion} onClick={() => setSeleccion(j.contexto.jornadaId)}>
              <span className={`ct-punto-estado ${!p ? 'sin-dato' : antigua ? 'antigua' : ''}`} aria-hidden="true" /><strong>{j.placa}</strong>
              <span className={`ct-chip ${!p ? '' : antigua ? 'aviso' : 'ok'}`}>{p ? antiguedadLegible(p.capturadoEn, ahora) : 'Sin posiciones'}</span>
              <small>{j.contexto.nombreRuta} · inicio {horaBolivia(j.inicioRegistrado)}</small></button></li>; })}</ul>}
      </aside>
      <div className="ct-sig-lienzo">
        <MapaMonitoreo jornadas={unaPorVehiculo(vista.jornadas)} seleccion={seleccion} ahora={ahora} umbral={vista.umbralAntiguedadSegundos} aviso={setAviso} seleccionar={setSeleccion} />
      </div>
        {elegidaPos && <div className="ct-sig-inspector ct-inspector-columna">
          <button type="button" className="boton-icono ct-sig-inspector-cerrar" aria-label="Cerrar inspector" onClick={() => setSeleccion('')}><Icono nombre="cerrar" /></button>
          <PanelVehiculoJornada ahora={ahora} d={contextoDesdeMonitoreo(elegidaPos)} /></div>}
    </div>}
    {modo === 'trayectoria' && <div className="ct-sig-trabajo ct-sig-trabajo-derecha">
      <div className="ct-sig-lienzo">{detalle ? <MapaTrayectoria datos={detalle} unir={false} aviso={setAviso} /> : <div className="ct-mapa ct-mapa-vacio">Seleccione una jornada de su período.</div>}</div>
      <aside className="ct-sig-directorio-panel ct-sig-evidencia" aria-label="Jornada de mi empresa"><div className="ct-detalle-simple">
        {detalle?.responsabilidad&&<PanelVehiculoJornada d={{jornadaId:detalle.contexto.jornadaId,placa:detalle.responsabilidad.placa,responsable:detalle.responsabilidad.responsable,periodo:detalle.responsabilidad.periodo,fuenteAsignacion:detalle.responsabilidad.fuente,empresa:detalle.contexto.empresaOperadora,ruta:detalle.contexto.nombreRuta,codigoRuta:detalle.contexto.codigoRuta,numeroVersion:detalle.contexto.numeroVersion,inicioProgramado:detalle.contexto.inicioProgramado,finProgramado:detalle.contexto.finProgramado}}/>}
        <SeleccionBuscable etiqueta="Jornada de mi empresa" valor={seleccion} cambiar={setSeleccion}
          opciones={jornadas.map(j => ({ id: j.jornadaId, nombre: `${j.nombreRuta} · ${fechaHoraBolivia(j.inicioProgramado)}`, detalle: `versión ${j.numeroVersion}` }))} />
        {detalle && <dl className="ct-detalle-lista">
          <dt>Ruta</dt><dd>{detalle.contexto.codigoRuta} · versión {detalle.contexto.numeroVersion}</dd>
          <dt>Programación</dt><dd>{fechaHoraBolivia(detalle.contexto.inicioProgramado)}</dd>
          <dt>Muestras</dt><dd>{detalle.seguimiento.trayectoria.features.length}{detalle.seguimiento.siguiente !== null ? ' (primera página)' : ''}</dd>
        </dl>}
        <p className="ct-suave">Los intervalos sin muestras no acreditan recorrido; la ausencia de GPS no es por sí misma un incumplimiento.</p>
      </div></aside>
    </div>}
  </main>;
}
