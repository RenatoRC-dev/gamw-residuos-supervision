import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiReportesServicio, type ReporteServicio } from '../modules/historial/api/reportesServicio';
import { apiPersonal, type ContextoEmpresa } from '../modules/administracion/registro-operativo/api/personal';
import { Carga, EstadoError } from '../shared/ui/Institucional';
import { useCapacidades } from './capacidades';
import { apiRegistroOperativo } from '../modules/administracion/registro-operativo/api/registroOperativo';
import { apiDirectorio } from '../modules/administracion/registro-operativo/api/personal';

export function rangoMesBolivia(ahora = new Date()) {
  const partes = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/La_Paz', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(ahora);
  const dato = (tipo: string) => partes.find(p => p.type === tipo)!.value;
  const hasta = `${dato('year')}-${dato('month')}-${dato('day')}`;
  return { desde: `${hasta.slice(0, 7)}-01`, hasta, periodoId: '', empresaId: '' };
}

/** No deduce perfiles: consulta únicamente las vistas confirmadas por el servidor. */
export function ResumenOperativo() {
  const { accesos, efectivas } = useCapacidades();
  const informes = accesos['/reportes-servicio'] === 'permitido', empresa = accesos['/mi-empresa'] === 'permitido';
  const empresas = accesos['/operadores'] === 'permitido' && efectivas?.municipales?.includes('EMPRESAS_CONSULTAR') === true;
  const personas = accesos['/administracion/usuarios'] === 'permitido' && efectivas?.municipales?.includes('USUARIOS_CONSULTAR') === true;
  const [recursos, setRecursos] = useState<{nombre:string;cantidad:number;ruta:string}[]>([]);
  const [reporte, setReporte] = useState<ReporteServicio | null>(null), [contextos, setContextos] = useState<ContextoEmpresa[]>([]);
  const [error, setError] = useState(''), [cargando, setCargando] = useState(false), [revision, setRevision] = useState(0);
  useEffect(() => {
    const a = new AbortController(); setReporte(null); setContextos([]); setRecursos([]); setError('');
    if (!informes && !empresa && !empresas && !personas) return () => a.abort();
    setCargando(true);
    const consultas: Promise<void>[] = [];
    if (informes) consultas.push(apiReportesServicio.resumen(rangoMesBolivia(), a.signal).then(r => { if (!Array.isArray(r.recuentos)) throw new Error('Resumen no disponible'); if (!a.signal.aborted) setReporte(r); }));
    if (empresa) consultas.push(apiPersonal.contextos(a.signal).then(r => { if (!Array.isArray(r)) throw new Error('Contexto no disponible'); if (!a.signal.aborted) setContextos(r); }));
    if (empresas) consultas.push(apiRegistroOperativo.empresas(a.signal).then(r=>{if(!a.signal.aborted)setRecursos(antes=>[...antes,{nombre:'Empresas operadoras registradas',cantidad:r.length,ruta:'/operadores'}]);}));
    if (personas) consultas.push(apiDirectorio.listar({buscar:'',empresa:'',funcion:'',acceso:'',desde:0},a.signal).then(r=>{if(!a.signal.aborted)setRecursos(antes=>[...antes,{nombre:'Personas en el directorio autorizado',cantidad:r.total,ruta:'/administracion/usuarios'}]);}));
    void Promise.allSettled(consultas).then(resultados => {
      if (a.signal.aborted) return;
      if (resultados.some(r => r.status === 'rejected')) setError('Una consulta no está disponible. Actualice el resumen o abra el área correspondiente para verificar su acceso.');
      setCargando(false);
    });
    return () => a.abort();
  }, [informes, empresa, empresas, personas, revision]);
  if (!informes && !empresa && !empresas && !personas) return null;
  const recuentos = reporte?.recuentos.filter(r => ['CON_REGISTROS', 'SIN_REGISTROS'].includes(r.estado) && r.cantidad !== null) ?? [];
  return <section className="ct-resumen-operativo" aria-label="Resumen del servicio">
    <header><h2>Resumen del servicio</h2><button disabled={cargando} onClick={() => setRevision(r => r + 1)}>Actualizar resumen</button></header>
    {cargando && <Carga texto="Consultando registros autorizados…" />}
    {error && <EstadoError mensaje={error} reintentar={() => setRevision(r => r + 1)} />}
    {recursos.length>0&&<dl className="ct-indicadores">{recursos.map(r=><div key={r.nombre}><dt>{r.nombre}</dt><dd>{r.cantidad}</dd><Link to={r.ruta}>Abrir directorio</Link></div>)}</dl>}
    {reporte && <><p>Del {reporte.filtros.desde} al {reporte.filtros.hasta} · hora de Bolivia. Recuentos descriptivos; no expresan cumplimiento.</p>
      <dl className="ct-indicadores">{recuentos.map(r => <div key={r.clave}><dt>{r.nombre}</dt><dd>{r.cantidad}</dd><small>{r.definicion}</small></div>)}</dl>
      <Link to="/reportes-servicio">Consultar definiciones y ampliar el período</Link></>}
    {contextos.length > 0 && <div><h3>Su contexto de trabajo</h3><ul>{contextos.map(c => <li key={c.id}><strong>{c.empresa}</strong> · {c.fechaInicio} — {c.fechaFin}</li>)}</ul><Link to="/mi-empresa">Abrir mi empresa</Link></div>}
  </section>;
}
