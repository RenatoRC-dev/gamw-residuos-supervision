import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { PaginaPrimerAcceso } from './PaginaPrimerAcceso';

const cambiarContrasena = vi.fn(), cerrar = vi.fn();
vi.mock('../aplicacion/contextoAutenticacion', () => ({ useSesionActual: () => ({ sesion: { nombreUsuario: 'nueva@warnes.gob.bo', cambioContrasenaRequerido: true }, cambiarContrasena, cerrar }) }));

it('valida requisitos y confirmación antes de enviar, y muestra el rechazo del servidor', async () => {
  render(<PaginaPrimerAcceso />);
  expect(screen.getByRole('heading', { name: 'Defina su contraseña' })).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Guardar y continuar' }));
  expect(screen.getByRole('alert')).toHaveTextContent('Indique la contraseña temporal');
  fireEvent.change(screen.getByLabelText('Contraseña temporal'), { target: { value: 'Temporal#2026ab' } });
  fireEvent.change(screen.getByLabelText('Nueva contraseña'), { target: { value: 'corta' } });
  fireEvent.change(screen.getByLabelText('Confirme la nueva contraseña'), { target: { value: 'otra' } });
  fireEvent.click(screen.getByRole('button', { name: 'Guardar y continuar' }));
  expect(screen.getByRole('alert')).toHaveTextContent('Revise los requisitos');
  expect(cambiarContrasena).not.toHaveBeenCalled();
  fireEvent.change(screen.getByLabelText('Nueva contraseña'), { target: { value: 'MiClavePersonal#2026' } });
  fireEvent.change(screen.getByLabelText('Confirme la nueva contraseña'), { target: { value: 'MiClavePersonal#2026' } });
  expect(screen.getByText('La confirmación coincide').closest('li')).toHaveClass('cumple');
  cambiarContrasena.mockResolvedValueOnce('La contraseña actual no es correcta o la nueva no cumple la política. Revise los datos.');
  fireEvent.click(screen.getByRole('button', { name: 'Guardar y continuar' }));
  await waitFor(() => expect(cambiarContrasena).toHaveBeenCalledWith('Temporal#2026ab', 'MiClavePersonal#2026', 'MiClavePersonal#2026'));
  expect(await screen.findByRole('alert')).toHaveTextContent('La contraseña actual no es correcta');
  expect(screen.getByLabelText('Contraseña temporal')).toHaveValue('');
  fireEvent.click(screen.getByRole('button', { name: 'Cerrar sesión' }));
  expect(cerrar).toHaveBeenCalled();
});
