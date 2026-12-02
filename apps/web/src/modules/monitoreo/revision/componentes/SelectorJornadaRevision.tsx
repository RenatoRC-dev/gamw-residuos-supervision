import { useEffect, useState } from 'react';
import { useCapacidades } from '../../../../app/capacidades';
import { SeleccionBuscable, type ElementoSeleccion } from '../../../../shared/ui/SeleccionBuscable';
import { fechaHoraBolivia } from '../../../../shared/ui/fecha';
import { trayectoriasApi } from '../../trayectorias/api/trayectorias';
import { fiscalizacionApi } from '../../../fiscalizacion/api/fiscalizacion';
import { actuacionesApi } from '../../../correctivas/api/actuaciones';
import { apiHistorialServicio } from '../../../historial/api/historialServicio';

/** Reutiliza un listado que el servidor ya autorizó. Una facultad de revisión no abre otros catálogos. */
export function SelectorJornadaRevision({token, valor, cambiar}:{token:string;valor:string;cambiar:(id:string)=>void}) {
  const {accesos}=useCapacidades();
  const fuente=['/trayectorias','/fiscalizacion','/correctivas','/historial-servicio'].find(r=>accesos[r]==='permitido');
  const [opciones,setOpciones]=useState<ElementoSeleccion[]>([]),[desde,setDesde]=useState(0),[siguiente,setSiguiente]=useState<number|null>(null);
  const [error,setError]=useState(''),[cargando,setCargando]=useState(false),[revision,setRevision]=useState(0);
  useEffect(()=>{
    const a=new AbortController();setOpciones([]);setError('');
    if(!fuente)return()=>a.abort();
    setCargando(true);
    const consulta=fuente==='/historial-servicio'
      ? apiHistorialServicio.buscar({desde:'',hasta:'',jornadaId:'',rutaId:'',periodoId:'',empresaId:''},desde,a.signal).then(r=>({siguiente:r.siguiente,opciones:r.jornadas.map(j=>({id:j.id,nombre:`${j.ruta.nombre} · ${fechaHoraBolivia(j.inicioProgramado)}`,detalle:j.empresa.razonSocial}))}))
      : (fuente==='/trayectorias'?trayectoriasApi.jornadas(token,desde,a.signal):fuente==='/fiscalizacion'?fiscalizacionApi.jornadas(token,desde,a.signal):actuacionesApi.jornadas(token,desde,a.signal))
        .then(r=>({siguiente:r.siguiente,opciones:r.jornadas.map(j=>({id:j.jornadaId,nombre:`${j.nombreRuta} · ${fechaHoraBolivia(j.inicioProgramado)}`,detalle:`${j.empresaOperadora} · versión ${j.numeroVersion}`}))}));
    void consulta.then(r=>{if(!a.signal.aborted){setOpciones(r.opciones);setSiguiente(r.siguiente);}})
      .catch(()=>{if(!a.signal.aborted)setError('No se pudo cargar el listado autorizado. Reintente o vuelva al expediente de origen.');})
      .finally(()=>{if(!a.signal.aborted)setCargando(false);});
    return()=>a.abort();
  },[fuente,token,desde,revision]);
  return <>
    {fuente ? <><SeleccionBuscable key={desde} etiqueta="Jornada para revisión" valor={valor} cambiar={cambiar} opciones={opciones} disabled={cargando}/>
      <div className="ct-paginacion"><button type="button" disabled={!desde||cargando} onClick={()=>setDesde(d=>Math.max(0,d-50))}>Jornadas anteriores</button><button type="button" disabled={siguiente===null||cargando} onClick={()=>setDesde(siguiente!)}>Más jornadas para revisión</button></div></>
      : <p>Abra una jornada desde una consulta autorizada o desde su expediente. La facultad de revisión no habilita otros listados.</p>}
    {cargando&&<p role="status">Consultando jornadas autorizadas…</p>}
    {error&&<p role="alert">{error}<button type="button" onClick={()=>setRevision(n=>n+1)}>Reintentar listado</button></p>}
    <details><summary>Diagnóstico de la referencia</summary><label>Referencia de jornada<input value={valor} onChange={e=>cambiar(e.target.value)}/></label></details>
  </>;
}
