import { useEffect, useState } from 'react';
import { useCapacidades } from '../../../app/capacidades';
import { SeleccionBuscable } from '../../../shared/ui/SeleccionBuscable';
import { apiHistorialServicio, type ResumenJornadaHistorica } from '../api/historialServicio';
import { fechaHoraBolivia } from '../../../shared/ui/fecha';

type Contexto = {empresaId:string;periodoId:string;rutaId?:string;jornadaId?:string};
/** Opciones provenientes del historial autorizado; nunca abre catálogos de administración. */
export function SeleccionContextoHistorico({ valor, cambiar }: {valor:Contexto;cambiar:(c:Partial<Contexto>)=>void}) {
  const { accesos } = useCapacidades();
  const autorizado = accesos['/historial-servicio'] === 'permitido';
  const [registros, setRegistros] = useState<ResumenJornadaHistorica[]>([]), [desde, setDesde] = useState(0), [siguiente, setSiguiente] = useState<number|null>(null);
  const [error, setError] = useState(''), [cargando, setCargando] = useState(false), [revision,setRevision] = useState(0);
  useEffect(() => {
    const a = new AbortController();
    if (!autorizado) { setRegistros([]); return () => a.abort(); }
    setCargando(true);setError('');
    apiHistorialServicio.buscar({desde:'',hasta:'',empresaId:'',periodoId:'',rutaId:'',jornadaId:''},desde,a.signal).then(r=>{
      if(!a.signal.aborted){setRegistros(antes=>[...new Map([...antes,...r.jornadas].map(j=>[j.id,j])).values()]);setSiguiente(r.siguiente);}
    }).catch(()=>{if(!a.signal.aborted)setError('No se pudieron cargar las opciones del historial. Puede consultar por fechas e intentarlo nuevamente.');})
      .finally(()=>{if(!a.signal.aborted)setCargando(false);});
    return ()=>a.abort();
  },[autorizado,desde,revision]);
  if(!autorizado)return <p>Consulta por fechas. La selección organizacional requiere acceso al historial.</p>;
  const empresas=[...new Map(registros.map(j=>[j.empresa.id,{id:j.empresa.id,nombre:j.empresa.razonSocial}])).values()];
  const jornadas=registros.filter(j=>!valor.empresaId||j.empresa.id===valor.empresaId);
  const periodos=[...new Map(jornadas.map(j=>[j.periodo.id,{id:j.periodo.id,nombre:`${j.periodo.fechaInicio} — ${j.periodo.fechaFin}`,detalle:j.empresa.razonSocial}])).values()];
  return <details><summary>Filtrar por empresa, período o referencia</summary>
    {error&&<p role="alert">{error}<button type="button" onClick={()=>setRevision(n=>n+1)}>Reintentar opciones</button></p>}
    {cargando&&<p role="status">Cargando referencias autorizadas…</p>}
    <SeleccionBuscable etiqueta="Empresa" valor={valor.empresaId} opciones={empresas} cambiar={empresaId=>cambiar({empresaId,periodoId:''})}/>
    <SeleccionBuscable etiqueta="Período de servicio" valor={valor.periodoId} opciones={periodos} cambiar={periodoId=>cambiar({periodoId})}/>
    {valor.rutaId!==undefined&&<SeleccionBuscable etiqueta="Ruta" valor={valor.rutaId} opciones={[...new Map(jornadas.map(j=>[j.ruta.rutaId,{id:j.ruta.rutaId,nombre:j.ruta.nombre,detalle:j.ruta.codigo??''}])).values()]} cambiar={rutaId=>cambiar({rutaId})}/>}
    {valor.jornadaId!==undefined&&<SeleccionBuscable etiqueta="Jornada" valor={valor.jornadaId} opciones={jornadas.map(j=>({id:j.id,nombre:`${j.ruta.nombre} · ${fechaHoraBolivia(j.inicioProgramado)}`,detalle:j.empresa.razonSocial}))} cambiar={jornadaId=>cambiar({jornadaId})}/>}
    {siguiente!==null&&<button type="button" disabled={cargando} onClick={()=>setDesde(siguiente)}>Cargar más referencias del historial</button>}
    <p>Opciones de {registros.length} jornadas consultadas. Cargue más referencias si no encuentra el antecedente.</p>
  </details>;
}
