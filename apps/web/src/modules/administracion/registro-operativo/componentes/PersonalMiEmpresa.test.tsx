import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';
import { PersonalMiEmpresa } from './PersonalMiEmpresa';
import { apiPersonal, type EquipoEmpresa } from '../api/personal';
import { ErrorHttp } from '../../../../shared/api/http';
import { apiCuentas } from '../../identidad/api/cuentas';

vi.mock('../../../administracion/identidad/aplicacion/contextoAutenticacion', () => ({ useSesionActual: () => ({ sesion: { personaNaturalId: 'propia' } }) }));

const base: EquipoEmpresa = {
  contexto: { id: 'periodo', empresaId: 'empresa', empresa: 'Empresa sintética', fechaInicio: '2026-01-01', fechaFin: '2026-12-31' },
  personal: [
    { id: 'v1', personaId: 'otra', nombre: 'Ana Pérez', fechaInicio: '2026-01-01', fechaFin: null, activo: true, personaActiva: true, funciones: 'Conductor', estadoAcceso: 'ACTIVA', usuarios: ['ana.perez'] },
    { id: 'v2', personaId: 'propia', nombre: 'Supervisor propio', fechaInicio: '2026-01-01', fechaFin: null, activo: true, personaActiva: true, funciones: 'Supervisor de empresa', estadoAcceso: 'ACTIVA' },
    { id: 'v3', personaId: 'tercera', nombre: 'Luis Rojas', fechaInicio: '2026-02-01', fechaFin: '2026-06-30', activo: false, personaActiva: true, funciones: 'Ayudante', estadoAcceso: 'SIN_CUENTA' },
  ],
  vehiculos: [], gestionarPersonal: true, gestionarAccesos: false,
  funciones: [{ id: 'conductor', codigo: 'CONDUCTOR', nombre: 'Conductor', activo: true }], historial: [],
};
beforeEach(() => {
  HTMLDialogElement.prototype.showModal = function () { this.open = true; }; HTMLDialogElement.prototype.close = function () { this.open = false; };
  vi.spyOn(apiPersonal, 'buscarDocumento').mockResolvedValue([]);
  vi.spyOn(apiPersonal, 'incorporarEmpresa').mockResolvedValue({});
  vi.spyOn(apiPersonal, 'actualizarVinculoEmpresa').mockResolvedValue({});
});

it('muestra quién es, su función, su vínculo y el estado de su cuenta; su propio vínculo no se gestiona', () => {
  render(<PersonalMiEmpresa datos={base} periodo="periodo" actualizar={() => undefined} />);
  const tabla = screen.getByRole('table', { name: 'Personal de mi empresa' });
  expect(within(tabla).getByText('Ana Pérez')).toBeInTheDocument();
  expect(within(tabla).getByText('Usuario: ana.perez')).toBeInTheDocument();
  expect(within(tabla).getByText('Sin cuenta')).toBeInTheDocument();
  expect(within(tabla).getAllByRole('button', { name: 'Gestionar vínculo' })).toHaveLength(2);
  expect(within(tabla).getByText('Su propio vínculo y acceso los gestiona la administración municipal.')).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: /crear acceso|activar|suspender/i })).not.toBeInTheDocument();
});

it('con la capacidad acotada crea la cuenta de conductor y revela la credencial una sola vez', async () => {
  const crear = vi.spyOn(apiCuentas, 'crearEmpresa').mockResolvedValue({ id: 'u9', personaId: 'nueva', nombreUsuario: 'carla@operadora.bo', correo: 'carla@operadora.bo', estado: 'PRIMER_ACCESO_PENDIENTE', contrasenaTemporal: 'Ab3$kLm9Qr7#xYz2', reintento: false });
  const datos: EquipoEmpresa = { ...base, gestionarAccesos: true, perfilesOperativos: [{ id: 'rol-conductor', nombre: 'A5 · Conductor · QA' }],
    personal: [...base.personal, { id: 'v4', personaId: 'nueva', nombre: 'Carla Vaca', fechaInicio: '2026-01-01', fechaFin: null, activo: true, personaActiva: true, funciones: 'Conductor', estadoAcceso: 'SIN_CUENTA', cuentas: [] }] };
  render(<PersonalMiEmpresa datos={datos} periodo="periodo" actualizar={() => undefined} />);
  // Solo las personas vigentes sin cuenta (no la propia ni un vínculo cerrado) ofrecen crear acceso.
  const botones = screen.getAllByRole('button', { name: 'Crear acceso' });expect(botones).toHaveLength(1);
  fireEvent.click(botones[0]);
  expect(screen.getByText(/Perfil de acceso:/)).toHaveTextContent('Perfil de acceso: Conductor (operativo, sin permisos administrativos).');
  fireEvent.click(screen.getByRole('button', { name: 'Crear usuario' }));
  expect(await screen.findByText('Indique un correo electrónico válido.')).toBeInTheDocument();
  fireEvent.change(screen.getByLabelText(/Correo electrónico \(será tu usuario de acceso\)/), { target: { value: 'Carla@Operadora.bo' } });
  fireEvent.change(screen.getByLabelText(/^Motivo/), { target: { value: 'Alta de conductora' } });
  fireEvent.click(screen.getByRole('button', { name: 'Crear usuario' }));
  await waitFor(() => expect(crear).toHaveBeenCalledWith('periodo', expect.objectContaining({ personaId: 'nueva', correo: 'Carla@Operadora.bo', rolId: 'rol-conductor' })));
  expect(await screen.findByLabelText('Contraseña temporal')).toHaveTextContent('Ab3$kLm9Qr7#xYz2');
  expect(screen.getByText(/Se muestra una sola vez/)).toBeInTheDocument();
});

it('sin autorización del servidor no ofrece incorporar ni gestionar', () => {
  render(<PersonalMiEmpresa datos={{ ...base, gestionarPersonal: false }} periodo="periodo" actualizar={() => undefined} />);
  expect(screen.queryByRole('button', { name: 'Incorporar persona' })).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Gestionar vínculo' })).not.toBeInTheDocument();
});

it('documento sin coincidencia → registra e incorpora en una sola solicitud, con validación previa', async () => {
  const actualizar = vi.fn();
  render(<PersonalMiEmpresa datos={base} periodo="periodo" actualizar={actualizar} />);
  fireEvent.click(screen.getByRole('button', { name: 'Incorporar persona' }));
  fireEvent.click(screen.getByRole('button', { name: 'Buscar' }));
  expect(await screen.findByText('Indique el documento de identidad completo.')).toBeInTheDocument();
  fireEvent.change(screen.getByLabelText(/Documento de identidad/), { target: { value: '1234567 SC' } });
  fireEvent.click(screen.getByRole('button', { name: 'Buscar' }));
  await waitFor(() => expect(apiPersonal.buscarDocumento).toHaveBeenCalledWith('periodo', '1234567 SC'));
  fireEvent.click(await screen.findByRole('button', { name: 'Registrar nueva persona' }));
  fireEvent.click(screen.getByRole('button', { name: 'Incorporar' }));
  expect(await screen.findByText('Indique los nombres de la persona.')).toBeInTheDocument();
  expect(screen.getByText('Seleccione al menos una función operativa.')).toBeInTheDocument();
  expect(apiPersonal.incorporarEmpresa).not.toHaveBeenCalled();
  fireEvent.change(screen.getByLabelText(/^Nombres/), { target: { value: 'Carla' } });
  fireEvent.click(screen.getByRole('checkbox', { name: 'Conductor' }));
  fireEvent.change(screen.getByLabelText(/^Motivo/), { target: { value: 'Nueva conductora' } });
  fireEvent.click(screen.getByRole('button', { name: 'Incorporar' }));
  await waitFor(() => expect(apiPersonal.incorporarEmpresa).toHaveBeenCalledWith('periodo', expect.objectContaining({
    persona: { ci: '1234567 SC', nombres: 'Carla', apellidoPaterno: null, apellidoMaterno: null, telefono: null },
    fechaInicio: '2026-01-01', fechaFin: '2026-12-31', funcionOperativaIds: ['conductor'], motivo: 'Nueva conductora' })));
  expect(await screen.findByText(/quedó incorporada a su empresa. No se creó ninguna cuenta/)).toBeInTheDocument();
  expect(actualizar).toHaveBeenCalled();
});

it('cierre de vínculo: valida el período y muestra la denegación del servidor sin perder datos', async () => {
  vi.mocked(apiPersonal.actualizarVinculoEmpresa).mockRejectedValue(new ErrorHttp(403, 'Sin autorización'));
  render(<PersonalMiEmpresa datos={base} periodo="periodo" actualizar={() => undefined} />);
  fireEvent.click(screen.getAllByRole('button', { name: 'Gestionar vínculo' })[0]);
  fireEvent.change(screen.getByLabelText(/^Fin del vínculo/), { target: { value: '2027-03-01' } });
  fireEvent.change(screen.getByLabelText(/^Motivo/), { target: { value: 'Fin de contrato' } });
  fireEvent.click(screen.getByRole('button', { name: 'Guardar cambios' }));
  expect(await screen.findByText('Debe estar entre 2026-01-01 y 2026-12-31.')).toBeInTheDocument();
  expect(apiPersonal.actualizarVinculoEmpresa).not.toHaveBeenCalled();
  fireEvent.change(screen.getByLabelText(/^Fin del vínculo/), { target: { value: '2026-09-30' } });
  fireEvent.click(screen.getByRole('button', { name: 'Guardar cambios' }));
  expect(await screen.findByText(/Su autorización no permite esta operación/)).toBeInTheDocument();
  expect(screen.getByLabelText(/^Motivo/)).toHaveValue('Fin de contrato');
});
