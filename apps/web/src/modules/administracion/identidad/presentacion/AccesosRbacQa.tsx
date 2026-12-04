import { useEffect, useRef, useState } from 'react';
import type { Opciones } from '../api/administracion';
import { rbacQa, claveQa, mismoPermiso, type AccesoQa, type Cambio, type CambioRol, type Clave, type RolQa } from '../api/rbacQa';
import { describirPermiso } from './permisos';
import { SeleccionPermisos } from './SeleccionPermisos';
import { DialogoConfirmacion } from '../../../../shared/ui/DialogoConfirmacion';
import { fechaHoraBolivia } from '../../../../shared/ui/fecha';
import { useCapacidades } from '../../../../app/capacidades';
import { proyectarAcceso } from './proyectarAcceso';
import { areaPermiso, nombrePerfil, descripcionPerfil, separarAcceso } from './modeloAcceso';
import { Boton, Carga, Notificacion } from '../../../../shared/ui/Institucional';
import { PanelPermisos, ResumenAcceso } from './ResumenAcceso';

const acciones = { AGREGAR: 'Añadir', REVOCAR: 'Retirar adicional', EXCLUIR: 'Excluir', RETIRAR_EXCLUSION: 'Retirar exclusión' };
export function AccesosRbacQa({ token, id, usuarioActual, opciones, actualizado }: { token: string; id: string; usuarioActual: string; opciones: Opciones; actualizado?: () => void }) {
  const [datos, setDatos] = useState<AccesoQa | null>(null), [roles, setRoles] = useState<RolQa[]>([]), [version, setVersion] = useState(0);
  const [error, setError] = useState(''), [mensaje, setMensaje] = useState(''), [ocupado, setOcupado] = useState(false);
  const [ambito, setAmbito] = useState(''), [historico, setHistorico] = useState(false), [accion, setAccion] = useState<Cambio['accion']>('AGREGAR');
  const [seleccion, setSeleccion] = useState<string[]>([]), [cambios, setCambios] = useState<Cambio[]>([]), [cambiosRoles, setCambiosRoles] = useState<CambioRol[]>([]);
  const [anteriores,setAnteriores] = useState(false), [selector, setSelector] = useState<'permisos'|'roles'|null>(null), [rolId, setRolId] = useState(''), [revisar, setRevisar] = useState(false), [motivo, setMotivo] = useState('');
  const [todos, setTodos] = useState<{ titulo: string; permisos: Clave[] } | null>(null);
  const solicitud = useRef<object | null>(null), { refrescar } = useCapacidades();
  useEffect(() => {
    const a = new AbortController(); setDatos(null); setError('');
    Promise.all([rbacQa<AccesoQa>(token, `/cuentas/${id}`, 'GET', undefined, a.signal), rbacQa<RolQa[]>(token, '/roles', 'GET', undefined, a.signal)])
      .then(([d,r]) => { if (!a.signal.aborted) { setDatos(d); setRoles(r); } }).catch(e => { if (!a.signal.aborted) setError((e as Error).message); });
    return () => a.abort();
  }, [token,id,version]);
  const periodo = ambito || null;
  const facultades = opciones.facultades.filter(f => f.periodoServicioId === periodo);
  const ambitos = [...new Map(opciones.facultades.filter(f => f.periodoServicioId && datos?.periodosElegibles?.includes(f.periodoServicioId)).map(f => [f.periodoServicioId!, f])).values()];
  const etiquetaAmbito = (p: string | null) => p === null ? 'Municipal' : (() => { const f=ambitos.find(x => x.periodoServicioId === p); return f ? `${f.empresa} · ${f.fechaInicio} — ${f.fechaFin}` : datos?.roles.find(x => x.periodo_id === p)?.empresa ?? 'Período autorizado'; })();
  const editable = datos && datos.cuenta.activo && !datos.cuenta.administracionProtegida && datos.cuenta.id !== usuarioActual;
  const origen = accion === 'REVOCAR' ? (datos?separarAcceso(datos)[anteriores?'previos':'adicionales']:[]) : accion === 'RETIRAR_EXCLUSION' ? datos?.exclusiones.map(claveQa) : accion === 'EXCLUIR' ? datos?.efectivos : null;
  const disponibles = facultades.filter(f=>!(accion==='REVOCAR'||accion==='RETIRAR_EXCLUSION')||!origen?.find(c=>c.permiso===f.permiso&&c.periodoServicioId===periodo)?.incluyeHistorico||f.permiteHistorico).filter(f => !origen || origen.some(c => mismoPermiso(c, { permiso: f.permiso, periodoServicioId: periodo, incluyeHistorico: false })))
    .filter(f => accion !== 'AGREGAR' || ![...(datos?.adicionales??[]),...(datos?.base??[])].some(c => mismoPermiso(claveQa(c), { permiso: f.permiso, periodoServicioId: periodo, incluyeHistorico: false }))).map(f => f.permiso);
  function preparar() {
    const nuevos = seleccion.map(permiso => ({ accion, clave: { permiso, periodoServicioId: periodo, incluyeHistorico: (accion==='REVOCAR'||accion==='RETIRAR_EXCLUSION') ? origen?.find(c=>c.permiso===permiso&&c.periodoServicioId===periodo)?.incluyeHistorico??false : periodo !== null && historico } }));
    setCambios(prev => [...prev.filter(c => !nuevos.some(n => mismoPermiso(n.clave, c.clave))), ...nuevos]); setSeleccion([]); setSelector(null); solicitud.current = null;
  }
  function prepararRol(accion: CambioRol['accion'], rolId: string, periodoServicioId: string | null, incluyeHistorico: boolean) {
    setCambiosRoles(prev => [...prev.filter(x => x.rolId !== rolId || x.periodoServicioId !== periodoServicioId), { accion, rolId, periodoServicioId, incluyeHistorico }]); solicitud.current = null;
  }
  async function guardar() {
    if (!datos || ocupado) return; setOcupado(true); setError('');
    solicitud.current ??= { solicitudId: crypto.randomUUID(), revision: datos.revision, motivo, permisos: cambios, roles: cambiosRoles };
    try { await rbacQa(token, `/cuentas/${id}/lotes`, 'POST', solicitud.current); setCambios([]); setCambiosRoles([]); setRevisar(false); setMotivo(''); solicitud.current=null; setVersion(v => v+1); refrescar(); setMensaje('Cambios confirmados. El acceso efectivo ya está actualizado.'); actualizado?.(); }
    catch(e) { setError((e as Error).message); } finally { setOcupado(false); }
  }
  const nombrePermiso = (c: Clave) => `${describirPermiso(c.permiso).nombre} · ${etiquetaAmbito(c.periodoServicioId)}`;
  const impacto = datos ? proyectarAcceso(datos,roles,cambios,cambiosRoles) : {agregados:[],retirados:[],sinCambios:[]};
  const acceso = datos ? separarAcceso(datos) : null;
  const resumen = (ps: Clave[]) => <ResumenAcceso permisos={ps} etiquetaAmbito={etiquetaAmbito}/>;
  const verTodos = (titulo: string, ps: Clave[]) => <button type="button" className="boton boton-texto" onClick={()=>setTodos({titulo,permisos:ps})}>Ver todos los permisos</button>;
  const modulos = (ps: Clave[]) => new Set(ps.map(p=>areaPermiso(p.permiso))).size;
  function abrirPermisos(a:Cambio['accion'],previos=false){setAnteriores(previos);setAccion(a);setSeleccion([]);setSelector('permisos');setHistorico(false);}
  return <section className="bloque-admin rbac-qa" aria-label="Acceso de la cuenta">
    {error && !revisar && <Notificacion tipo="error">{error}</Notificacion>}{mensaje && <Notificacion>{mensaje}</Notificacion>}
    {!datos||!acceso ? <Carga texto="Consultando acceso efectivo…"/> : <>
      {!editable && <p className="ct-nota">{datos.cuenta.administracionProtegida ? 'Cuenta administrativa protegida. Su acceso está reservado.' : datos.cuenta.id === usuarioActual ? 'No puede modificar su propio acceso.' : 'Cuenta inactiva: cambios bloqueados.'}</p>}
      <dl className="ct-cifras-acceso" aria-label="Resumen del acceso">
        <div><dt>Perfil</dt><dd>{datos.roles.length ? datos.roles.map(r=>nombrePerfil(r)).join(', ') : 'Sin perfil'}</dd></div>
        <div><dt>Acceso efectivo</dt><dd>{acceso.efectivos.length ? `${acceso.efectivos.length} permisos · ${modulos(acceso.efectivos)} módulos` : datos.roles.length ? 'Operación móvil (jornadas asignadas)' : 'Sin acceso'}</dd></div>
        {!!acceso.adicionales.length&&<div><dt>Adicionales</dt><dd>{acceso.adicionales.length}</dd></div>}
        {!!acceso.restricciones.length&&<div className="ct-cifra-aviso"><dt>Restringidos</dt><dd>{acceso.restricciones.length}</dd></div>}
      </dl>
      <section className="ct-bloque-acceso"><div className="ct-seccion-titulo"><div><h3>Acceso efectivo</h3><p>{acceso.efectivos.length?'Lo que esta cuenta puede hacer hoy, agrupado por módulo.':'Acceso operativo móvil: jornadas asignadas, vehículo y ruta de cada jornada, inicio y fin, envío de GPS e incidencias. Sin funciones administrativas web.'}</p></div>
        <div className="acciones-formulario">{!!acceso.efectivos.length&&verTodos('Acceso efectivo',acceso.efectivos)}{editable&&!!datos.efectivos.length&&<Boton variante="terciario" onClick={()=>abrirPermisos('EXCLUIR')}>Restringir acceso individual</Boton>}</div></div>
        {resumen(acceso.efectivos)}
      </section>
      <section className="ct-bloque-acceso"><div className="ct-seccion-titulo"><div><h3>Perfil de acceso</h3><p>{datos.roles.length?`${acceso.base.length} permisos heredados del perfil`:'Sin perfil asignado.'}</p></div>{editable&&<Boton onClick={()=>setSelector('roles')}>Gestionar perfiles</Boton>}</div>
        {datos.roles.map(r=>{const perfil=roles.find(x=>x.id===r.rol_id);return <div className="ct-perfil-asignado" key={r.id}><div><strong>{nombrePerfil(r)}</strong>{perfil&&<p>{descripcionPerfil(perfil)}</p>}<small>{etiquetaAmbito(r.periodo_id)} · Asignado el {fechaHoraBolivia(r.otorgado_en)}{r.incluye_historico&&' · Incluye antecedentes'}</small></div>{!!acceso.base.length&&verTodos(`Permisos del perfil ${nombrePerfil(r)}`,acceso.base)}</div>;})}
      </section>
      <section className="ct-bloque-acceso"><div className="ct-seccion-titulo"><div><h3>Acceso adicional</h3><p>{acceso.adicionales.length?`${acceso.adicionales.length} permisos que amplían el perfil`:'Sin permisos adicionales al perfil'}</p></div>{editable&&<div className="acciones-formulario"><Boton onClick={()=>abrirPermisos('AGREGAR')}>Seleccionar permisos adicionales</Boton>{!!acceso.adicionales.length&&<Boton variante="terciario" onClick={()=>abrirPermisos('REVOCAR')}>Retirar adicionales</Boton>}</div>}</div>
        {!!acceso.adicionales.length&&resumen(acceso.adicionales)}
      </section>
      {!!acceso.restricciones.length&&<section className="ct-bloque-acceso ct-bloque-restriccion"><div className="ct-seccion-titulo"><div><h3>Restricciones individuales</h3><p>Permanecen restringidos aunque un perfil los incluya.</p></div>{editable&&<Boton onClick={()=>abrirPermisos('RETIRAR_EXCLUSION')}>Restablecer acceso</Boton>}</div>{resumen(acceso.restricciones)}</section>}
      {todos&&<PanelPermisos titulo={todos.titulo} subtitulo={`${datos.cuenta.nombreUsuario} · ${todos.permisos.length} permisos`} permisos={todos.permisos} etiquetaAmbito={etiquetaAmbito} alCerrar={()=>setTodos(null)}/>}
      {!!acceso.previos.length&&<details className="ct-acordeon"><summary>Concesiones anteriores al perfil</summary><p>Existen {acceso.previos.length} concesiones individuales también cubiertas por un perfil. Se conservan sus antecedentes; retirarlas no elimina el acceso heredado.</p>{editable&&<Boton onClick={()=>abrirPermisos('REVOCAR',true)}>Gestionar concesiones anteriores</Boton>}</details>}
      {selector&&editable&&<DialogoConfirmacion titulo={selector==='roles'?'Gestionar perfiles de acceso':accion==='AGREGAR'?'Seleccionar permisos adicionales':accion==='REVOCAR'?'Retirar concesiones individuales':accion==='EXCLUIR'?'Restringir acceso individual':'Restablecer permisos restringidos'} alCancelar={()=>setSelector(null)} ocupado={false}>
        <label>Ámbito de acceso<select aria-label="Ámbito" value={ambito} onChange={e=>{setAmbito(e.target.value);setSeleccion([]);setHistorico(false);setRolId('');}}><option value="">Municipal</option>{ambitos.map(f=><option key={f.periodoServicioId} value={f.periodoServicioId!}>{etiquetaAmbito(f.periodoServicioId)}</option>)}</select></label>
        {periodo&&(accion==='AGREGAR'||selector==='roles')&&<label className="casilla"><input type="checkbox" checked={historico} onChange={e=>setHistorico(e.target.checked)}/>Incluir antecedentes del mismo período</label>}
        {selector==='permisos'?<><SeleccionPermisos codigos={disponibles.filter(p=>!historico||facultades.find(f=>f.permiso===p)?.permiteHistorico)} seleccionados={seleccion} cambiar={setSeleccion}/><div className="acciones-formulario"><Boton variante="primario" disabled={!seleccion.length} onClick={preparar}>Preparar selección</Boton><Boton variante="terciario" onClick={()=>setSelector(null)}>Cancelar</Boton></div></>:<>
          <h4>Perfiles asignados</h4>{datos.roles.map(r=><div key={r.id} className="ct-perfil-asignado"><span>{nombrePerfil(r)} · {etiquetaAmbito(r.periodo_id)}</span>{!roles.find(x=>x.id===r.rol_id)?.protegido&&<Boton variante="terciario" onClick={()=>{prepararRol('RETIRAR',r.rol_id,r.periodo_id,r.incluye_historico);setSelector(null);}}>Retirar perfil</Boton>}</div>)}
          <label>Perfil disponible<select aria-label="Asignar perfil" value={rolId} onChange={e=>setRolId(e.target.value)}><option value="">Seleccione un perfil</option>{roles.filter(r=>!r.protegido&&(r.alcance==='MUNICIPAL'?!periodo:!!periodo)&&r.permisos.every(p=>facultades.some(f=>f.permiso===p&&(!historico||f.permiteHistorico)))&&!datos.roles.some(a=>a.rol_id===r.id&&a.periodo_id===periodo)).map(r=><option key={r.id} value={r.id}>{nombrePerfil(r)}</option>)}</select></label>
          <Boton variante="primario" disabled={!rolId} onClick={()=>{prepararRol('ASIGNAR',rolId,periodo,historico);setRolId('');setSelector(null);}}>Preparar asignación</Boton>
        </>}
      </DialogoConfirmacion>}
      {!!(cambios.length+cambiosRoles.length) && <section className="resumen-lote" aria-label="Cambios pendientes"><h4>Cambios pendientes</h4>
        <ul>{cambios.map((c,i) => <li key={`p${i}`}><span>{acciones[c.accion]}: {nombrePermiso(c.clave)}</span><button type="button" className="boton boton-texto" onClick={() => {setCambios(cambios.filter((_,n)=>i!==n));solicitud.current=null;}}>Quitar cambio</button></li>)}
          {cambiosRoles.map((c,i) => <li key={`r${i}`}><span>{c.accion==='ASIGNAR'?'Asignar':'Retirar'}: {nombrePerfil(roles.find(r=>r.id===c.rolId)??{nombre:'Perfil'})} · {etiquetaAmbito(c.periodoServicioId)}</span><button type="button" className="boton boton-texto" onClick={() => {setCambiosRoles(cambiosRoles.filter((_,n)=>i!==n));solicitud.current=null;}}>Quitar cambio</button></li>)}</ul>
        <Boton variante="primario" onClick={() => setRevisar(true)}>Revisar cambios</Boton></section>}
      <details className="ct-acordeon"><summary>Historial de acceso</summary>{!datos.historial.length&&<p>Sin cambios de acceso registrados.</p>}<ol className="linea-tiempo">{datos.historial.map(h=><li key={h.solicitud_id}><strong>{h.tipo==='LOTE_ACCESO'?'Cambio de acceso':'Cambio de perfil compartido'}</strong><p>{fechaHoraBolivia(h.registrada_en)} · {h.actor}</p><p>{h.motivo}</p><details><summary>Ver cambios</summary><ul>{h.detalle.filter(d=>d.usuarioId===id).map((d,i)=><li key={i}>{d.permiso==='SIN_PERMISOS_ADICIONALES'?'Asignación operativa':describirPermiso(d.permiso).nombre}</li>)}</ul></details></li>)}</ol></details>
      {revisar && <DialogoConfirmacion titulo="Revisar y confirmar acceso" alCancelar={() => {if(!solicitud.current)setRevisar(false);else {setRevisar(false);solicitud.current=null;setVersion(v=>v+1);setCambios([]);setCambiosRoles([]);}}} ocupado={ocupado}>
        {error && <p role="alert" className="aviso aviso-error">{error} Si hay conflicto, cancele y vuelva a preparar los cambios con el estado actualizado.</p>}
        <p>Cuenta: <strong>{datos.cuenta.nombreUsuario}</strong>. Las exclusiones prevalecen sobre roles y adicionales.</p>
        <ul>{cambios.map((c,i)=><li key={i}>{acciones[c.accion]}: {nombrePermiso(c.clave)}</li>)}{cambiosRoles.map((c,i)=><li key={`r${i}`}>{c.accion==='ASIGNAR'?'Asignar':'Retirar'} rol {nombrePerfil(roles.find(r=>r.id===c.rolId)??{nombre:'Perfil'})} · {etiquetaAmbito(c.periodoServicioId)}</li>)}</ul>
        {([['Añadidos al acceso efectivo',impacto.agregados],['Retirados del acceso efectivo',impacto.retirados],['Sin cambios en el acceso efectivo',impacto.sinCambios]] as const).map(([titulo,ps])=><details key={titulo} open={titulo!=='Sin cambios en el acceso efectivo'}><summary>{titulo} ({ps.length})</summary><ul>{ps.map((p,i)=><li key={i}>{nombrePermiso(p)}</li>)}</ul></details>)}
        <form onSubmit={e=>{e.preventDefault();void guardar();}}><fieldset disabled={ocupado}><label>Justificación del cambio<textarea required maxLength={4000} value={motivo} disabled={!!solicitud.current} onChange={e=>setMotivo(e.target.value)} /></label><div className="acciones-formulario"><button className="boton boton-primario">Confirmar cambios</button><button type="button" className="boton boton-texto" onClick={()=>{setRevisar(false);solicitud.current=null;}}>Volver</button></div></fieldset></form>
      </DialogoConfirmacion>}
    </>}
  </section>;
}
