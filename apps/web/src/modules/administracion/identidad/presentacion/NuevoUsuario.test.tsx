import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { NuevoUsuario } from './NuevoUsuario';
import { apiCuentas } from '../api/cuentas';
import { apiPersonal, type DirectorioPersonal } from '../../registro-operativo/api/personal';
import type { Opciones } from '../api/administracion';
import type { RolQa } from '../api/rbacQa';

vi.mock('../api/cuentas', async original => ({...await original<typeof import('../api/cuentas')>(),apiCuentas:{crearMunicipal:vi.fn()}}));
vi.mock('../../registro-operativo/api/personal',()=>({apiPersonal:{incorporar:vi.fn()}}));
it('cuatro pasos: cuenta municipal sin empresa, perfil protegido no asignable y confirmación única', async () => {
  HTMLDialogElement.prototype.showModal=function(){this.setAttribute('open','');};
  HTMLDialogElement.prototype.close=function(){this.removeAttribute('open');};
  const datos:DirectorioPersonal={registros:[],total:0,siguiente:null,empresas:[],funciones:[],capacidades:{crearCuentas:true,vincular:true,gestionarPersonas:true,consultarCuentas:true,consultarPeriodos:true,provisionManual:false}};
  const opciones={puedeAdministrarPermisos:true,facultades:[]} as unknown as Opciones;
  const roles:RolQa[]=[{id:'protegido',nombre:'A1 · Administrador municipal · QA',alcance:'MUNICIPAL',protegido:true,permisos:[],version_actual:1,cuentas_afectadas:0},
    {id:'autoridad',nombre:'A2 · Autoridad municipal · QA',alcance:'MUNICIPAL',protegido:false,permisos:[],version_actual:1,cuentas_afectadas:0}];
  vi.mocked(apiCuentas.crearMunicipal).mockResolvedValue({id:'cuenta',personaId:'persona',nombreUsuario:'autoridad@example.invalid',correo:'autoridad@example.invalid',estado:'PRIMER_ACCESO',contrasenaTemporal:null,reintento:true});
  render(<NuevoUsuario datos={datos} opciones={opciones} roles={roles} personaInicial={{id:'persona',nombre:'Persona sintética'}} alCerrar={vi.fn()} abrirCuenta={vi.fn()} hecho={vi.fn()}/>);
  expect(screen.getByRole('list',{name:'Pasos'}).querySelectorAll('li')).toHaveLength(4);
  fireEvent.change(screen.getByLabelText(/Correo electrónico de acceso/),{target:{value:'autoridad@example.invalid'}});
  fireEvent.click(screen.getByRole('button',{name:'Continuar'}));
  expect(screen.getByRole('radio',{name:/Autoridad municipal/})).toBeInTheDocument();
  expect(screen.queryByRole('radio',{name:/Administrador municipal/})).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('radio',{name:/Autoridad municipal/}));
  fireEvent.click(screen.getByRole('button',{name:'Continuar'}));
  fireEvent.change(screen.getByLabelText(/Motivo del alta/),{target:{value:'Alta sintética autorizada'}});
  fireEvent.click(screen.getByRole('button',{name:'Crear usuario'}));
  await waitFor(()=>expect(apiCuentas.crearMunicipal).toHaveBeenCalledWith(expect.objectContaining({personaId:'persona',rolId:'autoridad',periodoServicioId:null})));
  expect(apiPersonal.incorporar).not.toHaveBeenCalled();
});
