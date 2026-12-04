// UX-02: la navegación solo ofrece módulos autorizados por el servidor y una URL interna denegada
// muestra una página 403 sin datos, formularios ni acciones. Para comprobar denegaciones se navega
// por URL dentro de la SPA (sin recargar: la sesión vive solo en memoria) y se confirma además la
// respuesta del servidor con el mismo JWT, de modo que la prueba de seguridad no se debilita.

/** Navegación interna por URL sin recargar la página ni perder la sesión en memoria. */
export async function irA(page, ruta) {
  await page.evaluate(r => { history.pushState({}, '', r); dispatchEvent(new PopStateEvent('popstate')); }, ruta);
}

/** Menú de cuenta: el detalle de la sesión y el cierre se ofrecen ahí (tras ingresar se abre el panel principal). */
export async function detalleSesion(page) {
  await page.locator('.menu-sesion-boton').click();
  await page.getByRole('link', { name: 'Detalle de la sesión' }).click();
  await page.getByRole('heading', { name: 'Usuario autenticado', exact: true }).waitFor();
}
export async function cerrarSesion(page) {
  await page.locator('.menu-sesion-boton').click();
  await page.getByRole('group', { name: 'Sesión actual' }).getByRole('button', { name: 'Cerrar sesión' }).click();
  await page.getByRole('button', { name: 'Ingresar', exact: true }).waitFor();
}
/** Tras ingresar: el panel principal (redirección normal) o el detalle de sesión (acceso directo). */
export async function esperarSesion(page) {
  await page.getByRole('heading', { name: 'Panel principal', level: 1 }).or(page.getByRole('heading', { name: 'Usuario autenticado', exact: true })).first().waitFor();
}

/**
 * Relaciona una jornada en un campo de antecedente: se usa la referencia de diagnóstico del selector (el mismo valor que enviaría la
 * selección buscable), lo que permite también comprobar que el servidor rechaza una jornada inexistente.
 */
export async function relacionarJornada(contenedor, id) {
  const campo = contenedor.locator('details').filter({ has: contenedor.page().locator('summary', { hasText: /^Relacionar (jornada|un antecedente)/ }) }).first();
  if ((await campo.getAttribute('open')) === null) await campo.locator('summary').first().click();
  const diagnostico = campo.locator('details').filter({ has: contenedor.page().locator('summary', { hasText: 'Diagnóstico de la referencia' }) }).first();
  if ((await diagnostico.getAttribute('open')) === null) await diagnostico.locator('summary').first().click();
  await diagnostico.getByLabel('Referencia de jornada').fill(id);
}

/**
 * Elige un antecedente (reclamo, inspección…) en un campo «Relacionar …» del contenedor dado, con la selección buscable autorizada.
 * Para antecedentes dentro de una jornada (inspección, incidencia, acción) primero se fija la jornada por su referencia de diagnóstico.
 */
export async function elegirAntecedente(contenedor, etiqueta, id, jornada) {
  const pagina = contenedor.page();
  const campo = contenedor.locator('details').filter({ has: pagina.locator('summary', { hasText: new RegExp(`^Relacionar ${etiqueta.toLowerCase()}`) }) }).first();
  if ((await campo.getAttribute('open')) === null) await campo.locator('summary').first().click();
  if (jornada) {
    const diagnostico = campo.locator('details').filter({ has: pagina.locator('summary', { hasText: 'Diagnóstico de la referencia' }) }).first();
    if ((await diagnostico.getAttribute('open')) === null) await diagnostico.locator('summary').first().click();
    await diagnostico.getByLabel('Referencia de jornada').fill(jornada);
  }
  const buscable = campo.locator('details.ct-seleccion-unica').filter({ has: pagina.locator('summary', { hasText: `${etiqueta}:` }) }).last();
  await buscable.locator('input[type=radio][value]').first().waitFor({ state: 'attached' });
  if ((await buscable.getAttribute('open')) === null) await buscable.locator('summary').click();
  for (let i = 0; i < 64; i++) {
    const opcion = buscable.locator(`input[type=radio][value="${id}"]`);
    if (await opcion.count()) { await opcion.check(); return; }
    const siguiente = buscable.getByRole('button', { name: 'Siguiente', exact: true });
    if (await siguiente.isDisabled()) break;
    await siguiente.click();
  }
  throw new Error(`Antecedente no encontrado en «${etiqueta}».`);
}

/** Abre el detalle histórico (CU-29) de una jornada eligiéndola en el filtro buscable del historial. */
export async function abrirDetalleHistorico(page, jornada) {
  await page.getByRole('heading', { name: 'Historial institucional del servicio', level: 1 }).waitFor();
  const grupo = page.locator('details').filter({ has: page.locator('summary', { hasText: 'Filtrar por empresa' }) }).first();
  if ((await grupo.getAttribute('open')) === null) await grupo.locator('summary').first().click();
  await grupo.getByRole('status').filter({ hasText: 'Cargando referencias' }).waitFor({ state: 'detached' }).catch(() => undefined);
  const { seleccionarReferencia } = await import('./interfaz.mjs');
  await seleccionarReferencia(page, 'Jornada', jornada);
  const filtrada = page.waitForResponse(r => r.url().includes('/api/historial-servicio/jornadas?') && r.url().includes(`jornadaId=${jornada}`));
  await page.getByRole('button', { name: 'Buscar', exact: true }).click();
  if ((await filtrada).status() !== 200) throw new Error('El historial filtrado no respondió 200.');
  await page.waitForFunction(() => document.querySelectorAll('table tbody tr').length === 1);
  await page.locator('table tbody tr').getByRole('button', { name: 'Ver detalle' }).click();
  await page.locator(`section[aria-label="Detalle histórico de jornada"][data-jornada-id="${jornada}"]`).waitFor();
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
