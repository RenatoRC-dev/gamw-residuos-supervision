import { useEffect, useRef, useState } from 'react';
import { useCapacidades } from '../../../app/capacidades';
import { SeleccionBuscable, type ElementoSeleccion } from '../../../shared/ui/SeleccionBuscable';
import { SelectorJornadaRevision } from '../../monitoreo/revision/componentes/SelectorJornadaRevision';
import { fiscalizacionApi } from '../../fiscalizacion/api/fiscalizacion';
import { actuacionesApi } from '../../correctivas/api/actuaciones';
import { solicitarReclamos, type Pagina, type Reclamo } from '../api/reclamos';
import { fechaHoraBolivia } from '../../../shared/ui/fecha';

type Tipo = 'JORNADA'|'RECLAMO'|'INSPECCION'|'INCIDENCIA'|'ACCION_CORRECTIVA';
const etiquetas:Record<Tipo,string>={JORNADA:'Jornada',RECLAMO:'Reclamo recibido',INSPECCION:'Inspección de campo',INCIDENCIA:'Incidencia registrada',ACCION_CORRECTIVA:'Acción correctiva'};
export function CampoAntecedente({token,nombre,tipo:tipoInicial,obligatorio=false,elegirTipo=false}:{token:string;nombre:string;tipo:Tipo;obligatorio?:boolean;elegirTipo?:boolean}) {
  const {efectivas}=useCapacidades();
  const [tipo,setTipo]=useState(tipoInicial),[valor,setValor]=useState(''),[jornada,setJornada]=useState(''),[abierto,setAbierto]=useState(obligatorio);
  const [opciones,setOpciones]=useState<ElementoSeleccion[]>([]),[desde,setDesde]=useState(0),[siguiente,setSiguiente]=useState<number|null>(null);
  const [cargando,setCargando]=useState(false),[error,setError]=useState(''),[revision,setRevision]=useState(0);
  const campo=useRef<HTMLInputElement>(null);
  // Las inspecciones se leen del expediente de fiscalización: su permiso de consulta es FISCALIZACION_CONSULTAR.
  const permiso=tipo==='RECLAMO'?'RECLAMO_CONSULTAR':tipo==='INSPECCION'?'FISCALIZACION_CONSULTAR':'CORRECTIVA_CONSULTAR';
  const consultaPermitida=tipo==='JORNADA'||efectivas?.municipales?.includes(permiso)===true;
  useEffect(()=>{const form=campo.current?.form;const reiniciar=()=>{setValor('');setJornada('');setError('');};form?.addEventListener('reset',reiniciar);return()=>form?.removeEventListener('reset',reiniciar);},[]);
  useEffect(()=>{
    const a=new AbortController();setOpciones([]);setError('');setCargando(false);
    if(!abierto||!consultaPermitida||tipo==='JORNADA'||(tipo!=='RECLAMO'&&!jornada))return()=>a.abort();
    setCargando(true);
    const consulta:Promise<{opciones:ElementoSeleccion[];siguiente:number|null}>=tipo==='RECLAMO'
      ? solicitarReclamos<Pagina<Reclamo>>(token,`/reclamos-institucionales?desplazamiento=${desde}`,a.signal).then(r=>({siguiente:r.siguiente,opciones:r.registros.map(x=>({id:x.id,nombre:x.descripcion.slice(0,120),detalle:fechaHoraBolivia(x.recibidoEn)}))}))
      : tipo==='INSPECCION'?fiscalizacionApi.expediente(token,jornada,a.signal).then(r=>({siguiente:null,opciones:r.inspecciones.map(x=>({id:x.id,nombre:x.observaciones.slice(0,120),detalle:fechaHoraBolivia(x.realizadaEn)}))}))
      : actuacionesApi.expediente(token,jornada,a.signal).then(r=>({siguiente:null,opciones:tipo==='INCIDENCIA'?r.incidencias.map(x=>({id:x.id,nombre:x.descripcion.slice(0,120),detalle:fechaHoraBolivia(x.ocurridaEn)})):r.acciones.map(x=>({id:x.accion.id,nombre:x.accion.descripcion.slice(0,120),detalle:fechaHoraBolivia(x.accion.creadaEn)}))}));
    void consulta.then(r=>{if(!a.signal.aborted){setOpciones(r.opciones);setSiguiente(r.siguiente);}})
      .catch(()=>{if(!a.signal.aborted){setValor('');setError('No se pudo consultar el antecedente autorizado. Reintente; no se confirmó ninguna relación.');}})
      .finally(()=>{if(!a.signal.aborted)setCargando(false);});
    return()=>a.abort();
  },[token,tipo,jornada,desde,abierto,consultaPermitida,revision]);
  return <details open={abierto} onToggle={e=>setAbierto(e.currentTarget.open)}>
    <summary>{elegirTipo?'Relacionar un antecedente':`Relacionar ${etiquetas[tipo].toLowerCase()}`}{!obligatorio?' (opcional)':''}{valor?' · seleccionado':''}</summary>
    <input ref={campo} type="hidden" name={nombre} value={valor} data-referencia-obligatoria={obligatorio?'true':undefined}/>
    {elegirTipo&&<label>Tipo de antecedente<select name="tipo" value={tipo} onChange={e=>{setTipo(e.target.value as Tipo);setValor('');setDesde(0);}}>
      {(['JORNADA','INCIDENCIA','ACCION_CORRECTIVA','INSPECCION'] as Tipo[]).map(t=><option key={t} value={t}>{etiquetas[t]}</option>)}</select></label>}
    {!consultaPermitida?<>
      <p>Su cuenta no puede listar este tipo de antecedente. Si tiene la referencia documentada, el servidor verificará que exista y que pueda relacionarla.</p>
      <details><summary>Diagnóstico de la referencia</summary><label>Referencia del antecedente<input value={valor} onChange={e=>setValor(e.target.value.trim())}/></label></details>
    </>:<>
      {tipo!=='RECLAMO'&&<SelectorJornadaRevision token={token} valor={tipo==='JORNADA'?valor:jornada} cambiar={id=>{setJornada(id);setValor(tipo==='JORNADA'?id:'');}}/>}
      {tipo!=='JORNADA'&&(tipo==='RECLAMO'||jornada)&&<SeleccionBuscable key={`${tipo}:${jornada}:${desde}`} etiqueta={etiquetas[tipo]} valor={valor} cambiar={setValor} opciones={opciones} disabled={cargando}/>}
      {cargando&&<p role="status">Consultando antecedentes…</p>}
      {error&&<p role="alert">{error}<button type="button" onClick={()=>setRevision(n=>n+1)}>Reintentar antecedentes</button></p>}
      {tipo==='RECLAMO'&&<div className="ct-paginacion"><button type="button" disabled={!desde||cargando} onClick={()=>setDesde(d=>Math.max(0,d-50))}>Reclamos anteriores</button><button type="button" disabled={siguiente===null||cargando} onClick={()=>setDesde(siguiente!)}>Más reclamos</button></div>}
    </>}
    {valor&&<button type="button" onClick={()=>setValor('')}>Quitar relación seleccionada</button>}
  </details>;
}
