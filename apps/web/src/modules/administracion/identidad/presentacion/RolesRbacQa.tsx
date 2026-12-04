import { useEffect, useRef, useState } from 'react';
import type { Opciones } from '../api/administracion';
import { rbacQa, type RolQa, type ImpactoQa } from '../api/rbacQa';
import { SeleccionPermisos } from './SeleccionPermisos';
import { describirPermiso } from './permisos';
import { nombrePerfil, descripcionPerfil, areaPermiso } from './modeloAcceso';
import { DialogoConfirmacion } from '../../../../shared/ui/DialogoConfirmacion';
import { PanelPermisos } from './ResumenAcceso';

const ALCANCES: Record<string, string> = { MUNICIPAL: 'Municipal', PERIODO: 'Empresa y período de servicio', ASIGNACION: 'Asignación operativa' };

export function RolesRbacQa({ token, opciones, actualizado, cuentasPorRol, catalogo }: { token: string; opciones: Opciones; actualizado: () => void; cuentasPorRol?: Record<string,number>; catalogo?: RolQa[] }) {
  const [roles,setRoles]=useState<RolQa[]>([]), [revision,setRevision]=useState(0), [editando,setEditando]=useState<RolQa | 'nuevo' | null>(null);
  const [nombre,setNombre]=useState(''), [ambito,setAmbito]=useState(''), [seleccion,setSeleccion]=useState<string[]>([]), [motivo,setMotivo]=useState('');
  const [error,setError]=useState(''), [mensaje,setMensaje]=useState(''), [ocupado,setOcupado]=useState(false), [impacto,setImpacto]=useState<ImpactoQa | null>(null);
  const [viendo,setViendo]=useState<RolQa | null>(null);
  const peticion=useRef<Record<string,unknown> | null>(null);
  useEffect(()=>{if(catalogo){setRoles(catalogo);return;}const a=new AbortController();setError('');rbacQa<RolQa[]>(token,'/roles','GET',undefined,a.signal).then(r=>{if(!a.signal.aborted)setRoles(r);}).catch(e=>{if(!a.signal.aborted)setError((e as Error).message);});return()=>a.abort();},[token,revision,catalogo]);
  const ambitos=[...new Map(opciones.facultades.filter(f=>f.periodoServicioId).map(f=>[f.periodoServicioId!,f])).values()];
  const facultades=opciones.facultades.filter(f=>f.periodoServicioId===(ambito||null));
  function abrir(r: RolQa | 'nuevo') {setEditando(r);setNombre(r==='nuevo'?'':nombrePerfil(r));setSeleccion(r==='nuevo'?[]:r.permisos);setAmbito(r==='nuevo'||r.alcance==='MUNICIPAL'?'':ambitos.find(a=>r.permisos.every(p=>opciones.facultades.some(f=>f.permiso===p&&f.periodoServicioId===a.periodoServicioId)))?.periodoServicioId??'');setMotivo('');setError('');setImpacto(null);peticion.current=null;}
  async function revisar() {
    if(!editando)return;setOcupado(true);setError('');
    const datos={solicitudId:crypto.randomUUID(),version:editando==='nuevo'?0:editando.version_actual,nombre:editando!=='nuevo'&&nombre===nombrePerfil(editando)?editando.nombre:nombre,alcance:ambito?'PERIODO':'MUNICIPAL',permisos:seleccion,periodoServicioId:ambito||null,motivo,confirmacion:null};
    try { const p=editando==='nuevo'?{agregados:seleccion,retirados:[],sinCambios:[],afectados:[],confirmacion:''}:await rbacQa<ImpactoQa>(token,`/roles/${editando.id}/previsualizacion`,'POST',datos);peticion.current={...datos,confirmacion:p.confirmacion||null};setImpacto(p); }
    catch(e){setError((e as Error).message);}finally{setOcupado(false);}
  }
  async function guardar() {if(!editando||!peticion.current)return;setOcupado(true);setError('');try{await rbacQa(token,editando==='nuevo'?'/roles':`/roles/${editando.id}`,editando==='nuevo'?'POST':'PUT',peticion.current);setEditando(null);setImpacto(null);peticion.current=null;setRevision(r=>r+1);actualizado();setMensaje('Perfil guardado. El acceso de las cuentas asignadas se ha actualizado.');}catch(e){setError((e as Error).message);}finally{setOcupado(false);}}
  const editable=(r:RolQa)=>!r.protegido&&r.alcance!=='ASIGNACION'&&opciones.puedeAdministrarPermisos&&(r.alcance==='MUNICIPAL'?r.permisos.every(p=>opciones.facultades.some(f=>f.permiso===p&&!f.periodoServicioId)):ambitos.some(a=>r.permisos.every(p=>opciones.facultades.some(f=>f.permiso===p&&f.periodoServicioId===a.periodoServicioId))));
  const originales=editando&&editando!=='nuevo'?editando.permisos:[];
  const altas=seleccion.filter(p=>!originales.includes(p)),bajas=originales.filter(p=>!seleccion.includes(p));
  const sinGuardar=!!editando&&(altas.length+bajas.length>0||(editando==='nuevo'?!!nombre:nombre!==nombrePerfil(editando)));
  const areasSeleccion=[...new Set(seleccion.map(areaPermiso))].sort((a,b)=>a.localeCompare(b,'es'));
  return <section className="ct-catalogo" aria-label="Catálogo de perfiles">
    <div className="ct-seccion-titulo"><div><h2>Perfiles de acceso</h2><p>Conjuntos de permisos que se asignan a las cuentas según su responsabilidad.</p></div>{!editando&&opciones.puedeAdministrarPermisos&&opciones.facultades.length>0&&<button type="button" className="boton boton-primario" onClick={()=>abrir('nuevo')}>Crear perfil</button>}</div>
    {error&&!impacto&&<div role="alert" className="aviso aviso-error">{error}<button type="button" className="boton boton-texto" onClick={()=>setRevision(v=>v+1)}>Volver a intentar</button></div>}{mensaje&&<p role="status" className="aviso aviso-exito">{mensaje}</p>}
    {!editando&&<div className="ct-perfiles-grid">{roles.map(r=>{const permisos=[...new Set(r.permisos)],areas=[...new Set(permisos.map(areaPermiso))].sort((a,b)=>a.localeCompare(b,'es')),cuentas=cuentasPorRol?.[r.id]??r.cuentas_afectadas;
      const [estado,claseEstado]=r.protegido?['Protegido','protegido']:r.alcance==='ASIGNACION'?['Operativo','operativo']:r.version_actual>1?['Modificado','modificado']:['Original','original'];
      return <article key={r.id} className="ct-perfil">
        <header className="ct-perfil-cabecera"><h3>{nombrePerfil(r)}</h3><span className={`ct-perfil-estado ct-perfil-estado-${claseEstado}`} title={r.version_actual>1?`Versión ${r.version_actual}`:undefined}>{estado}</span></header>
        <p className="ct-perfil-proposito">{descripcionPerfil(r)}</p>
        <p className="ct-perfil-alcance">{ALCANCES[r.alcance]??'Municipal'}</p>
        {areas.length>0?<ul className="ct-perfil-areas" aria-label="Módulos">{areas.map(a=><li key={a}>{a}</li>)}</ul>:<p className="ct-nota">El acceso depende de las jornadas asignadas en la aplicación móvil.</p>}
        {permisos.length>0&&<p className="ct-perfil-principales">{permisos.slice(0,3).map(p=>describirPermiso(p).nombre).join(' · ')}{permisos.length>3&&` · y ${permisos.length-3} más`}</p>}
        {permisos.length===0&&r.alcance==='ASIGNACION'&&<p className="ct-perfil-principales">Aplicación móvil · jornadas asignadas · vehículo y ruta · inicio/fin · GPS · incidencias</p>}
        <footer className="ct-perfil-pie"><span>{permisos.length===0&&r.alcance==='ASIGNACION'?<strong>Operación móvil</strong>:<><strong>{permisos.length}</strong> permisos</>} · <strong>{cuentas}</strong> {cuentas===1?'cuenta':'cuentas'}</span>
          <span className="ct-perfil-acciones">{permisos.length>0&&<button type="button" className="boton boton-texto" onClick={()=>setViendo(r)}>Ver permisos</button>}{editable(r)&&<button type="button" className="boton boton-secundario boton-compacto" onClick={()=>abrir(r)}>Editar perfil</button>}</span></footer>
      </article>;})}</div>}
    {viendo&&<PanelPermisos titulo={nombrePerfil(viendo)} subtitulo={`${new Set(viendo.permisos).size} permisos · ${ALCANCES[viendo.alcance]??'Municipal'}`} permisos={[...new Set(viendo.permisos)].map(permiso=>({permiso,periodoServicioId:null,incluyeHistorico:false}))} etiquetaAmbito={()=>'Municipal'} alCerrar={()=>setViendo(null)}/>}
    {editando&&<form className="editor-rol" onSubmit={e=>{e.preventDefault();void revisar();}}>
      <div className="editor-rol-cabecera"><h3>{editando==='nuevo'?'Crear perfil':`Editar perfil: ${nombrePerfil(editando)}`}</h3>{sinGuardar&&<span className="ct-sin-guardar" role="status">Cambios sin guardar</span>}</div>
      <div className="editor-rol-cuerpo"><fieldset disabled={ocupado} className="editor-rol-principal"><div className="rbac-campos"><label>Nombre del perfil<input required maxLength={120} value={nombre} onChange={e=>setNombre(e.target.value)}/></label>
      <label>Ámbito de validación<select aria-label="Ámbito de validación" value={ambito} onChange={e=>{setAmbito(e.target.value);if(editando==='nuevo')setSeleccion([]);}}><option value="" disabled={editando!=='nuevo'&&editando.alcance!=='MUNICIPAL'}>Municipal</option>{ambitos.map(f=><option key={f.periodoServicioId} value={f.periodoServicioId!} disabled={editando!=='nuevo'&&editando.alcance==='MUNICIPAL'}>{f.empresa} · {f.fechaInicio} — {f.fechaFin}</option>)}</select></label></div>
      <p className="ct-nota">{ambito?'Perfil de empresa: solo podrá asignarse dentro de un período de servicio autorizado.':'Perfil municipal: se asigna a cuentas del personal del GAMW.'} Solo se ofrecen los permisos que su cuenta está facultada a delegar.</p>
      <SeleccionPermisos codigos={[...facultades.map(f=>f.permiso),...seleccion]} seleccionados={seleccion} cambiar={setSeleccion} originales={editando==='nuevo'?undefined:originales}/>
      <label>Justificación del cambio<textarea required maxLength={4000} value={motivo} onChange={e=>setMotivo(e.target.value)}/></label>
      <div className="acciones-formulario"><button className="boton boton-primario" disabled={!seleccion.length}>Revisar impacto</button><button type="button" className="boton boton-texto" onClick={()=>setEditando(null)}>{sinGuardar?'Descartar cambios':'Cancelar edición'}</button></div></fieldset>
      <aside className="editor-rol-resumen" aria-label="Resumen del perfil"><h4>Resumen</h4>
        <p><strong>{seleccion.length}</strong> {seleccion.length===1?'permiso':'permisos'} en <strong>{areasSeleccion.length}</strong> {areasSeleccion.length===1?'módulo':'módulos'}</p>
        {areasSeleccion.length>0&&<ul>{areasSeleccion.map(a=><li key={a}><span>{a}</span><span>{seleccion.filter(p=>areaPermiso(p)===a).length}</span></li>)}</ul>}
        {editando!=='nuevo'&&(altas.length>0||bajas.length>0)&&<p className="editor-rol-cambios">{altas.length>0&&<span className="ct-marca-alta">+{altas.length} añadidos</span>}{bajas.length>0&&<span className="ct-marca-baja">−{bajas.length} retirados</span>}</p>}
        {editando!=='nuevo'&&<p className="ct-nota">Afecta a {cuentasPorRol?.[editando.id]??editando.cuentas_afectadas} {(cuentasPorRol?.[editando.id]??editando.cuentas_afectadas)===1?'cuenta asignada':'cuentas asignadas'}. Verá el detalle antes de confirmar.</p>}
      </aside></div></form>}
    {impacto&&<DialogoConfirmacion titulo="Confirmar cambio de perfil" ocupado={ocupado} alCancelar={()=>{setImpacto(null);peticion.current=null;}}>
      {error&&<p role="alert" className="aviso aviso-error">{error}</p>}<p><strong>{nombre}</strong> · {motivo}</p>
      {([['Añadidos',impacto.agregados],['Retirados',impacto.retirados],['Sin cambios',impacto.sinCambios]] as const).map(([t,ps])=><details key={t} open><summary>{t} ({ps.length})</summary><ul>{ps.map(p=><li key={p}>{describirPermiso(p).nombre}</li>)}</ul></details>)}
      <h4>Cuentas afectadas</h4>{!impacto.afectados.length?<p>Ninguna cuenta asignada. Crear un perfil no concede acceso por sí solo.</p>:<ul>{impacto.afectados.map((a,i)=><li key={i}>{a.nombre_usuario}{a.periodo_id?` · ${ambitos.find(f=>f.periodoServicioId===a.periodo_id)?.empresa??'Período autorizado'}`:' · Municipal'}</li>)}</ul>}
      <div className="acciones-formulario"><button type="button" className="boton boton-primario" disabled={ocupado} onClick={()=>void guardar()}>Confirmar perfil</button><button type="button" className="boton boton-texto" disabled={ocupado} onClick={()=>{setImpacto(null);peticion.current=null;}}>Volver a editar</button></div>
    </DialogoConfirmacion>}
  </section>;
}
