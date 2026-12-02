import { claveQa, mismoPermiso, type AccesoQa, type Cambio, type CambioRol, type Clave, type RolQa } from '../api/rbacQa';

/** Previsión visual sobre datos del servidor. La API valida y calcula el resultado autoritativo. */
export function proyectarAcceso(datos: AccesoQa, roles: RolQa[], cambios: Cambio[], cambiosRoles: CambioRol[]) {
  let adicionales=datos.adicionales.map(claveQa), exclusiones=datos.exclusiones.map(claveQa);
  const asignaciones=datos.roles.map(r=>({rolId:r.rol_id,periodoServicioId:r.periodo_id,incluyeHistorico:r.incluye_historico}));
  for(const c of cambiosRoles){const i=asignaciones.findIndex(r=>r.rolId===c.rolId&&r.periodoServicioId===c.periodoServicioId);if(i>=0)asignaciones.splice(i,1);if(c.accion==='ASIGNAR')asignaciones.push(c);}
  for(const c of cambios){if(c.accion==='AGREGAR')adicionales.push(c.clave);if(c.accion==='REVOCAR')adicionales=adicionales.filter(p=>!mismoPermiso(p,c.clave));if(c.accion==='EXCLUIR')exclusiones.push(c.clave);if(c.accion==='RETIRAR_EXCLUSION')exclusiones=exclusiones.filter(p=>!mismoPermiso(p,c.clave));}
  const base=asignaciones.flatMap(a=>(roles.find(r=>r.id===a.rolId)?.permisos??[]).map(permiso=>({permiso,periodoServicioId:a.periodoServicioId,incluyeHistorico:a.incluyeHistorico})));
  const efectivos: Clave[]=[];
  for(const p of [...base,...adicionales])if(!exclusiones.some(e=>mismoPermiso(e,p))&&!efectivos.some(e=>mismoPermiso(e,p)))efectivos.push(p);
  return {agregados:efectivos.filter(p=>!datos.efectivos.some(a=>mismoPermiso(a,p))),retirados:datos.efectivos.filter(p=>!efectivos.some(a=>mismoPermiso(a,p))),sinCambios:datos.efectivos.filter(p=>efectivos.some(a=>mismoPermiso(a,p)))};
}
