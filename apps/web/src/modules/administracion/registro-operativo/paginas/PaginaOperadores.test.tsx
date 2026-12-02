import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, expect, it, vi } from 'vitest';
import { PaginaOperadores } from './PaginaOperadores';
import { apiRegistroOperativo as api, type EmpresaOperadora, type PersonaNatural } from '../api/registroOperativo';
import { apiPersonal, type ContextoPersonal } from '../api/personal';
import { ErrorHttp } from '../../../../shared/api/http';
vi.mock('../api/personal',async original=>({...await original<typeof import('../api/personal')>(),apiPersonal:{contexto:vi.fn(),buscar:vi.fn(),alta:vi.fn(),incorporar:vi.fn()}}));
const capacidades = vi.hoisted(() => ({ municipales: ['EMPRESAS_GESTIONAR','PERSONAS_GESTIONAR','PERIODOS_GESTIONAR'] }));
vi.mock('../../../../app/capacidades', () => ({ useCapacidades: () => ({ efectivas: capacidades }) }));

vi.mock('../componentes/SeccionVehiculos', () => ({
  SeccionVehiculos: () => <section aria-label="Sección vehicular">Registro vehicular</section>,
}));

const empresa: EmpresaOperadora = { id: 'empresa', nit: null, razonSocial: 'Empresa sintética', nombreComercial: null, activo: true, creadoEn: '', actualizadoEn: '' };
const persona: PersonaNatural = { id: 'persona', ci: '00123456-1A', nombres: 'Persona sintética', apellidoPaterno: null, apellidoMaterno: null, telefono: null,
  activo: true, creadoEn: '', actualizadoEn: '' };

const contexto:ContextoPersonal={empresa,periodos:[{id:'periodo',empresaOperadoraId:'empresa',fechaInicio:'2026-01-01',fechaFin:'2026-12-31',activo:true,creadoEn:'',actualizadoEn:''}],funciones:[{id:'conductor',codigo:'CONDUCTOR',nombre:'Conductor',activo:true}],personal:[],capacidades:{gestionarPersonal:true,consultarCuentas:false,gestionarCuentas:false,provisionManual:false},historial:[]};
beforeEach(() => {
  HTMLDialogElement.prototype.showModal=function(){this.open=true;};HTMLDialogElement.prototype.close=function(){this.open=false;};
  vi.mocked(apiPersonal.contexto).mockImplementation(async()=>({...contexto,capacidades:{...contexto.capacidades,gestionarPersonal:capacidades.municipales.includes('PERSONAS_GESTIONAR')}}));
  vi.mocked(apiPersonal.buscar).mockResolvedValue({registros:[{id:persona.id,nombre:persona.nombres,activo:true,documentoParcial:'•••-1A',yaIncorporada:false}],siguiente:null});

  capacidades.municipales = ['EMPRESAS_GESTIONAR','PERSONAS_GESTIONAR','PERIODOS_GESTIONAR'];
  vi.spyOn(api, 'empresas').mockResolvedValue([empresa]);
  vi.spyOn(api, 'personas').mockResolvedValue([]);
  vi.spyOn(api, 'funciones').mockResolvedValue([{ id: 'conductor', codigo: 'CONDUCTOR', nombre: 'Conductor', activo: true }]);
  vi.spyOn(api, 'periodos').mockResolvedValue([]);
  vi.spyOn(api, 'personal').mockResolvedValue([]);
});
it('una cuenta de consulta ve recursos sin acciones de escritura', async () => {
  capacidades.municipales = ['EMPRESAS_CONSULTAR','PERSONAS_CONSULTAR','PERIODOS_CONSULTAR'];
  render(<MemoryRouter><PaginaOperadores /></MemoryRouter>);
  await screen.findByText('Empresa sintética');
  for (const name of ['Nueva empresa','Nueva persona','Editar empresa','Nuevo periodo','Asociar persona']) expect(screen.queryByRole('button',{name})).not.toBeInTheDocument();
});
async function abrir() {
  render(<MemoryRouter><PaginaOperadores /></MemoryRouter>);
  await waitFor(() => expect(screen.getByRole('button', { name: 'Nueva empresa' })).toBeEnabled());
}
async function seleccionarEmpresa(pestana: string) {
  fireEvent.click(screen.getByRole('button', { name: 'Seleccionar empresa' }));
  fireEvent.click(await screen.findByRole('tab', { name: new RegExp(`^${pestana}`) }));
}
it('formularios bajo pedido: no se muestran hasta solicitarlos', async () => {
  await abrir();
  expect(screen.queryByRole('form', { name: 'Datos de empresa' })).not.toBeInTheDocument();
  expect(screen.queryByRole('form', { name: 'Datos de persona' })).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Nueva empresa' }));
  expect(screen.getByRole('form', { name: 'Datos de empresa' })).toBeInTheDocument();
});
it('crea una identidad independiente sin crear cuenta ni vínculo automático', async () => {
  vi.mocked(apiPersonal.alta).mockResolvedValue({id:persona.id,nombres:persona.nombres});
  await abrir();await seleccionarEmpresa('Personal');
  fireEvent.click(await screen.findByRole('button',{name:'Nueva persona'}));
  fireEvent.change(screen.getByLabelText('Documento de identidad *'),{target:{value:persona.ci}});
  fireEvent.change(screen.getByLabelText('Nombres *'),{target:{value:persona.nombres}});
  fireEvent.change(screen.getByLabelText('Justificación del registro'),{target:{value:'Identidad sintética para prueba'}});
  fireEvent.click(screen.getByRole('button',{name:'Crear persona'}));
  await waitFor(()=>expect(apiPersonal.alta).toHaveBeenCalledWith('empresa',expect.objectContaining({persona:{ci:persona.ci,nombres:persona.nombres,apellidoPaterno:null,apellidoMaterno:null,telefono:null}})));
  expect(await screen.findByRole('form',{name:'Datos de incorporación'})).toBeVisible();expect(apiPersonal.incorporar).not.toHaveBeenCalled();
});
it('muestra conflictos sin perder los datos introducidos', async () => {
  vi.spyOn(api, 'crearEmpresa').mockRejectedValue(new Error('NIT duplicado.'));
  await abrir();
  fireEvent.click(screen.getByRole('button', { name: 'Nueva empresa' }));
  fireEvent.change(screen.getByLabelText('Razón social'), { target: { value: 'Prueba' } });
  fireEvent.click(screen.getByRole('button', { name: 'Crear empresa' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('NIT duplicado.');
  expect(screen.getByLabelText('Razón social')).toHaveValue('Prueba');
});
it('selecciona empresa y registra un periodo sin atributos especulativos', async () => {
  const crear = vi.spyOn(api, 'crearPeriodo').mockResolvedValue({ id: 'periodo', empresaOperadoraId: empresa.id, fechaInicio: '2026-01-01', fechaFin: '2026-12-31', activo: true, creadoEn: '', actualizadoEn: '' });
  await abrir();
  await seleccionarEmpresa('Periodos');
  fireEvent.click(screen.getByRole('button', { name: 'Nuevo periodo' }));
  fireEvent.change(await screen.findByLabelText('Inicio del periodo'), { target: { value: '2026-01-01' } });
  fireEvent.change(screen.getByLabelText('Fin del periodo'), { target: { value: '2026-12-31' } });
  fireEvent.click(screen.getByRole('button', { name: 'Crear periodo' }));
  await waitFor(() => expect(crear).toHaveBeenCalledWith('empresa', { fechaInicio: '2026-01-01', fechaFin: '2026-12-31' }));
});

it('exige una función y no envía una incorporación vacía', async () => {
  await abrir();await seleccionarEmpresa('Personal');
  fireEvent.click(await screen.findByRole('button',{name:'Incorporar persona'}));
  fireEvent.click(await screen.findByRole('button',{name:'Usar persona'}));
  fireEvent.change(screen.getByLabelText('Período de servicio',{exact:true}),{target:{value:'periodo'}});
  fireEvent.change(screen.getByLabelText('Justificación',{exact:true}),{target:{value:'Incorporación sintética'}});
  // jsdom no vuelve inerte el fondo del diálogo modal: el envío se busca dentro del formulario de incorporación.
  fireEvent.click(within(screen.getByRole('form',{name:'Datos de incorporación'})).getByRole('button',{name:'Incorporar persona'}));
  expect(await screen.findByRole('alert')).toHaveTextContent('Seleccione al menos una función operativa.');expect(apiPersonal.incorporar).not.toHaveBeenCalled();
});

it('muestra funciones históricas y solo envía fechas y estado al cerrar', async () => {
  vi.mocked(api.personas).mockResolvedValue([persona]);
  const vinculo = { id: 'vinculo', personaId: persona.id, empresaOperadoraId: empresa.id, fechaInicio: '2026-01-01', fechaFin: null,
    activo: true, creadoEn: '', actualizadoEn: '', persona,
    funcionesOperativas: [{ id: 'conductor', codigo: 'CONDUCTOR', nombre: 'Conductor', activo: true }] };
  vi.mocked(apiPersonal.contexto).mockResolvedValue({...contexto,personal:[{id:'vinculo',personaId:persona.id,nombre:persona.nombres,fechaInicio:'2026-01-01',fechaFin:null,activo:true,personaActiva:true,funciones:'Conductor',estadoAcceso:'SIN_CUENTA'}]});
  const actualizar = vi.spyOn(api, 'actualizarVinculo').mockResolvedValue({ ...vinculo, activo: false, fechaFin: '2026-05-31' });
  await abrir();
  await seleccionarEmpresa('Personal');
  fireEvent.click(await screen.findByRole('button', { name: 'Editar vínculo' }));
  expect(screen.getByText(/Para cambiar funciones/)).toBeVisible();
  expect(screen.queryByRole('checkbox', { name: 'Conductor' })).not.toBeInTheDocument();
  expect(screen.getByLabelText('Inicio del vínculo')).toHaveAttribute('readonly');
  fireEvent.change(screen.getByLabelText('Fin del vínculo'), { target: { value: '2026-05-31' } });
  fireEvent.click(screen.getByRole('checkbox', { name: 'Vínculo activo' }));
  fireEvent.click(screen.getByRole('button', { name: 'Guardar vínculo' }));
  await waitFor(() => expect(actualizar).toHaveBeenCalledWith('empresa', 'vinculo', {
    fechaInicio: '2026-01-01', fechaFin: '2026-05-31', activo: false,
  }));
});

it('lectura denegada (403) en personas y periodos: sin datos ni formularios de esas secciones', async () => {
  vi.mocked(apiPersonal.contexto).mockRejectedValue(new ErrorHttp(403,'Sin autorización.'));
  vi.mocked(api.periodos).mockRejectedValue(new ErrorHttp(403,'Permiso municipal explícito requerido.'));
  await abrir();await seleccionarEmpresa('Personal');
  expect(await screen.findByRole('alert')).toHaveTextContent('No tiene autorización');
  expect(screen.queryByRole('button',{name:'Nueva persona'})).not.toBeInTheDocument();expect(screen.queryByRole('table',{name:'Directorio de personal'})).not.toBeInTheDocument();
  await seleccionarEmpresa('Periodos');
  expect(await screen.findByText(/Periodos no disponibles:/)).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Nuevo periodo' })).not.toBeInTheDocument();
  // La empresa autorizada sigue disponible: un permiso ausente no oculta las secciones autorizadas.
  expect(screen.getByRole('cell', { name: 'Empresa sintética' })).toBeInTheDocument();
});

it('pestañas operables con teclado (flechas)', async () => {
  await abrir();
  await seleccionarEmpresa('General');
  const general = screen.getByRole('tab', { name: /^General/ });
  general.focus();
  fireEvent.keyDown(general, { key: 'ArrowRight' });
  expect(screen.getByRole('tab', { name: /^Periodos/ })).toHaveAttribute('aria-selected', 'true');
  fireEvent.keyDown(general, { key: 'End' });
  expect(screen.getByRole('tab', { name: /^Vehículos/ })).toHaveAttribute('aria-selected', 'true');
});
