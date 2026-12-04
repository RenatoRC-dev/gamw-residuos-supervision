import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, expect, it, vi } from 'vitest';
import { JornadasColectivas } from './JornadasColectivas';
import { apiJornadasColectivas, type ResumenColectiva } from '../api/jornadasColectivas';
const caps=vi.hoisted(()=>({municipales:[] as string[]}));
vi.mock('../../../../app/capacidades',()=>({useCapacidades:()=>({efectivas:caps,accesos:{}})}));
const grupos:ResumenColectiva[]=Array.from({length:26},(_,i)=>({id:`c${i}`,codigo:`JOR-${String(i).padStart(2,'0')}`,nombre:'Operación coordinada',fechaOperativa:'2026-06-10',inicioGeneral:'2026-06-10T10:00:00Z',finGeneral:'2026-06-10T16:00:00Z',servicios:8,serviciosSustituidos:0,vehiculos:8,empresas:['Empresa sintética'],conInicio:null,conFin:null,conGps:null}));
beforeEach(()=>{caps.municipales=[];vi.restoreAllMocks();});
const abrir=()=>render(<MemoryRouter><JornadasColectivas desde="2026-06-01" hasta="2026-06-30" cambiarRango={()=>{}} /></MemoryRouter>);
it('pagina los planes, cuenta vehículos distintos y no ofrece altas sin ambas facultades',async()=>{
 vi.spyOn(apiJornadasColectivas,'listar').mockResolvedValue(grupos);abrir();
 await screen.findByRole('button',{name:'JOR-00'});
 expect(screen.queryByRole('button',{name:'JOR-25'})).not.toBeInTheDocument();
 expect(screen.queryByRole('button',{name:'Nueva jornada colectiva'})).not.toBeInTheDocument();
 fireEvent.click(screen.getByRole('button',{name:'Siguiente'}));
 expect(screen.getByRole('button',{name:'JOR-25'})).toBeInTheDocument();
 expect(screen.queryByRole('button',{name:'JOR-00'})).not.toBeInTheDocument();
 expect(screen.getByText('Inicio — · Fin — · GPS —')).toBeInTheDocument();
});
it('un fallo de consulta se informa y no muestra registros antiguos como actuales',async()=>{
 vi.spyOn(apiJornadasColectivas,'listar').mockRejectedValue(new Error('No se pudo consultar. Vuelva a intentar.'));abrir();
 expect(await screen.findByRole('alert')).toHaveTextContent('No se pudo consultar.');
 expect(screen.queryByRole('table')).not.toBeInTheDocument();
});
it('busca por código mediante el contrato colectivo sin cambiar al directorio de servicios',async()=>{
 const listar=vi.spyOn(apiJornadasColectivas,'listar').mockResolvedValue([]);abrir();
 fireEvent.change(screen.getByRole('searchbox'),{target:{value:'JOR-25'}});
 await waitFor(()=>expect(listar).toHaveBeenCalledWith(expect.objectContaining({buscar:'JOR-25',desde:'2026-06-01',hasta:'2026-06-30'}),expect.any(AbortSignal)));
});
