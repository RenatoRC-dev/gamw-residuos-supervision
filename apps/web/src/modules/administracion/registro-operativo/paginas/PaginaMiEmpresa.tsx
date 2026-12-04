import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiPersonal, type ContextoEmpresa, type EquipoEmpresa } from '../api/personal';
import { PersonalMiEmpresa } from '../componentes/PersonalMiEmpresa';
import { Boton, Carga, EncabezadoPagina, EstadoError, EstadoVacio, TablaResponsiva } from '../../../../shared/ui/Institucional';
import { Pestanas } from '../../../../shared/ui/Pestanas';
import '../componentes/personal.css';
import { periodoBolivia } from '../../../../shared/ui/fecha';
import { Icono } from '../../../../shared/ui/Icono';
import { useCapacidades } from '../../../../app/capacidades';

export function PaginaMiEmpresa(){
 const {accesos}=useCapacidades();
 const [contextos,setContextos]=useState<ContextoEmpresa[]|null>(null),[periodo,setPeriodo]=useState(''),[datos,setDatos]=useState<EquipoEmpresa|null>(null),[error,setError]=useState(''),[revision,setRevision]=useState(0),[tab,setTab]=useState('personal'),[equipoVersion,setEquipoVersion]=useState(0);
 useEffect(()=>{const a=new AbortController();setError('');setContextos(null);setDatos(null);apiPersonal.contextos(a.signal).then(cs=>{if(!a.signal.aborted){setContextos(cs);setPeriodo(actual=>cs.some(p=>p.id===actual)?actual:cs[0]?.id??'');}}).catch(()=>{if(!a.signal.aborted)setError('No se pudo consultar su contexto autorizado. Actualice para verificar su acceso.');});return()=>a.abort();},[revision]);
 // Tras una actualización del personal se conserva la vista y se recarga solo el equipo del período.
 useEffect(()=>{if(!periodo||!contextos)return;const a=new AbortController();setError('');apiPersonal.equipo(periodo,a.signal).then(d=>{if(!a.signal.aborted)setDatos(d);}).catch(()=>{if(!a.signal.aborted){setDatos(null);setError('Este período no está disponible o su autorización cambió. Vuelva a consultar.');}});return()=>a.abort();},[periodo,contextos,equipoVersion]);
 return <main className="pagina ct-mi-empresa"><EncabezadoPagina seccion="Empresa operadora" titulo="Mi empresa" descripcion="Su equipo, vehículos y operación dentro del período autorizado." acciones={<Boton onClick={()=>setRevision(r=>r+1)}>Actualizar</Boton>}/>
  {error?<EstadoError mensaje={error} reintentar={()=>setRevision(r=>r+1)}/>:!contextos?<Carga/>:!contextos.length?<EstadoVacio titulo="Sin contexto autorizado" descripcion="Solicite a la administración revisar su acceso por período."/>:<>
   {contextos.length>1&&<label>Empresa y período<select value={periodo} onChange={e=>{setDatos(null);setPeriodo(e.target.value);}}>{contextos.map(p=><option key={p.id} value={p.id}>{p.empresa} · {periodoBolivia(p.fechaInicio,p.fechaFin)}</option>)}</select></label>}
   {!datos?<Carga texto="Consultando recursos del período…"/>:<><div className="ct-contexto-empresa ct-identidad-empresa"><span className="tarjeta-area-icono" aria-hidden="true"><Icono nombre="edificio"/></span><div><h2>{datos.contexto.empresa}</h2><p>Período autorizado {periodoBolivia(datos.contexto.fechaInicio,datos.contexto.fechaFin)}</p></div></div>
    <ul className="ct-resumen-fila" aria-label="Resumen del período">
     <li><strong>{datos.personal.filter(p=>p.activo).length}</strong> personas vigentes</li>
     <li><strong>{datos.personal.filter(p=>p.activo&&p.estadoAcceso==='SIN_CUENTA').length}</strong> sin cuenta de acceso</li>
     <li><strong>{datos.vehiculos.filter(v=>v.activo&&v.vinculoActivo).length}</strong> vehículos vinculados</li>
    </ul>
    <Pestanas id="mi-empresa" etiqueta="Espacios de mi empresa" activa={tab} alCambiar={setTab} pestanas={[
     {id:'personal',titulo:'Mi personal',resumen:datos.personal.length,contenido:<PersonalMiEmpresa datos={datos} periodo={periodo} actualizar={()=>setEquipoVersion(v=>v+1)}/>},
     {id:'vehiculos',titulo:'Mis vehículos',contenido:<section><h3>Mis vehículos</h3>{!datos.vehiculos.length?<EstadoVacio titulo="Sin vehículos vinculados en este período"/>:<TablaResponsiva etiqueta="Vehículos de mi empresa" registros={datos.vehiculos} clave={v=>`${v.id}:${v.fechaInicio}`} columnas={[{titulo:'Placa',contenido:v=><strong>{v.placa}</strong>},{titulo:'Vínculo',contenido:v=><>{periodoBolivia(v.fechaInicio,v.fechaFin)}</>},{titulo:'Estado',contenido:v=><span>{v.activo&&v.vinculoActivo?'Activo':'Inactivo'}</span>}]}/>}<p className="ct-nota">La selección para una jornada verifica nuevamente vigencia y disponibilidad del vehículo. Los cambios de registro requieren autorización municipal.</p></section>},
     {id:'operacion',titulo:'Mi operación',contenido:<section><h3>Mi operación</h3><p>Acciones autorizadas para su empresa en este período.</p>
      <div className="ct-accesos-operacion">
       {([['/empresa/jornadas','calendario','Programación de empresa','Jornadas, recursos asignados y reprogramaciones.'],['/empresa/correctivas','respuesta','Acciones correctivas','Solicitudes municipales y respuestas de la empresa.'],['/empresa/monitoreo','monitoreo','Monitoreo de mi empresa','Últimas posiciones y trayectorias del período.']] as const)
        .filter(([r])=>accesos?.[r]==='permitido'||accesos?.[r]==='sin-verificar').map(([r,i,t,d])=><Link key={r} to={r} className="ct-acceso-operacion"><Icono nombre={i} tamano={22}/><span><strong>{t}</strong><small>{d}</small></span></Link>)}
      </div>
      {!['permitido','sin-verificar'].includes(accesos?.['/empresa/jornadas']??'')&&<p className="ct-suave">Sin acciones operativas habilitadas: requieren una concesión de período vigente.</p>}</section>},
    ]}/>
   </>}
  </>}
 </main>;
}
