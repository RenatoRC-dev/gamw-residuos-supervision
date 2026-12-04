import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { apiReportesServicio, type JornadaOperativa, type TablaJornadas } from '../api/reportesServicio';
import { fechaBolivia, horaBolivia } from '../../../shared/ui/fecha';
import { ErrorHttp } from '../../../shared/api/http';

const hoy = () => new Date(Date.now() - 4 * 3600000).toISOString().slice(0, 10);
const restar = (d: string, n: number) => new Date(Date.parse(d + 'T12:00:00Z') - n * 86400000).toISOString().slice(0, 10);
const EJEC: Record<string, string> = { SIN_INICIO_REGISTRADO: 'Sin inicio', INICIO_REGISTRADO: 'Iniciada', FIN_REGISTRADO: 'Finalizada' };

/**
 * Directorio operativo de jornadas (fecha, empresa, ruta, vehículo, ejecución, evidencia, inspección, incidencias), con datos
 * autorizados del servidor. Los filtros viven en la URL para conservarlos al navegar desde tableros y mapas.
 * modo 'fiscalizacion' prioriza jornadas pasadas con evidencia; 'correctivas' muestra por defecto las que tienen incidencias o acciones.
 */
export function DirectorioJornadas({ modo, abrir, alNoAutorizado }: { modo: 'fiscalizacion' | 'correctivas'; abrir: (id: string) => void; alNoAutorizado?: () => void }) {
  const [p, setP] = useSearchParams();
  const desde = p.get('desde') ?? restar(hoy(), 7), hasta = p.get('hasta') ?? hoy();
  const filtro = (k: string) => p.get(k) ?? '';
  const poner = (cambios: Record<string, string>) => setP(prev => { const n = new URLSearchParams(prev); Object.entries(cambios).forEach(([k, v]) => v ? n.set(k, v) : n.delete(k)); n.delete('pagina'); return n; }, { replace: true });
  const [tabla, setTabla] = useState<TablaJornadas | null>(null), [error, setError] = useState(''), [cargando, setCargando] = useState(false);
  useEffect(() => {
    const a = new AbortController(); setCargando(true); setError('');
    apiReportesServicio.jornadas({ desde, hasta, empresaId: '', periodoId: '' }, a.signal).then(t => { if (!a.signal.aborted) setTabla(t); })
      .catch(e => { if (a.signal.aborted) return; if (e instanceof ErrorHttp && e.estado === 403) alNoAutorizado?.(); setError(e instanceof ErrorHttp && e.estado === 400 ? 'Revise el rango de fechas (máximo 93 días).' : 'No se pudo consultar el directorio.'); })
      .finally(() => { if (!a.signal.aborted) setCargando(false); });
    return () => a.abort();
  }, [desde, hasta, alNoAutorizado]);
  const filas = tabla?.jornadas ?? [];
  const incid = filtro('incidencias') || (modo === 'correctivas' ? 'con' : '');
  const lista = useMemo(() => filas.filter((j: JornadaOperativa) => {
    const texto = `${j.nombreRuta} ${j.codigoRuta} ${j.placa ?? ''} ${j.empresa}`.toLowerCase();
    return (!filtro('q') || texto.includes(filtro('q').toLowerCase())) && (!filtro('empresa') || j.empresaId === filtro('empresa'))
      && (!filtro('ruta') || j.codigoRuta === filtro('ruta')) && (!filtro('ejecucion') || j.ejecucion === filtro('ejecucion'))
      && (!filtro('gps') || (filtro('gps') === 'con' ? (j.muestrasGps ?? 0) > 0 : j.muestrasGps === 0))
      && (!filtro('inspeccion') || (filtro('inspeccion') === 'con' ? (j.inspecciones ?? 0) > 0 : j.inspecciones === 0))
      && (!incid || (incid === 'con' ? (j.incidencias ?? 0) + (j.correctivas ?? 0) > 0 : (j.incidencias ?? 0) === 0))
      && (modo !== 'fiscalizacion' || filtro('futuras') === 'si' || Date.parse(j.inicioProgramado) <= Date.now());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }).sort((a, b) => b.inicioProgramado.localeCompare(a.inicioProgramado)), [filas, p.toString(), modo]);
  const porPagina = [25, 50, 100].includes(Number(p.get('por'))) ? Number(p.get('por')) : 25;
  const pagina = Number(p.get('pagina') ?? 0), visibles = lista.slice(pagina * porPagina, pagina * porPagina + porPagina);
  const empresas = [...new Map(filas.map(j => [j.empresaId, j.empresa])).entries()], rutas = [...new Set(filas.map(j => j.codigoRuta))].sort();
  return <section className="ct-directorio-jornadas" aria-label="Directorio de jornadas">
    <form className="ct-filtros-tablero ct-herramientas" onSubmit={e => e.preventDefault()} aria-label="Filtros">
      <label className="ct-herramientas-busqueda">Buscar<input type="search" placeholder="Ruta, placa o empresa" value={filtro('q')} onChange={e => poner({ q: e.target.value })} /></label>
      <label>Desde<input type="date" value={desde} max={hasta} onChange={e => poner({ desde: e.target.value })} /></label>
      <label>Hasta<input type="date" value={hasta} min={desde} onChange={e => poner({ hasta: e.target.value })} /></label>
      <label>Empresa<select value={filtro('empresa')} onChange={e => poner({ empresa: e.target.value })}><option value="">Todas</option>{empresas.map(([id, n]) => <option key={id} value={id}>{n}</option>)}</select></label>
      <label>Ruta<select value={filtro('ruta')} onChange={e => poner({ ruta: e.target.value })}><option value="">Todas</option>{rutas.map(r => <option key={r}>{r}</option>)}</select></label>
      {tabla?.fuentes.ejecucion && <label>Ejecución<select value={filtro('ejecucion')} onChange={e => poner({ ejecucion: e.target.value })}><option value="">Todas</option>{Object.entries(EJEC).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>}
      {tabla?.fuentes.gps && <label>Evidencia GPS<select value={filtro('gps')} onChange={e => poner({ gps: e.target.value })}><option value="">Todas</option><option value="con">Con muestras</option><option value="sin">Sin muestras</option></select></label>}
      {tabla?.fuentes.fiscalizacion && <label>Inspección<select value={filtro('inspeccion')} onChange={e => poner({ inspeccion: e.target.value })}><option value="">Todas</option><option value="con">Con inspección</option><option value="sin">Sin inspección</option></select></label>}
      {tabla?.fuentes.correctivas && <label>Incidencias / correctivas<select value={incid} onChange={e => poner({ incidencias: e.target.value || (modo === 'correctivas' ? 'todas' : '') })}><option value={modo === 'correctivas' ? 'todas' : ''}>Todas</option><option value="con">Con registros</option><option value="sin">Sin incidencias</option></select></label>}
    </form>
    {cargando && <p role="status" className="ct-suave">Consultando jornadas autorizadas…</p>}
    {error && <p role="alert">{error}</p>}
    {tabla && <>
      <p className="ct-suave">{lista.length} jornada(s) · {modo === 'fiscalizacion' ? 'se priorizan jornadas ya programadas, más recientes primero' : 'jornadas con incidencias o acciones correctivas registradas'}{tabla.truncada ? ' · se consideran las primeras 200 del rango' : ''}.</p>
      <div className="ct-tabla-contenedor"><table className="ct-tabla-compacta ct-tabla-evidencia">
        <thead><tr><th scope="col">Programada</th><th scope="col">Ruta</th><th scope="col">Empresa · vehículo</th><th scope="col">Ejecución</th><th scope="col" className="ct-num">GPS</th><th scope="col" className="ct-num">Inspec.</th><th scope="col" className="ct-num">Incid.</th><th scope="col" className="ct-num">Correctivas</th><th scope="col"><span className="visualmente-oculto">Acción</span></th></tr></thead>
        <tbody>{visibles.map(j => <tr key={j.id} data-fila="" onClick={e => { if (!(e.target as HTMLElement).closest('button, a')) abrir(j.id); }}>
          <td data-etiqueta="Programada" className="ct-celda-principal"><strong>{fechaBolivia(j.inicioProgramado)}</strong><span className="ct-suave ct-mono">{horaBolivia(j.inicioProgramado)}</span></td>
          <td data-etiqueta="Ruta">{j.nombreRuta}<br /><span className="ct-suave">{j.codigoRuta} v{j.numeroVersion}</span></td>
          <td data-etiqueta="Empresa · vehículo">{j.empresa}<br /><span className="ct-suave">{j.placa ?? 'Sin vehículo asignado'}</span></td>
          <td data-etiqueta="Ejecución">{j.ejecucion ? <span className={`ct-chip ${j.ejecucion === 'FIN_REGISTRADO' ? 'ok' : j.ejecucion === 'INICIO_REGISTRADO' ? 'aviso' : ''}`}>{EJEC[j.ejecucion]}{j.inicioRegistrado ? ` ${horaBolivia(j.inicioRegistrado).slice(0, 5)}` : ''}</span> : '—'}</td>
          <td data-etiqueta="GPS" className="ct-num">{j.muestrasGps ?? '—'}</td><td data-etiqueta="Inspecciones" className="ct-num">{j.inspecciones ?? '—'}</td>
          <td data-etiqueta="Incidencias" className="ct-num">{j.incidencias ?? '—'}</td>
          <td data-etiqueta="Correctivas" className="ct-num">{j.correctivas == null ? '—' : `${j.correctivas}${j.correctivas ? ` (${j.correctivasRespondidas} resp.)` : ''}`}</td>
          <td><button type="button" className="boton-tabla" onClick={() => abrir(j.id)}>{modo === 'fiscalizacion' ? 'Abrir expediente' : 'Ver actuaciones'}</button></td>
        </tr>)}</tbody></table></div>
      {!lista.length && <p className="ct-suave">No hay jornadas con estos filtros.</p>}
      {lista.length > 25 && <div className="ct-paginacion"><label className="ct-casilla">Filas por página<select value={porPagina} onChange={e => setP(x => { const n = new URLSearchParams(x); n.set('por', e.target.value); n.delete('pagina'); return n; }, { replace: true })}>{[25, 50, 100].map(n => <option key={n} value={n}>{n}</option>)}</select></label><button disabled={!pagina} onClick={() => setP(x => { const n = new URLSearchParams(x); n.set('pagina', String(pagina - 1)); return n; }, { replace: true })}>Anterior</button>
        <span className="ct-suave">Página {pagina + 1} de {Math.ceil(lista.length / porPagina)}</span>
        <button disabled={(pagina + 1) * porPagina >= lista.length} onClick={() => setP(x => { const n = new URLSearchParams(x); n.set('pagina', String(pagina + 1)); return n; }, { replace: true })}>Siguiente</button></div>}
      <p className="ct-suave">«—» indica que su cuenta no tiene permiso sobre esa fuente (no significa cero).</p>
    </>}
  </section>;
}
