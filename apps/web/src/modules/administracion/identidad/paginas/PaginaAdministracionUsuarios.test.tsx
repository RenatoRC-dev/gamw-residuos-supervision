import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, expect, it, vi } from 'vitest';
import { PaginaAdministracionUsuarios } from './PaginaAdministracionUsuarios';
import { administracionApi as api, ErrorAdministracion, type Cuenta, type Opciones, type Concesion } from '../api/administracion';

const cerrar = vi.fn();
vi.mock('../aplicacion/contextoAutenticacion', () => ({ useSesionActual: () => ({ sesion: { tokenAcceso: 'jwt-sintetico', usuarioId: 'admin' }, cerrar }) }));
const cuenta: Cuenta = { id: 'objetivo', personaNaturalId: 'persona', nombreUsuario: 'acceso-sintetico', nombres: 'Persona sintética', apellidoPaterno: null, apellidoMaterno: null, activo: true, creadoEn: '2026-01-01T12:00:00Z', actualizadoEn: '2026-01-01T12:00:00Z', administracionProtegida: false };
const opciones: Opciones = { puedeGestionar: true, puedeAdministrarPermisos: true, provisionHabilitada: false, referenciaProvision: '', pendientes: 'D1 / PENDING-12', facultades: [{ id: 'facultad', permiso: 'INSPECCION_REGISTRAR', periodoServicioId: null, empresa: null, fechaInicio: null, fechaFin: null, permiteHistorico: false }] };
const registros: Concesion[] = [
  { id: 'inspeccion', permiso: 'INSPECCION_REGISTRAR', periodoServicioId: null, incluyeHistorico: false, otorgadoEn: '2026-01-01T12:00:00Z', revocadoEn: null },
  { id: 'lectura', permiso: 'RECLAMO_CONSULTAR', periodoServicioId: null, incluyeHistorico: false, otorgadoEn: '2026-01-01T12:00:00Z', revocadoEn: '2026-02-01T12:00:00Z' },
];
beforeEach(() => {
  vi.spyOn(api, 'opciones').mockResolvedValue(opciones);
  vi.spyOn(api, 'listar').mockResolvedValue({ registros: [cuenta], siguiente: null });
  vi.spyOn(api, 'cuenta').mockResolvedValue(cuenta);
  vi.spyOn(api, 'actuaciones').mockResolvedValue({ registros: [], siguiente: null });
  vi.spyOn(api, 'concesiones').mockResolvedValue({ registros, siguiente: 50 });
  vi.spyOn(api, 'guardar').mockResolvedValue({});
});
async function abrir() {
  const vista = render(<MemoryRouter><PaginaAdministracionUsuarios /></MemoryRouter>);
  await screen.findByRole('button', { name: /acceso-sintetico/ });
  fireEvent.change(vista.container.querySelector('.selector-cuenta select')!, { target: { value: cuenta.id } });
  await screen.findByRole('heading', { name: /acceso-sintetico/ });
  return vista;
}
it('muestra nombres legibles y oculta identificadores en detalles; filtra por nombre sin acentos y por código', async () => {
  const { container } = await abrir();
  expect(screen.getByText('Registrar inspecciones de campo')).toBeVisible();
  expect(screen.getByText('INSPECCION_REGISTRAR')).not.toBeVisible();
  fireEvent.change(screen.getByLabelText('Buscar permisos'), { target: { value: 'inspeccion' } });
  expect(container.querySelectorAll('article')).toHaveLength(1);
  fireEvent.change(screen.getByLabelText('Buscar permisos'), { target: { value: 'RECLAMO_CONSULTAR' } });
  fireEvent.change(screen.getByLabelText('Estado de los permisos'), { target: { value: 'revocados' } });
  expect(screen.getByText('Consultar reclamos institucionales')).toBeVisible();
  expect(screen.getByText(/revocado 1\/2\/26/)).toBeVisible();
  expect(screen.queryByRole('button', { name: 'Iniciar revocación' })).not.toBeInTheDocument();
  expect(api.guardar).not.toHaveBeenCalled();
});
it('filtra solo la página cargada e informa vacíos sin confundirlos con falta de autorización', async () => {
  await abrir();
  fireEvent.change(screen.getByLabelText('Área funcional'), { target: { value: 'Inspección y fiscalización' } });
  expect(screen.getByText(/1 de 2 concesiones en esta página/)).toBeVisible();
  fireEvent.change(screen.getByLabelText('Buscar permisos'), { target: { value: 'sin coincidencias' } });
  expect(screen.getByText('No hay permisos que coincidan con los filtros de esta página.')).toBeVisible();
  expect(screen.getByRole('button', { name: 'Más permisos' })).toBeEnabled();
  expect(api.concesiones).toHaveBeenCalledTimes(1);
});
it('la propuesta no operativa ya no aparece en la pantalla normal', async () => {
  await abrir();
  expect(screen.queryByText('Modelo de roles propuesto')).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: /Asignar rol|Crear rol/ })).not.toBeInTheDocument();
  expect(api.guardar).not.toHaveBeenCalled();
});
it('el lector no consulta concesiones ni obtiene acciones de administración por consultar la cuenta', async () => {
  vi.mocked(api.opciones).mockResolvedValue({ ...opciones, puedeGestionar: false, puedeAdministrarPermisos: false, facultades: [] });
  await abrir();
  expect(api.concesiones).not.toHaveBeenCalled();
  for (const name of ['Nuevo otorgamiento', 'Iniciar revocación', 'Iniciar desactivación', 'Cambiar nombre de acceso']) expect(screen.queryByRole('button', { name })).not.toBeInTheDocument();
});
it('una cuenta protegida no ofrece otorgar ni revocar aunque el administrador tenga facultades', async () => {
  vi.mocked(api.cuenta).mockResolvedValue({ ...cuenta, administracionProtegida: true });
  await abrir();
  expect(screen.getByText(/Cuenta administrativa protegida/)).toBeVisible();
  expect(screen.queryByRole('button', { name: 'Nuevo otorgamiento' })).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Iniciar revocación' })).not.toBeInTheDocument();
});
it('muestra el fallo de red y cierra la sesión ante un 401 sin exponer datos de cuenta', async () => {
  vi.mocked(api.listar).mockRejectedValue(new ErrorAdministracion(401));
  render(<MemoryRouter><PaginaAdministracionUsuarios /></MemoryRouter>);
  await waitFor(() => expect(cerrar).toHaveBeenCalledWith('Sesión vencida.'));
  expect(screen.queryByRole('button', { name: /acceso-sintetico/ })).not.toBeInTheDocument();
});
