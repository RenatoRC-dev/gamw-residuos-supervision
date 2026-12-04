import { beforeEach, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { ResumenOperativo } from './ResumenOperativo';
import { apiPersonal } from '../modules/administracion/registro-operativo/api/personal';
import { jornadasEmpresaApi, type PlanEmpresa } from '../modules/planificacion/jornadas/api/jornadasEmpresa';
import { correctivasEmpresaApi } from '../modules/correctivas/api/correctivasEmpresa';
const caps=vi.hoisted(()=>({'/empresa/jornadas':'permitido','/empresa/correctivas':'permitido'}));
vi.mock('./capacidades',()=>({useCapacidades:()=>({accesos:caps,efectivas:{municipales:[]}})}));
vi.mock('../modules/administracion/identidad/aplicacion/contextoAutenticacion',()=>({useSesionActual:()=>({sesion:{tokenAcceso:'token-sintetico'}})}));
beforeEach(()=>{
 vi.restoreAllMocks();
 vi.spyOn(apiPersonal,'contextos').mockResolvedValue([{id:'p',empresaId:'e',empresa:'Operadora sintética',fechaInicio:'2026-01-01',fechaFin:'2026-12-31'}]);
});
const servicios:PlanEmpresa[]=Array.from({length:51},(_,i)=>({id:`s${i}`,periodoServicioId:'p',empresa:'Operadora sintética',rutaVersionId:'v',ruta:'Ruta de prueba',numeroVersion:1,inicioProgramado:'2026-06-11T10:00:00Z',finProgramado:null,antecedenteId:null,sucesoraId:null,motivo:null,vigente:true,puedeReprogramar:false,estadoAsignacion:'CON_ASIGNACION',puedeAsignar:false,limitacion:'',asignaciones:[]}));
it('el resumen empresarial cuenta todas las páginas autorizadas, no solo los primeros 50',async()=>{
 const lista=vi.spyOn(jornadasEmpresaApi,'listar').mockImplementation(async(_t,desde)=>({jornadas:desde===0?servicios.slice(0,50):servicios.slice(50),siguiente:desde===0?50:null}));
 vi.spyOn(correctivasEmpresaApi,'listar').mockResolvedValue({acciones:[],siguiente:null});
 render(<MemoryRouter><ResumenOperativo /></MemoryRouter>);
 await waitFor(()=>expect(screen.getByText('Servicios programados').closest('div')).toHaveTextContent('51'));
 expect(lista).toHaveBeenCalledWith('token-sintetico',50,expect.any(AbortSignal));
});
it('un fallo en una página posterior no presenta un subtotal como un total confirmado',async()=>{
 vi.spyOn(jornadasEmpresaApi,'listar').mockImplementation(async(_t,desde)=>{if(desde)throw new Error('Sin red');return{jornadas:servicios.slice(0,50),siguiente:50};});
 vi.spyOn(correctivasEmpresaApi,'listar').mockResolvedValue({acciones:[],siguiente:null});
 render(<MemoryRouter><ResumenOperativo /></MemoryRouter>);
 expect(await screen.findByRole('alert')).toHaveTextContent('Una consulta de su empresa no está disponible.');
 expect(screen.queryByText('Servicios programados')).not.toBeInTheDocument();
});
