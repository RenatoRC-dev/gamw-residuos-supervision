// UX-02: la navegación solo ofrece módulos autorizados por el servidor y una URL interna denegada
// muestra una página 403 sin datos, formularios ni acciones. Para comprobar denegaciones se navega
// por URL dentro de la SPA (sin recargar: la sesión vive solo en memoria) y se confirma además la
// respuesta del servidor con el mismo JWT, de modo que la prueba de seguridad no se debilita.

/** Navegación interna por URL sin recargar la página ni perder la sesión en memoria. */
export async function irA(page, ruta) {
  await page.evaluate(r => { history.pushState({}, '', r); dispatchEvent(new PopStateEvent('popstate')); }, ruta);
}

/** Espera a que el servidor haya respondido las comprobaciones de acceso de la navegación. */
export async function esperarAccesosVerificados(page) {
  await page.locator('nav.lateral-navegacion[aria-busy="false"]').waitFor({ state: 'attached' });
}

/** En el panel principal, tras verificar accesos, el enlace de un módulo denegado no se ofrece. */
export async function sinEnlaceEnInicio(page, nombre) {
  await page.getByRole('link', { name: 'Inicio', exact: true }).click();
  await page.getByRole('heading', { name: 'Panel principal', level: 1 }).waitFor();
  await esperarAccesosVerificados(page);
  return await page.getByRole('link', { name: nombre }).count() === 0;
}

/** Página 403 de la aplicación: encabezado, alerta y ausencia de formularios de la vista protegida. */
export async function esperarSinAutorizacion(page) {
  await page.getByRole('heading', { name: 'Sin autorización para esta vista', exact: true }).waitFor();
  await page.getByRole('alert').filter({ hasText: /\S/ }).first().waitFor();
  if (await page.locator('main form, main select, main table').count() !== 0) throw new Error('La página 403 no debe exponer formularios ni datos.');
}

/**
 * Lectura de comprobación de acceso emitida por la aplicación (no una revisión GPS solicitada por la
 * persona): consulta una jornada inexistente para que el servidor decida 403/404 sin exponer datos.
 */
export const esComprobacionDeAcceso = url => url.includes('/jornadas/00000000-0000-0000-0000-000000000000/');

/** Estado HTTP de una lectura directa con el JWT de la sesión (el servidor sigue siendo la autoridad). */
export async function estadoApi(page, base, token, ruta) {
  return (await page.request.get(new URL(ruta, base).href, { headers: { Authorization: `Bearer ${token}` } })).status();
}
