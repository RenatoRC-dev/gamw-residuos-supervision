import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';
import { EspacioAdministracion } from './EspacioAdministracion';
import { administracionApi, type Opciones } from '../api/administracion';
import { rbacQa, type AccesoQa, type RolQa } from '../api/rbacQa';
import { separarAcceso } from './modeloAcceso';
import type { DirectorioPersonal } from '../../registro-operativo/api/personal';
import { apiCuentas } from '../api/cuentas';
vi.mock('../api/administracion',async original=>({...await original<typeof import('../api/administracion')>(),administracionApi:{opciones:vi.fn(),listar:vi.fn(),guardar:vi.fn()}}));
vi.mock('../api/rbacQa',async original=>({...await original<typeof import('../api/rbacQa')>(),rbacQa:vi.fn()}));
const listar=vi.fn();
vi.mock('../../registro-operativo/api/personal',async o=>({...await o<typeof import('../../registro-operativo/api/personal')>(),apiDirectorio:{listar:(...a:unknown[])=>listar(...a),ficha:vi.fn()}}));
const opciones:Opciones={puedeGestionar:true,puedeAdministrarPermisos:true,provisionHabilitada:false,referenciaProvision:'',pendientes:'',facultades:[]};
const rol:RolQa={id:'rol',nombre:'Perfil de consulta',alcance:'MUNICIPAL',protegido:false,version_actual:1,permisos:['JORNADAS_CONSULTAR'],cuentas_afectadas:2};
const directorio=(provision=false):DirectorioPersonal=>({total:3,siguiente:null,funciones:[],empresas:[{id:'e1',razonSocial:'Empresa Norte',activo:true}],perfiles:[{id:'rol',nombre:rol.nombre,alcance:'MUNICIPAL'}],
 capacidades:{gestionarPersonas:true,vincular:true,consultarCuentas:true,consultarPeriodos:true,provisionManual:provision,consultarPersonas:true,administrarPerfiles:true,filtrarAlcance:true},
 registros:[
  {id:'p1',nombre:'Inspectora Municipal',documento:'111',activo:true,estadoAcceso:'ACTIVA',vinculos:[],cuentas:[{id:'c1',nombreUsuario:'imunicipal',activo:true,perfiles:[{rolId:'rol',nombre:rol.nombre,alcance:'MUNICIPAL',empresa:null}]}]},
  {id:'p2',nombre:'Conductor Norte',documento:'222',activo:true,estadoAcceso:'SIN_CUENTA',cuentas:[],vinculos:[{id:'v',empresaId:'e1',empresa:'Empresa Norte',fechaInicio:'2026-01-01',fechaFin:null,activo:true,funciones:'Conductor'}]},
  {id:'p3',nombre:'Usuario Sin Perfil',documento:'333',activo:true,estadoAcceso:'ACTIVA',vinculos:[],cuentas:[{id:'c3',nombreUsuario:'sinperfil',activo:true,perfiles:[]}]},
 ]});
beforeEach(()=>{listar.mockReset();vi.mocked(administracionApi.opciones).mockReset();vi.mocked(rbacQa).mockReset();
 HTMLDialogElement.prototype.showModal??=function(this:HTMLDialogElement){this.setAttribute('open','');};HTMLDialogElement.prototype.close??=function(this:HTMLDialogElement){this.removeAttribute('open');};});
const preparar=(provision=false)=>{vi.mocked(administracionApi.opciones).mockResolvedValue({...opciones,provisionHabilitada:provision});vi.mocked(rbacQa).mockResolvedValue([rol] as never);listar.mockResolvedValue(directorio(provision));};

it('Usuarios: persona, usuario, perfil, ámbito y cuenta; municipal sin empresa se muestra como Municipal',async()=>{
 preparar();render(<EspacioAdministracion token="sintetico" detalle={id=><p>Detalle {id}</p>}/>);
 expect(screen.getByRole('tab',{name:'Usuarios'})).toHaveAttribute('aria-selected','true');
 const tabla=await screen.findByRole('table',{name:'Usuarios del sistema'});
 const fila=(t:string)=>within(tabla).getByText(t).closest('tr')!;
 expect(within(fila('Inspectora Municipal')).getByText('Municipal')).toBeVisible();
 expect(within(fila('Inspectora Municipal')).getByText('Perfil de consulta')).toBeVisible();
 expect(within(fila('Conductor Norte')).getByText('Sin cuenta')).toBeVisible();
 expect(within(fila('Conductor Norte')).getByText('Empresa Norte')).toBeVisible();
 expect(within(fila('Usuario Sin Perfil')).getByText('Municipal')).toBeVisible();
 expect(within(fila('Usuario Sin Perfil')).queryByText('Sin vínculo')).toBeNull();
 expect(document.body.textContent).not.toMatch(/\bc1\b|\bp2\b|JORNADAS_CONSULTAR/);
 fireEvent.click(within(fila('Inspectora Municipal')).getByRole('button',{name:/Inspectora Municipal/}));
 expect(await screen.findByText('Detalle c1')).toBeVisible();
});
it('los filtros se envían al servidor y la búsqueda reinicia la página',async()=>{
 preparar();render(<EspacioAdministracion token="sintetico" detalle={()=>null}/>);await screen.findByRole('table',{name:'Usuarios del sistema'});
 fireEvent.change(screen.getByLabelText('Ámbito'),{target:{value:'MUNICIPAL'}});
 await waitFor(()=>expect(listar).toHaveBeenLastCalledWith(expect.objectContaining({alcance:'MUNICIPAL',desde:0}),expect.anything()));
 fireEvent.change(screen.getByLabelText('Perfil'),{target:{value:'rol'}});fireEvent.change(screen.getByLabelText('Cuenta'),{target:{value:'SIN_CUENTA'}});
 await waitFor(()=>expect(listar).toHaveBeenLastCalledWith(expect.objectContaining({perfil:'rol',acceso:'SIN_CUENTA'}),expect.anything()));
 fireEvent.change(screen.getByLabelText('Buscar usuarios'),{target:{value:'222'}});
 await waitFor(()=>expect(listar).toHaveBeenLastCalledWith(expect.objectContaining({buscar:'222'}),expect.anything()));
});
it('Nuevo usuario sin facultad de crear cuentas: solo registra la persona y nunca muestra una cuenta ficticia',async()=>{
 preparar(false);render(<EspacioAdministracion token="sintetico" detalle={()=>null}/>);await screen.findByRole('table',{name:'Usuarios del sistema'});
 fireEvent.click(screen.getByRole('button',{name:'Nuevo usuario'}));
 const panel=screen.getByRole('dialog',{name:'Nuevo usuario'});
 listar.mockResolvedValueOnce({...directorio(),registros:[],total:0});
 fireEvent.change(within(panel).getByLabelText(/Documento de identidad/),{target:{value:'999'}});fireEvent.click(within(panel).getByRole('button',{name:'Buscar'}));
 expect(await within(panel).findByText('No hay una persona con ese documento')).toBeVisible();
 fireEvent.change(within(panel).getByLabelText(/Nombres/),{target:{value:'Nueva'}});fireEvent.click(within(panel).getByRole('button',{name:'Usar estos datos'}));
 fireEvent.click(within(panel).getByRole('button',{name:'Continuar'}));
 expect(within(panel).getByText(/no está autorizada a crear cuentas de acceso/)).toBeVisible();
 expect(within(panel).queryByLabelText(/Contraseña/)).toBeNull();
 expect(within(panel).queryByText('Perfil de acceso')).toBeNull();
 fireEvent.click(within(panel).getByRole('button',{name:'Continuar'}));fireEvent.click(within(panel).getByRole('button',{name:'Continuar'}));
 expect(within(panel).getByText('Persona registrada; sin cuenta de acceso')).toBeVisible();
 expect(within(panel).getByRole('button',{name:'Registrar persona'})).toBeVisible();
});
it('Nuevo usuario municipal: correo como usuario, perfil de acceso y credencial revelada tras crear',async()=>{
 vi.mocked(administracionApi.opciones).mockResolvedValue({...opciones,facultades:[{id:'f',permiso:'JORNADAS_CONSULTAR',periodoServicioId:null,empresa:null,fechaInicio:null,fechaFin:null,permiteHistorico:false}]});
 vi.mocked(rbacQa).mockResolvedValue([rol] as never);
 const d=directorio();d.capacidades.crearCuentas=true;listar.mockResolvedValue(d);
 const crear=vi.spyOn(apiCuentas,'crearMunicipal').mockResolvedValue({id:'c9',personaId:'p4',nombreUsuario:'nueva@warnes.gob.bo',correo:'nueva@warnes.gob.bo',estado:'PRIMER_ACCESO_PENDIENTE',contrasenaTemporal:'Zx8#pQ2mLk4$wE7r',reintento:false});
 render(<EspacioAdministracion token="sintetico" detalle={()=>null}/>);await screen.findByRole('table',{name:'Usuarios del sistema'});
 fireEvent.click(screen.getByRole('button',{name:'Nuevo usuario'}));const panel=screen.getByRole('dialog',{name:'Nuevo usuario'});
 listar.mockResolvedValueOnce({...d,registros:[{id:'p4',nombre:'Persona Existente',documento:'444',activo:true,estadoAcceso:'SIN_CUENTA',cuentas:[],vinculos:[]}],total:1});
 fireEvent.change(within(panel).getByLabelText(/Documento de identidad/),{target:{value:'444'}});fireEvent.click(within(panel).getByRole('button',{name:'Buscar'}));
 expect(await within(panel).findByText('Persona existente seleccionada.')).toBeVisible();
 fireEvent.click(within(panel).getByRole('button',{name:'Continuar'}));
 expect(within(panel).queryByLabelText(/Contraseña/)).toBeNull();
 fireEvent.change(within(panel).getByLabelText(/Correo electrónico de acceso/),{target:{value:'no-es-correo'}});
 fireEvent.click(within(panel).getByRole('button',{name:'Continuar'}));expect(within(panel).getByText(/Indique un correo electrónico válido/)).toBeVisible();
 fireEvent.change(within(panel).getByLabelText(/Correo electrónico/),{target:{value:'Nueva@Warnes.gob.bo'}});fireEvent.click(within(panel).getByRole('button',{name:'Continuar'}));
 fireEvent.click(within(panel).getByRole('radio',{name:/Perfil de consulta/}));fireEvent.click(within(panel).getByRole('button',{name:'Continuar'}));
 fireEvent.change(within(panel).getByLabelText(/Motivo del alta/),{target:{value:'Alta institucional'}});
 fireEvent.click(within(panel).getByRole('button',{name:'Crear usuario'}));
 await waitFor(()=>expect(crear).toHaveBeenCalledWith(expect.objectContaining({personaId:'p4',correo:'Nueva@Warnes.gob.bo',rolId:'rol',periodoServicioId:null})));
 expect(await screen.findByLabelText('Contraseña temporal')).toHaveTextContent('Zx8#pQ2mLk4$wE7r');
});
it('Nuevo usuario detecta a la persona que ya tiene cuenta y no crea otra',async()=>{
 preparar(true);render(<EspacioAdministracion token="sintetico" detalle={id=><p>Detalle {id}</p>}/>);await screen.findByRole('table',{name:'Usuarios del sistema'});
 fireEvent.click(screen.getByRole('button',{name:'Nuevo usuario'}));const panel=screen.getByRole('dialog',{name:'Nuevo usuario'});
 fireEvent.change(within(panel).getByLabelText(/Documento de identidad/),{target:{value:'111'}});fireEvent.click(within(panel).getByRole('button',{name:'Buscar'}));
 expect(await within(panel).findByText(/ya tiene la cuenta/)).toBeVisible();expect(within(panel).getByRole('button',{name:'Continuar'})).toBeDisabled();
});
it('un error de red ofrece reintento y no presenta un directorio parcial como completo',async()=>{
 vi.mocked(administracionApi.opciones).mockRejectedValueOnce(new Error('No se pudo cargar la información.'));
 render(<EspacioAdministracion token="sintetico" detalle={()=>null}/>);expect(await screen.findByRole('alert')).toHaveTextContent('No se pudo cargar');expect(screen.getByRole('button',{name:'Volver a intentar'})).toBeEnabled();expect(screen.queryByRole('table')).not.toBeInTheDocument();
});
it('deduplica base/adicional por permiso y período sin borrar grants y conserva los ámbitos y exclusiones efectivos del servidor',()=>{
 const grant={permiso:'JORNADAS_CONSULTAR',incluye_historico:false,otorgado_en:'2026-01-01T00:00:00Z'};
 const cuenta={id:'1',personaNaturalId:'p1',nombreUsuario:'cuenta-1',nombres:'Persona',apellidoPaterno:null,apellidoMaterno:null,activo:true,administracionProtegida:false,creadoEn:'',actualizadoEn:''};
 const d:AccesoQa={cuenta,revision:0,roles:[],base:[grant,grant],adicionales:[grant,{...grant,periodo_id:'otro'}],exclusiones:[grant],efectivos:[{permiso:grant.permiso,periodoServicioId:'otro',incluyeHistorico:false}],periodosElegibles:[],historial:[]};
 const r=separarAcceso(d);expect(r.base).toHaveLength(1);expect(r.adicionales).toHaveLength(1);expect(r.adicionales[0].periodoServicioId).toBe('otro');expect(r.previos).toHaveLength(1);expect(r.restricciones).toHaveLength(1);expect(r.efectivos).toEqual(d.efectivos);expect(d.adicionales).toHaveLength(2);
});
