import { expect, it } from 'vitest';
import { appRoutes } from '../../../../app/router';
import { gruposNavegacion } from '../../../../app/navegacion';

// UX-02.7: no existe un directorio global de personal fuera de «Usuarios y permisos». Archivo pendiente de eliminación.
it('no hay ruta ni entrada de navegación «Personal» independientes', () => {
  const rutas = JSON.stringify(appRoutes.map(r => ('children' in r ? r.children : []).map((c: { path?: string }) => c.path)));
  expect(rutas).not.toContain('"/personal"');
  expect(gruposNavegacion.flatMap(g => g.enlaces).some(e => e.ruta === '/personal')).toBe(false);
});
