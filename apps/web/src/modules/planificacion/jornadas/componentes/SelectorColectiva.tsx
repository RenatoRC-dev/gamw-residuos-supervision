import { useEffect, useState } from 'react';
import { requestJson } from '../../../../shared/api/http';
import { SeleccionBuscable } from '../../../../shared/ui/SeleccionBuscable';
import type { ResumenColectiva } from '../api/jornadasColectivas';
/** Búsqueda municipal paginada; el servidor valida facultades antes de consultar. */
export function SelectorColectiva({valor,fecha,cambiar}:{valor:string;fecha:string;cambiar:(id:string,fecha?:string)=>void}){
 const [desde,setDesde]=useState(fecha),[hasta,setHasta]=useState(fecha),[buscar,setBuscar]=useState(''),[pagina,setPagina]=useState(0);
 const [registros,setRegistros]=useState<ResumenColectiva[]>([]),[elegida,setElegida]=useState<ResumenColectiva|null>(null),[siguiente,setSiguiente]=useState<number|null>(null),[error,setError]=useState(''),[cargando,setCargando]=useState(false);
 useEffect(()=>{setDesde(fecha);setHasta(fecha);setPagina(0);},[fecha]);
 useEffect(()=>{const a=new AbortController();const t=setTimeout(()=>{setCargando(true);setError('');const q=new URLSearchParams({desde,hasta,buscar,desplazamiento:String(pagina)});requestJson<{registros:ResumenColectiva[];siguiente:number|null}>(`/jornadas-colectivas/busqueda?${q}`,'GET',undefined,a.signal).then(r=>{if(!a.signal.aborted){setRegistros(r.registros);setSiguiente(r.siguiente);const s=r.registros.find(c=>c.id===valor);if(s)setElegida(s);}}).catch(()=>{if(!a.signal.aborted){setRegistros([]);setError('No se pudo buscar. Revise el rango e intente nuevamente.');}}).finally(()=>{if(!a.signal.aborted)setCargando(false);});},250);return()=>{clearTimeout(t);a.abort();};},[desde,hasta,buscar,pagina,valor]);
 const opciones=[...(elegida?.id===valor&&!registros.some(c=>c.id===valor)?[elegida]:[]),...registros].map(c=>({id:c.id,nombre:`${c.codigo} · ${c.nombre}`,detalle:`${c.fechaOperativa} · ${c.servicios} servicios · ${c.empresas.join(', ')}`}));
 return <SeleccionBuscable etiqueta="Jornada colectiva" valor={valor} opciones={opciones} cargando={cargando} error={error} buscarOpciones={s=>{setBuscar(s);setPagina(0);}} cambiar={id=>{const c=registros.find(r=>r.id===id)??elegida;if(c?.id===id)setElegida(c);cambiar(id,c?.id===id?c.fechaOperativa:undefined);}}
 cabecera={<><p className="ct-suave">Código, nombre, empresa, placa o responsable.</p><div className="ct-fila-campos"><label>Desde<input type="date" value={desde} onChange={e=>{setDesde(e.target.value);setPagina(0);}}/></label><label>Hasta<input type="date" value={hasta} onChange={e=>{setHasta(e.target.value);setPagina(0);}}/></label></div></>}
 pie={<div className="ct-paginacion"><button type="button" disabled={!pagina||cargando} onClick={()=>setPagina(p=>Math.max(0,p-25))}>Anterior</button><span>Página {Math.floor(pagina/25)+1}</span><button type="button" disabled={siguiente===null||cargando} onClick={()=>setPagina(siguiente!)}>Siguiente</button></div>}/>;
}
