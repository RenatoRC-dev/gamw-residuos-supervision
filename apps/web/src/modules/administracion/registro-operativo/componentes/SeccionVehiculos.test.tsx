import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';
import { SeccionVehiculos } from './SeccionVehiculos';
import { apiVehiculos as api, type Vehiculo, type VinculoVehiculoEmpresa } from '../api/vehiculos';
import { ErrorHttp } from '../../../../shared/api/http';
const capacidades = vi.hoisted(() => ({ municipales: ['VEHICULOS_GESTIONAR'] }));
vi.mock('../../../../app/capacidades', () => ({ useCapacidades: () => ({ efectivas: capacidades }) }));

const vehiculo: Vehiculo = { id: 'vehiculo', placa: '001-SINTETICA', modeloVehiculoId: null, tipoVehiculoId: null, anio: null,
  capacidadCargaKg: null, capacidadVolumenM3: null, activo: true, creadoEn: '', actualizadoEn: '' };
const vinculo: VinculoVehiculoEmpresa = { id: 'vinculo', vehiculoId: vehiculo.id, empresaOperadoraId: 'empresa', fechaInicio: '2026-01-01',
  fechaFin: null, activo: true, creadoEn: '', actualizadoEn: '' };

beforeEach(() => {
  capacidades.municipales = ['VEHICULOS_GESTIONAR'];
  vi.spyOn(api, 'listar').mockResolvedValue([vehiculo]);
  vi.spyOn(api, 'marcas').mockResolvedValue([]);
  vi.spyOn(api, 'modelos').mockResolvedValue([]);
  vi.spyOn(api, 'tipos').mockResolvedValue([]);
  vi.spyOn(api, 'vinculos').mockResolvedValue([]);
});
it('la consulta de vehículos no ofrece registro ni gestión de catálogos', async () => {
  capacidades.municipales = ['VEHICULOS_CONSULTAR'];
  render(<SeccionVehiculos empresaId="empresa" empresaNombre="Empresa sintética" />);
  await screen.findByLabelText('Vehículo existente');
  expect(screen.queryByRole('button',{name:'Registrar vehículo'})).not.toBeInTheDocument();
  expect(screen.queryByRole('button',{name:'Crear marca'})).not.toBeInTheDocument();
});
async function abrir() {
  render(<SeccionVehiculos empresaId="empresa" empresaNombre="Empresa sintética" />);
  await waitFor(() => expect(screen.getByRole('button', { name: 'Registrar vehículo' })).toBeEnabled());
  fireEvent.click(screen.getByRole('button', { name: 'Registrar vehículo' }));
}
it('registra un vehículo sin campos opcionales ni asociación directa a empresa, y ofrece su vínculo', async () => {
  const crear = vi.spyOn(api, 'crear').mockResolvedValue(vehiculo);
  await abrir();
  fireEvent.change(screen.getByLabelText('Placa', { exact: true }), { target: { value: '001-sintetica' } });
  fireEvent.click(screen.getByRole('button', { name: 'Crear vehículo' }));
  await waitFor(() => expect(crear).toHaveBeenCalledWith({ placa: '001-sintetica', modeloVehiculoId: null, tipoVehiculoId: null,
    anio: null, capacidadCargaKg: null, capacidadVolumenM3: null }));
  expect(await screen.findByLabelText('Vehículo del vínculo')).toHaveValue('vehiculo');
});
it('muestra identidad histórica sin controles para cambiarla y cierra el vínculo', async () => {
  vi.mocked(api.vinculos).mockResolvedValue([vinculo]);
  const cerrar = vi.spyOn(api, 'cerrarVinculo').mockResolvedValue({ ...vinculo, fechaFin: '2027-12-31', activo: false });
  render(<SeccionVehiculos empresaId="empresa" empresaNombre="Empresa sintética" />);
  fireEvent.click(await screen.findByRole('button', { name: 'Editar cierre vehicular' }));
  expect(screen.getByText(/Identidad histórica:/)).toHaveTextContent('001-SINTETICA');
  expect(screen.getByText(/Identidad histórica:/)).toHaveTextContent('Empresa sintética');
  expect(screen.queryByLabelText('Inicio del vínculo vehicular')).not.toBeInTheDocument();
  expect(screen.queryByLabelText('Vehículo del vínculo')).not.toBeInTheDocument();
  fireEvent.change(screen.getByLabelText('Fin del vínculo vehicular'), { target: { value: '2027-12-31' } });
  fireEvent.click(screen.getByRole('checkbox', { name: 'Vínculo vehicular activo' }));
  fireEvent.click(screen.getByRole('button', { name: 'Guardar cierre vehicular' }));
  await waitFor(() => expect(cerrar).toHaveBeenCalledWith('empresa', 'vinculo', { fechaFin: '2027-12-31', activo: false }));
});
it('rechaza capacidad cero sin enviar un registro inválido', async () => {
  const crear = vi.spyOn(api, 'crear');
  await abrir();
  fireEvent.change(screen.getByLabelText('Placa'), { target: { value: 'SINTETICA' } });
  fireEvent.change(screen.getByLabelText('Capacidad de carga (kg)'), { target: { value: '0' } });
  fireEvent.click(screen.getByRole('button', { name: 'Crear vehículo' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('mayores que cero');
  expect(crear).not.toHaveBeenCalled();
});
it('lectura vehicular denegada (403): sin datos ni formularios', async () => {
  vi.mocked(api.listar).mockRejectedValue(new ErrorHttp(403, 'Permiso municipal explícito requerido.'));
  render(<SeccionVehiculos empresaId="empresa" empresaNombre="Empresa sintética" />);
  expect(await screen.findByRole('alert')).toHaveTextContent('Permiso municipal explícito requerido.');
  expect(screen.queryByRole('button', { name: 'Registrar vehículo' })).not.toBeInTheDocument();
  expect(screen.queryByLabelText('Vehículo existente')).not.toBeInTheDocument();
  expect(screen.queryByRole('form')).not.toBeInTheDocument();
});
