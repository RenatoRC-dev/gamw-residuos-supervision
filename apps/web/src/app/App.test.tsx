import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { appRoutes } from './router';
import { estadoDesdeRespuestas, visibleEnNavegacion } from './capacidades';

const respuesta = (status: number, cuerpo: unknown = {}) => ({ status, ok: status < 300, json: async () => cuerpo });
const ID_USUARIO = '11111111-2222-3333-4444-555555555555';

async function ingresar(red: (url: string) => unknown = () => undefined) {
  const identidad = { usuarioId: ID_USUARIO, personaNaturalId: '66666666-7777-8888-9999-000000000000', nombreUsuario: 'cuenta-sintetica' };
  vi.stubGlobal('fetch', vi.fn().mockImplementation(async (url: string) => {
    const especial = red(url);
    if (especial) return especial;
    if (url.endsWith('/autenticacion/login')) return respuesta(200, { ...identidad, tokenAcceso: 't', expiraEn: new Date(Date.now() + 600000).toISOString() });
    if (url.endsWith('/autenticacion/actual')) return respuesta(200, identidad);
    if (url.includes('/administracion/identidad/') || url.includes('/bitacora/')) return respuesta(403);
    if (url.includes('/revision-gps/')) return respuesta(404);
    return respuesta(200, { status: 'UP' });
  }));
  const router = createMemoryRouter(appRoutes, { initialEntries: ['/acceso'] });
  render(<RouterProvider router={router} />);
  fireEvent.change(await screen.findByLabelText('Nombre de usuario'), { target: { value: 'cuenta-sintetica' } });
  fireEvent.change(screen.getByLabelText('Contraseña'), { target: { value: 'x' } });
  fireEvent.submit(screen.getByRole('form', { name: 'Inicio de sesión' }));
  await screen.findByRole('heading', { name: 'Usuario autenticado' });
  return router;
}

describe('marco de trabajo CiviTraza', () => {
  it('sin sesión: inicio público sin navegación institucional ni tarjetas deshabilitadas', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(respuesta(200, { status: 'UP' })));
    render(<RouterProvider router={createMemoryRouter(appRoutes)} />);
    expect(screen.getByRole('heading', { name: 'Panel principal', level: 1 })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Autenticarse en GAMW/ })).toHaveAttribute('href', '/acceso');
    expect(screen.getByRole('heading', { name: '¿Cómo obtener acceso?' })).toBeInTheDocument();
    expect(screen.queryByRole('navigation', { name: 'Secciones de CiviTraza' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Administrar usuarios y permisos institucionales' })).not.toBeInTheDocument();
    expect(screen.queryByText('No habilitado')).not.toBeInTheDocument();
    await waitFor(() => expect(screen.queryByRole('alert')).not.toBeInTheDocument());
  });

  it('avisa solo cuando el backend no responde', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Network unavailable')));
    render(<RouterProvider router={createMemoryRouter(appRoutes)} />);
    expect(await screen.findByRole('alert')).toHaveTextContent('Servicio no disponible.');
  });

  it('sin sesión: vista interna muestra acceso requerido; ruta inexistente conserva 404', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(respuesta(200, {})));
    const { unmount } = render(<RouterProvider router={createMemoryRouter(appRoutes, { initialEntries: ['/monitoreo'] })} />);
    expect(screen.getByRole('heading', { name: 'Inicie sesión para continuar' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Autentíquese para consultar.' })).toHaveAttribute('href', '/acceso');
    unmount();
    render(<RouterProvider router={createMemoryRouter(appRoutes, { initialEntries: ['/reporte-ciudadano'] })} />);
    expect(screen.getByRole('heading', { name: 'Página no encontrada' })).toBeInTheDocument();
  });

  it('acceso sin sesión es una pantalla independiente con un único enlace de inicio', async () => {
    render(<RouterProvider router={createMemoryRouter(appRoutes, { initialEntries: ['/acceso'] })} />);
    await screen.findByRole('form', { name: 'Inicio de sesión' });
    expect(screen.getAllByRole('link', { name: 'Inicio' })).toHaveLength(1);
    fireEvent.click(screen.getByRole('button', { name: 'Mostrar contraseña' }));
    expect(screen.getByLabelText('Contraseña')).toHaveAttribute('type', 'text');
  });

  it('sesión sin identificadores técnicos visibles', async () => {
    await ingresar();
    expect(screen.queryByText(ID_USUARIO)).not.toBeInTheDocument();
    expect(screen.getAllByRole('link', { name: 'Inicio' })).toHaveLength(1);
  });

  it('navegación por respuestas del servidor, grupos abiertos, modo compacto con submenú', async () => {
    await ingresar();
    fireEvent.click(screen.getByRole('link', { name: 'Inicio' }));
    const secciones = await screen.findByRole('navigation', { name: 'Secciones de CiviTraza' });
    await waitFor(() => expect(within(secciones).queryByText('Usuarios y permisos')).not.toBeInTheDocument());
    expect(within(secciones).queryByText('Bitácora')).not.toBeInTheDocument();
    // Sin entradas ni candados para módulos denegados, tampoco en el panel principal.
    expect(screen.queryByRole('link', { name: 'Administrar usuarios y permisos institucionales' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /bitácora/i })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Gestionar empresas, periodos y personal' })).toHaveAttribute('href', '/operadores');
    const grupo = within(secciones).getByRole('button', { name: 'Monitoreo GPS' });
    expect(grupo).toHaveAttribute('aria-expanded', 'true');
    fireEvent.click(grupo);
    expect(grupo).toHaveAttribute('aria-expanded', 'false');
    expect(within(secciones).getByRole('button', { name: 'Planificación' })).toHaveAttribute('aria-expanded', 'true');

    fireEvent.click(screen.getByRole('button', { name: 'Contraer menú lateral' }));
    const compacto = screen.getByRole('navigation', { name: 'Secciones de CiviTraza' });
    expect(within(compacto).getByRole('link', { name: 'Panel principal' })).toHaveAttribute('aria-current', 'page');
    const icono = within(compacto).getByRole('button', { name: 'Monitoreo GPS' });
    fireEvent.click(icono);
    const submenu = screen.getByRole('group', { name: 'Monitoreo GPS' });
    // Las vistas GPS se consolidan en «Centro de monitoreo» (pestañas): el submenú no repite trayectorias ni revisión.
    expect(within(submenu).getByRole('link', { name: /Centro de monitoreo/ })).toHaveAttribute('href', '/monitoreo');
    expect(within(submenu).queryByRole('link', { name: /Revisión/ })).toBeNull();
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByRole('group', { name: 'Monitoreo GPS' })).not.toBeInTheDocument();
    expect(icono).toHaveFocus();
    expect(localStorage.length + sessionStorage.length).toBe(0);
  });

  it('URL directa denegada: página 403 sin datos, formularios ni acciones', async () => {
    const router = await ingresar();
    await act(() => router.navigate('/administracion/usuarios'));
    expect(await screen.findByRole('heading', { name: 'Sin autorización para esta vista' })).toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveTextContent('No tiene autorización municipal');
    expect(screen.queryByRole('heading', { name: 'Administración institucional de usuarios y permisos' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Actualizar permisos y cuentas' })).not.toBeInTheDocument();
    expect(document.querySelector('main form, main select')).toBeNull();
    expect(screen.getAllByRole('link', { name: 'Inicio' })).toHaveLength(1);
  });

  it('falla de red no se interpreta como denegación: la vista se monta y el servidor decide', async () => {
    const router = await ingresar(url => url.includes('/historial-servicio/') ? Promise.reject(new TypeError('Sin red')) : undefined);
    await act(() => router.navigate('/historial-servicio'));
    expect(await screen.findByRole('heading', { name: 'Historial institucional del servicio' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Sin autorización para esta vista' })).not.toBeInTheDocument();
    const secciones = screen.getByRole('navigation', { name: 'Secciones de CiviTraza' });
    expect(within(secciones).getByRole('link', { name: /Historial del servicio.*no verificado/ })).toHaveAttribute('href', '/historial-servicio');
  });

  it('estado de acceso: solo 403 explícito oculta; errores no se presumen', () => {
    const c = [{ ruta: '/x' }];
    expect(estadoDesdeRespuestas(c, [200])).toBe('permitido');
    expect(estadoDesdeRespuestas(c, [403])).toBe('denegado');
    expect(estadoDesdeRespuestas(c, [500])).toBe('sin-verificar');
    expect(estadoDesdeRespuestas(c, [0])).toBe('sin-verificar');
    expect(estadoDesdeRespuestas([{ ruta: '/a', permitidoSi: [404] }, { ruta: '/b', permitidoSi: [404] }], [403, 404])).toBe('permitido');
    const enlace = { ruta: '/x', etiqueta: 'X', icono: 'inicio' as const, comprobaciones: c };
    expect(visibleEnNavegacion(enlace, { '/x': 'denegado' })).toBe(false);
    expect(visibleEnNavegacion(enlace, { '/x': 'sin-verificar' })).toBe(true);
  });
});
