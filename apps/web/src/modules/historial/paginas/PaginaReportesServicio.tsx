import { SeleccionContextoHistorico } from '../componentes/SeleccionContextoHistorico';
import { CentroReportes } from '../componentes/CentroReportes';
import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { useSesionActual } from '../../administracion/identidad/aplicacion/contextoAutenticacion';
import { EncabezadoPagina } from '../../../shared/ui/Institucional';
import { apiReportesServicio, validarFiltrosReporte, type FiltrosReporte, type ReporteServicio } from '../api/reportesServicio';

const fecha = (v: string | null) => (v ? new Date(v).toLocaleString('es-BO', { timeZone: 'America/La_Paz' }) : '—');
const ETIQUETA: Record<string, string> = {
  CON_REGISTROS: 'Con registros', SIN_REGISTROS: 'Cero registros (consultado)', ACCESO_NO_PERMITIDO: 'Acceso no permitido (se desconoce si existen)',
  NO_CONSULTADO: 'No consultado', NO_APLICA: 'No aplica con estos filtros',
};
const VACIO: FiltrosReporte = { desde: '', hasta: '', periodoId: '', empresaId: '' };

/** CU-30 (corte descriptivo): recuentos de registros conservados. Sin porcentajes, cumplimiento, KPIs ni exportación. */
export function PaginaReportesServicio() {
  const { sesion } = useSesionActual();
  return <main className="pagina pagina-amplia">
    <EncabezadoPagina seccion="Consulta institucional" titulo="Reportes descriptivos del servicio" descripcion="Prepare documentos de planificación, operación y revisión municipal con los registros que tiene autorización para consultar." />
    {!sesion ? <p><Link to="/acceso">Autentíquese para consultar.</Link></p> : <><CentroReportes /><details><summary>Consulta descriptiva y recuentos por fuente</summary><Reporte key={sesion.tokenAcceso} /></details></>}
  </main>;
}

function Reporte() {
  const [filtros, setFiltros] = useState<FiltrosReporte>(VACIO);
  const [aplicados, setAplicados] = useState<FiltrosReporte | null>(null);
  const [reporte, setReporte] = useState<ReporteServicio | null>(null);
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!aplicados) return undefined;
    const abort = new AbortController();
    setCargando(true); setError(''); setReporte(null);
    apiReportesServicio.resumen(aplicados, abort.signal)
      .then(r => { if (!abort.signal.aborted) setReporte(r); })
      .catch(e => { if (!abort.signal.aborted) setError(mensaje(e)); })
      .finally(() => { if (!abort.signal.aborted) setCargando(false); });
    return () => abort.abort();
  }, [aplicados]);

  function consultar(e: FormEvent) {
    e.preventDefault();
    const problema = validarFiltrosReporte(filtros);
    if (problema) { setError(problema); setReporte(null); return; }
    setAplicados({ ...filtros });
  }
  const numericos = reporte?.recuentos.filter(r => r.cantidad !== null && r.cantidad !== undefined) ?? [];
  const maximo = Math.max(1, ...numericos.map(r => r.cantidad ?? 0));
  return <>
    <form onSubmit={consultar} aria-label="Filtros del reporte" className="ct-herramientas">
      <label>Desde <input type="date" value={filtros.desde} onChange={e => setFiltros({ ...filtros, desde: e.target.value })} /></label>
      <label>Hasta <input type="date" value={filtros.hasta} onChange={e => setFiltros({ ...filtros, hasta: e.target.value })} /></label>
      <SeleccionContextoHistorico valor={filtros} cambiar={c => setFiltros(f => ({...f,...c}))} />
      <button type="submit" className="boton boton-primario" disabled={cargando}>Generar reporte</button>
      <span className="ct-herramientas-resumen">Fecha de servicio · hora de Bolivia</span>
    </form>
    {error && <p role="alert">{error}</p>}
    {cargando && <p role="status">Consultando registros…</p>}
    {!reporte && !cargando && !error && <p className="ct-suave">Defina el rango (o la empresa y el período) y genere el reporte.</p>}
    {reporte && <section aria-label="Resultado del reporte" className="ct-reporte">
      <p className="ct-sig-resumen"><span><strong>{reporte.filtros.desde} → {reporte.filtros.hasta}</strong> ({reporte.filtros.zonaFechaServicio})</span>
        {reporte.filtros.empresaId && <span>Empresa seleccionada</span>}{reporte.filtros.periodoId && <span>Período seleccionado</span>}
        <span>Generado {fecha(reporte.generadoEn)}</span></p>
      <p className="ct-suave">{reporte.naturaleza}</p>
      {numericos.length > 0 && <figure className="ct-tarjeta ct-grafico" aria-labelledby="titulo-recuentos">
        <figcaption id="titulo-recuentos"><strong>Recuentos del alcance</strong> <span className="ct-suave">· registros conservados; las fuentes sin acceso no se dibujan</span></figcaption>
        <ul className="ct-barras" role="list">{numericos.map(r => <li key={r.clave} title={`${r.nombre}: ${r.cantidad}`}>
          <span className="ct-barras-nombre">{r.nombre}</span>
          <span className="ct-barras-pista" aria-hidden="true"><span className="ct-barras-valor" style={{ width: `${((r.cantidad ?? 0) / maximo) * 100}%` }} /></span>
          <span className="ct-barras-cifra">{r.cantidad}</span></li>)}</ul>
      </figure>}
      <div className="ct-tabla-contenedor"><table><thead><tr><th>Recuento</th><th>Cantidad</th><th>Estado</th><th>Último registro</th><th>Definición y fuente</th></tr></thead>
        <tbody>{reporte.recuentos.map(r => <tr key={r.clave} data-recuento={r.clave}>
          <th scope="row">{r.nombre}</th>
          <td>{r.cantidad ?? '—'}</td>
          <td>{ETIQUETA[r.estado] ?? r.estado}</td>
          <td>{fecha(r.ultimoRegistro)}</td>
          <td>{r.definicion}{r.nota ? ` ${r.nota}` : ''} <span className="ct-suave">Fuente: {r.fuente}.</span></td>
        </tr>)}</tbody></table></div>
      <h3 className="ct-subtitulo">Limitaciones</h3>
      <ul aria-label="Limitaciones" className="ct-suave">{reporte.limitaciones.map(l => <li key={l}>{l}</li>)}</ul>
    </section>}
  </>;
}

function mensaje(e: unknown) {
  const texto = e instanceof Error ? e.message : '';
  if (texto.includes('(403)') || /autoriz|permiso|Forbidden/i.test(texto)) return 'No tiene autorización municipal para consultar reportes del servicio.';
  return texto || 'No se pudo generar el reporte. Los registros no fueron modificados; reintente.';
}
