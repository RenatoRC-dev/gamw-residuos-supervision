import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { requestArchivo, requestJson } from '../../../shared/api/http';
import { SeleccionContextoHistorico } from './SeleccionContextoHistorico';
import { SeleccionBuscable } from '../../../shared/ui/SeleccionBuscable';
import { fechaHoraBolivia } from '../../../shared/ui/fecha';
import { apiJornadasColectivas } from '../../planificacion/jornadas/api/jornadasColectivas';

const TIPOS=[['COLECTIVA','Jornada colectiva','Planificación y evidencia de sus servicios.'],['SERVICIO','Vehículo y servicio','Responsable histórico, ruta y ejecución registrada.'],['FISCALIZACION','Inspección y fiscalización','Observaciones y determinaciones humanas conservadas.'],['CORRECTIVAS','Incidencias y correctivas','Solicitud, respuestas y verificación municipal.'],['CONSOLIDADO','Servicio consolidado','Recuentos por fecha, empresa y período.']] as const;
interface Documento {titulo:string;tipo:string;generadoEn:string;zona:string;demo:boolean;contexto:string[];secciones:{titulo:string;columnas:string[];filas:string[][]}[];limitaciones:string[]}
/** Vista previa y exportaciones se calculan en el servidor desde los mismos filtros. */
export function CentroReportes(){
 const [params,setParams]=useSearchParams();
 const hoy=new Date(Date.now()-4*3600000).toISOString().slice(0,10);
 const [f,setF]=useState(()=>({tipo:params.get('tipo')??'CONSOLIDADO',desde:params.get('desde')??hoy,hasta:params.get('hasta')??hoy,empresaId:'',periodoId:'',colectivaId:params.get('colectivaId')??'',servicioId:params.get('servicioId')??''}));
 const [colectivas,setColectivas]=useState<{id:string;nombre:string;detalle:string}[]>([]);
 const [doc,setDoc]=useState<Documento|null>(null),[aplicados,setAplicados]=useState(''),[error,setError]=useState(''),[ocupado,setOcupado]=useState('');
 const control=useRef<AbortController|null>(null);
 useEffect(()=>()=>control.current?.abort(),[]);
 useEffect(()=>{const a=new AbortController();apiJornadasColectivas.listar({desde:f.desde,hasta:f.hasta,buscar:'',empresaId:f.empresaId},a.signal).then(r=>setColectivas(r.map(c=>({id:c.id,nombre:`${c.codigo} · ${c.nombre}`,detalle:c.fechaOperativa})))).catch(()=>setColectivas([]));return()=>a.abort();},[f.desde,f.hasta,f.empresaId]);
 const cambio=(v:Partial<typeof f>)=>{control.current?.abort();setOcupado('');setF(x=>({...x,...v}));setDoc(null);setError('');};
 const consulta=()=>{const q=new URLSearchParams();Object.entries(f).forEach(([k,v])=>{if(v&& !((k==='colectivaId'&&f.tipo!=='COLECTIVA')||(k==='servicioId'&&['COLECTIVA','CONSOLIDADO'].includes(f.tipo))))q.set(k,v);});return q.toString();};
 const previsualizar=async()=>{control.current?.abort();const a=new AbortController();control.current=a;setError('');setOcupado('vista');setDoc(null);const q=consulta();try{const d=await requestJson<Documento>(`/reportes-servicio/documento?${q}`,'GET',undefined,a.signal);if(!a.signal.aborted){setDoc(d);setAplicados(q);setParams(q,{replace:true});}}catch(e){if(!a.signal.aborted)setError(e instanceof Error?e.message:'No se pudo preparar el reporte.');}finally{if(!a.signal.aborted)setOcupado('');}};
 const descargar=async(formato:'pdf'|'docx')=>{const a=new AbortController();control.current=a;setError('');setOcupado(formato);try{const b=await requestArchivo(`/reportes-servicio/documento/${formato}?${aplicados}`,a.signal);if(a.signal.aborted)return;const u=URL.createObjectURL(b),enlace=document.createElement('a');enlace.href=u;enlace.download=`CiviTraza-${doc?.tipo.toLowerCase()}-${f.desde}.${formato}`;enlace.click();setTimeout(()=>URL.revokeObjectURL(u),1000);}catch(e){if(!a.signal.aborted)setError(e instanceof Error?e.message:'No se pudo descargar. Intente nuevamente.');}finally{if(!a.signal.aborted)setOcupado('');}};
 return <section className="ct-centro-reportes" aria-label="Centro de reportes institucionales">
  <h2>Preparar un documento</h2>
  <div className="ct-tipos-reportes" role="group" aria-label="Tipo de reporte">{TIPOS.map(([id,nombre,detalle])=><button key={id} type="button" aria-pressed={f.tipo===id} onClick={()=>cambio({tipo:id})}><strong>{nombre}</strong><span>{detalle}</span></button>)}</div>
  <form onSubmit={e=>{e.preventDefault();void previsualizar();}} className="ct-reporte-filtros">
   <label>Desde<input required type="date" value={f.desde} onChange={e=>cambio({desde:e.target.value})}/></label><label>Hasta<input required type="date" value={f.hasta} onChange={e=>cambio({hasta:e.target.value})}/></label>
   {f.tipo==='COLECTIVA'&&<SeleccionBuscable etiqueta="Jornada colectiva del reporte" valor={f.colectivaId} cambiar={colectivaId=>cambio({colectivaId})} opciones={colectivas}/>}
   <SeleccionContextoHistorico valor={{empresaId:f.empresaId,periodoId:f.periodoId,...(!['COLECTIVA','CONSOLIDADO'].includes(f.tipo)?{jornadaId:f.servicioId}:{})}} cambiar={c=>cambio({...c,...(c.jornadaId!==undefined?{servicioId:c.jornadaId}:{})})}/>
   <button className="boton boton-primario" disabled={!!ocupado} type="submit">{ocupado==='vista'?'Preparando…':'Vista previa'}</button>
  </form>
  {error&&<p role="alert">{error}</p>}
  {doc&&<article className="ct-reporte-previa" aria-label="Vista previa del documento">
   <header className="ct-encabezado"><div><h2>{doc.titulo}</h2><p>{fechaHoraBolivia(doc.generadoEn)} · {doc.zona}{doc.demo?' · DEMO':''}</p></div><div className="ct-encabezado-acciones"><button disabled={!!ocupado} onClick={()=>void descargar('pdf')}>{ocupado==='pdf'?'Generando PDF…':'Descargar PDF'}</button><button disabled={!!ocupado} onClick={()=>void descargar('docx')}>{ocupado==='docx'?'Generando Word…':'Descargar Word editable'}</button></div></header>
   {doc.contexto.map(c=><p key={c}>{c}</p>)}
   {doc.secciones.map((s,i)=><details key={i} open={i===0}><summary>{i+1}. {s.titulo}</summary><div className="ct-tabla-contenedor"><table className="ct-tabla-evidencia"><thead><tr>{s.columnas.map(c=><th key={c}>{c}</th>)}</tr></thead><tbody>{s.filas.map((r,n)=><tr key={n}>{r.map((c,k)=><td key={k} data-etiqueta={s.columnas[k]}>{c}</td>)}</tr>)}</tbody></table></div></details>)}
   <details><summary>Fuentes y limitaciones</summary>{doc.limitaciones.map(l=><p key={l}>{l}</p>)}</details>
   <p className="ct-suave">Cada descarga vuelve a comprobar su autorización y consulta los registros vigentes; puede reflejar nuevas recepciones posteriores a esta vista previa.</p>
  </article>}
 </section>;
}
