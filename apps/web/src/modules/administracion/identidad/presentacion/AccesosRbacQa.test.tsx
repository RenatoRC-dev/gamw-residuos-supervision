import { fireEvent,render,screen,within,waitFor } from '@testing-library/react';
import { beforeEach,expect,it,vi } from 'vitest';
import { AccesosRbacQa } from './AccesosRbacQa';
import { rbacQa,type AccesoQa } from '../api/rbacQa';
import type { Opciones } from '../api/administracion';
vi.mock('../api/rbacQa',async original=>({...await original<typeof import('../api/rbacQa')>(),rbacQa:vi.fn()}));
const datos:AccesoQa={cuenta:{id:'destino',personaNaturalId:'persona',nombreUsuario:'sintetico',nombres:'SYNTHETIC QA DATA',apellidoPaterno:null,apellidoMaterno:null,activo:true,administracionProtegida:false,creadoEn:'2026-01-01T00:00:00Z',actualizadoEn:'2026-01-01T00:00:00Z'},revision:0,roles:[],base:[],adicionales:[],exclusiones:[],efectivos:[],periodosElegibles:[],historial:[]};
const opciones:Opciones={puedeGestionar:false,puedeAdministrarPermisos:true,provisionHabilitada:false,referenciaProvision:'',pendientes:'D1',facultades:['JORNADAS_CONSULTAR','RECLAMO_CONSULTAR'].map(permiso=>({id:permiso,permiso,periodoServicioId:null,empresa:null,fechaInicio:null,fechaFin:null,permiteHistorico:false}))};
beforeEach(()=>{
  HTMLDialogElement.prototype.showModal=function(){this.open=true;};HTMLDialogElement.prototype.close=function(){this.open=false;};
});
it('selección múltiple revisada y reintento 503 conserva solicitud sin falso éxito',async()=>{
 const peticiones:unknown[]=[];let intentos=0;const actualizado=vi.fn();
 vi.mocked(rbacQa).mockImplementation(async(_token,ruta,metodo,cuerpo)=>{if(metodo==='POST'){peticiones.push(structuredClone(cuerpo));if(intentos++===0)throw new Error('Servicio no disponible');return {} as never;}return (ruta==='/roles'?[]:datos) as never;});
 render(<AccesosRbacQa token="jwt-sintetico" id="destino" usuarioActual="admin" opciones={opciones} actualizado={actualizado}/>);
 fireEvent.click(await screen.findByRole('button',{name:'Seleccionar permisos adicionales'}));
 for(const nombre of ['Consultar jornadas e historial','Consultar reclamos institucionales']){fireEvent.change(screen.getByLabelText('Buscar permisos'),{target:{value:nombre}});fireEvent.click(screen.getByRole('checkbox',{name:new RegExp('^'+nombre)}));}
 fireEvent.click(screen.getByRole('button',{name:'Preparar selección'}));fireEvent.click(screen.getByRole('button',{name:'Revisar cambios'}));
 const dlg=within(screen.getByRole('dialog'));expect(dlg.getByText('Añadidos al acceso efectivo (2)')).toBeVisible();
 fireEvent.change(dlg.getByLabelText('Justificación del cambio'),{target:{value:'SYNTHETIC QA DATA prueba de reintento'}});fireEvent.click(dlg.getByRole('button',{name:'Confirmar cambios'}));
 await dlg.findByRole('alert');expect(actualizado).not.toHaveBeenCalled();expect(screen.queryByText(/Cambios confirmados/)).not.toBeInTheDocument();expect(dlg.getByLabelText('Justificación del cambio')).toBeDisabled();
 fireEvent.click(dlg.getByRole('button',{name:'Confirmar cambios'}));await screen.findByText(/Cambios confirmados/);
 expect(actualizado).toHaveBeenCalledTimes(1);expect(peticiones).toHaveLength(2);expect(peticiones[0]).toEqual(peticiones[1]);expect((peticiones[0] as {permisos:unknown[]}).permisos).toHaveLength(2);
});
it('el detalle de cuenta protegida no ofrece el editor de acceso',async()=>{
 vi.mocked(rbacQa).mockImplementation(async(_t,ruta)=>(ruta==='/roles'?[]:{...datos,cuenta:{...datos.cuenta,administracionProtegida:true}}) as never);
 render(<AccesosRbacQa token="jwt-sintetico" id="destino" usuarioActual="admin" opciones={opciones}/>);
 await waitFor(()=>expect(screen.getByText(/Cuenta administrativa protegida/)).toBeVisible());expect(screen.queryByRole('button',{name:'Revisar cambios'})).not.toBeInTheDocument();expect(screen.queryByLabelText('Operación')).not.toBeInTheDocument();
});
it('la cuenta propia permanece en consulta y no ofrece asignación ni lotes',async()=>{
 vi.mocked(rbacQa).mockImplementation(async(_t,ruta)=>(ruta==='/roles'?[]:datos) as never);
 render(<AccesosRbacQa token="jwt-sintetico" id="destino" usuarioActual="destino" opciones={opciones}/>);
 await screen.findByText('No puede modificar su propio acceso.');expect(screen.queryByRole('button',{name:'Gestionar perfiles'})).not.toBeInTheDocument();expect(screen.queryByRole('button',{name:'Seleccionar permisos adicionales'})).not.toBeInTheDocument();
});
