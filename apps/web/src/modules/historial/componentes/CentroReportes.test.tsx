import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { CentroReportes } from './CentroReportes';
import { requestArchivo, requestJson } from '../../../shared/api/http';
vi.mock('../../../shared/api/http',()=>({requestArchivo:vi.fn(),requestJson:vi.fn()}));
vi.mock('./SeleccionContextoHistorico',()=>({SeleccionContextoHistorico:()=>null}));
vi.mock('../../planificacion/jornadas/api/jornadasColectivas',()=>({apiJornadasColectivas:{listar:()=>Promise.resolve([])}}));
const documento={titulo:'Reporte consolidado del servicio',tipo:'CONSOLIDADO',generadoEn:'2026-12-04T12:00:00Z',zona:'America/La_Paz',demo:true,contexto:['Empresa de prueba'],secciones:[{titulo:'Resumen descriptivo',columnas:['Registro','Cantidad / estado'],filas:[['Servicios individuales','8'],['Incidencias','Información no autorizada']]}],limitaciones:['El GPS no determina cumplimiento.']};
beforeEach(()=>vi.clearAllMocks());
it('previsualiza y descarga con los mismos filtros, sin construir totales en el cliente',async()=>{
 vi.mocked(requestJson).mockResolvedValue(documento);vi.mocked(requestArchivo).mockResolvedValue(new Blob(['prueba de transporte']));
 const crear=vi.fn(()=> 'blob:prueba');vi.stubGlobal('URL',class extends URL{static createObjectURL=crear;static revokeObjectURL=vi.fn();});vi.spyOn(HTMLAnchorElement.prototype,'click').mockImplementation(()=>{});
 render(<MemoryRouter><CentroReportes/></MemoryRouter>);
 fireEvent.change(screen.getByLabelText('Desde'),{target:{value:'2026-11-01'}});fireEvent.change(screen.getByLabelText('Hasta'),{target:{value:'2026-11-30'}});fireEvent.click(screen.getByRole('button',{name:'Vista previa'}));
 expect(await screen.findByRole('heading',{name:'Reporte consolidado del servicio'})).toBeInTheDocument();expect(screen.getByText('Información no autorizada')).toBeInTheDocument();
 fireEvent.click(screen.getByRole('button',{name:'Descargar Word editable'}));await waitFor(()=>expect(requestArchivo).toHaveBeenCalled());
 const vista=vi.mocked(requestJson).mock.calls[0][0],descarga=vi.mocked(requestArchivo).mock.calls[0][0];expect(vista.split('?')[1]).toBe(descarga.split('?')[1]);expect(descarga).toContain('/docx?');expect(descarga).toContain('desde=2026-11-01');expect(crear).toHaveBeenCalled();vi.unstubAllGlobals();
});
it('conserva las fechas ante fallo y no ofrece descargar una vista fallida',async()=>{
 vi.mocked(requestJson).mockRejectedValue(new Error('No se pudo preparar el reporte.'));
 render(<MemoryRouter><CentroReportes/></MemoryRouter>);fireEvent.change(screen.getByLabelText('Desde'),{target:{value:'2026-10-04'}});fireEvent.click(screen.getByRole('button',{name:'Vista previa'}));
 expect(await screen.findByRole('alert')).toHaveTextContent('No se pudo preparar');expect(screen.getByLabelText('Desde')).toHaveValue('2026-10-04');expect(screen.queryByRole('button',{name:'Descargar PDF'})).not.toBeInTheDocument();
});
