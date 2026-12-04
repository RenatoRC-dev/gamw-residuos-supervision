import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { elegirJornadaPaginada } from './paginacion.mjs';
import { abrirFormulario, desplegar } from './interfaz.mjs';
import { irA } from './navegacion.mjs';

// Únicamente vía AdministracionCuentasNavegadorIT. CU-02 (A1): administración de una cuenta en la interfaz real con JWT. Nombre duplicado
// (409) y 503 sin falso éxito ni cambio; cambio de nombre confirmado y auditado; desactivación que invalida la sesión abierta de la cuenta
// en otro navegador; reactivación bloqueada; lector sin formularios; ninguna credencial visible. Provisión deshabilitada. Datos sintéticos.
test('CU-02: A1 renombra y desactiva una cuenta; la sesión abierta pierde acceso; el lector no administra', { timeout: 170000 }, async () => {
  assert.equal(process.env.GAMW_WEB_INTEGRACION, 'true', 'Use el aprovisionador aislado de Maven.');
  const base = new URL(process.env.GAMW_WEB_TEST_BASE);
  assert.equal(base.hostname, '127.0.0.1');
  const d = JSON.parse(process.env.GAMW_WEB_TEST_DATOS);
  assert.ok(d.gestor?.startsWith('ad-gestor-') && d.lector?.startsWith('ad-lector-') && d.objetivo?.startsWith('ad-objetivo-') && d.clave && d.objetivoId && d.duplicado && d.nuevo);
  const browser = await chromium.launch();
  const admin = await browser.newContext(), usuarioCtx = await browser.newContext();
  const page = await admin.newPage(), otra = await usuarioCtx.newPage();
  const errores = [];
  for (const p of [page, otra]) p.on('pageerror', x => errores.push(`${x.name}: ${x.message}`));
  const ingresar = async (p, nombre, esperado = 200) => {
    await p.goto(new URL('/acceso', base).href);
    await p.getByLabel('Nombre de usuario', { exact: true }).fill(nombre);
    await p.getByLabel('Contraseña', { exact: true }).fill(d.clave);
    const login = p.waitForResponse(r => r.url().endsWith('/api/autenticacion/login'));
    await p.getByRole('button', { name: 'Ingresar', exact: true }).click();
    assert.equal((await login).status(), esperado);
    if (esperado === 200) await p.getByRole('heading', { name: /^(Usuario autenticado|Panel principal)$/ }).first().waitFor();
  };
  const salir = async () => {
    await page.getByRole('link', { name: 'Inicio', exact: true }).click();
    await page.locator('.menu-sesion-boton').click(); // Con sesión, el cierre está en el menú de cuenta.
    await page.getByRole('button', { name: 'Cerrar sesión' }).click();
    await page.getByRole('button', { name: 'Ingresar', exact: true }).waitFor();
  };
  const abrirCuenta = async () => {
    await page.getByRole('link', { name: 'Inicio', exact: true }).click();
    await page.getByRole('link', { name: 'Administrar usuarios y permisos institucionales' }).click();
    await elegirJornadaPaginada(page, 'Cuenta', 'Siguiente', d.objetivoId);
    // UX-02: el identificador técnico ya no se muestra; el detalle cargado lo conserva como atributo de datos.
    await page.locator(`[data-cuenta-id="${d.objetivoId}"] h2`).waitFor();
  };
  const estado = async texto => {
    try { await page.locator('[role=status]').filter({ hasText: texto }).first().waitFor({ timeout: 15000 }); }
    catch (e) { console.log(`DIAG: ${JSON.stringify(await page.locator('[role=status],[role=alert],h2').allTextContents())}`); throw e; }
  };
  const formNombre = () => page.locator('form').filter({ has: page.getByRole('button', { name: 'Actualizar nombre', exact: true }) });
  // UX-02.1: acciones de cuenta bajo pedido; el historial administrativo es una sección plegable.
  const abrirNombre = () => abrirFormulario(page, formNombre(), 'Cambiar nombre de acceso');
  try {
    // ---- La cuenta objetivo abre su propia sesión en otro navegador ----
    await ingresar(otra, d.objetivo);
    await otra.getByRole('link', { name: 'Inicio', exact: true }).click();
    const reclamosOk = otra.waitForResponse(r => r.url().includes('/api/reclamos-institucionales/opciones'));
    await otra.getByRole('link', { name: 'Gestionar reclamos institucionales y puntos críticos' }).click();
    assert.equal((await reclamosOk).status(), 200, 'La cuenta activa usa su JWT.');

    // ================= Gestor (USUARIOS_CONSULTAR + USUARIOS_GESTIONAR) =================
    await ingresar(page, d.gestor);
    await abrirCuenta();
    await page.getByRole('heading', { name: `${d.objetivo} · Activa`, exact: true }).waitFor();
    await page.getByText('No se muestran contraseñas ni hashes.', { exact: false }).waitFor();
    await page.getByText('Creación bloqueada hasta habilitar explícitamente el procedimiento de provisión/entrega de credenciales.').waitFor();
    // 1) Nombre duplicado: 409 real; sin cambio; el formulario sigue editable.
    await abrirNombre();
    await formNombre().getByLabel('Nombre de acceso').fill(d.duplicado);
    await formNombre().getByLabel('Motivo').fill('Intento duplicado');
    await formNombre().getByRole('button', { name: 'Actualizar nombre' }).click();
    await estado('Operación bloqueada: nombre/concesión existente');
    await page.getByRole('heading', { name: `${d.objetivo} · Activa`, exact: true }).waitFor();
    assert.equal(await formNombre().locator('fieldset').evaluate(f => f.disabled), false);
    // 2) 503 simulado: sin falso éxito ni cambio.
    await page.route(`**/api/administracion/identidad/usuarios/${d.objetivoId}`, r => r.request().method() === 'PUT'
      ? r.fulfill({ status: 503, contentType: 'application/problem+json', body: '{"status":503}' }) : r.continue(), { times: 1 });
    await formNombre().getByLabel('Nombre de acceso').fill(d.nuevo);
    await formNombre().getByLabel('Motivo').fill('Corrección administrativa sintética');
    await formNombre().getByRole('button', { name: 'Actualizar nombre' }).click();
    await estado('Operación no confirmada.');
    assert.equal(await page.getByText('Actuación confirmada', { exact: false }).count(), 0);
    await page.getByRole('heading', { name: `${d.objetivo} · Activa`, exact: true }).waitFor();
    // 3) Reintento real: nombre actualizado y auditado.
    await formNombre().getByRole('button', { name: 'Actualizar nombre' }).click();
    await estado('Actuación confirmada y registrada sin eliminar historia.');
    await page.getByRole('heading', { name: `${d.nuevo} · Activa`, exact: true }).waitFor();
    await desplegar(page, 'Historial administrativo');
    await page.getByText(/· CUENTA_ACTUALIZAR · actor .* · Corrección administrativa sintética/).waitFor();
    // 4) Desactivación: estado inactivo, reactivación bloqueada, historia conservada.
    const formBaja = page.locator('form').filter({ has: page.getByRole('button', { name: 'Desactivar cuenta', exact: true }) });
    await abrirFormulario(page, formBaja, 'Iniciar desactivación');
    await formBaja.getByLabel('Motivo de desactivación').fill('Baja administrativa sintética');
    await formBaja.getByRole('checkbox').check();
    await formBaja.getByRole('button', { name: 'Desactivar cuenta' }).click();
    await page.getByRole('heading', { name: `${d.nuevo} · Inactiva`, exact: true }).waitFor();
    await page.getByText('La reactivación no está disponible. Solicite la revisión de la cuenta a la administración.').waitFor();
    assert.equal(await page.getByRole('button', { name: 'Desactivar cuenta' }).count(), 0);
    assert.equal(await page.getByRole('button', { name: 'Iniciar desactivación' }).count(), 0, 'Inactiva: sin acción de baja.');
    await page.getByText(/· CUENTA_DESACTIVAR · actor .* · Baja administrativa sintética/).waitFor();
    await page.getByText(/· CUENTA_ACTUALIZAR · /).waitFor();
    assert.ok(!/\$2[aby]\$/.test(await page.locator('main').innerText()), 'Sin hashes en pantalla.');
    assert.ok(!(await page.locator('main').innerText()).includes(d.objetivoId), 'Sin identificador técnico visible.');
    await salir();

    // ---- La sesión ya abierta de la cuenta desactivada pierde acceso; el nuevo ingreso se rechaza ----
    // Se vuelve a abrir la vista por URL interna (el panel principal también consultaría y cerraría la sesión con su propio 401).
    await irA(otra, '/acceso');
    const denegado = otra.waitForResponse(r => r.url().includes('/api/reclamos-institucionales/opciones'));
    await irA(otra, '/reclamos');
    assert.equal((await denegado).status(), 401, 'El JWT emitido antes de la desactivación ya no sirve.');
    await ingresar(otra, d.nuevo, 401);

    // ================= Lector (solo USUARIOS_CONSULTAR) =================
    await ingresar(page, d.lector);
    await abrirCuenta();
    await page.getByRole('heading', { name: `${d.nuevo} · Inactiva`, exact: true }).waitFor();
    for (const b of ['Actualizar nombre', 'Desactivar cuenta', 'Crear cuenta', 'Cambiar nombre de acceso', 'Iniciar desactivación'])
      assert.equal(await page.getByRole('button', { name: b }).count(), 0, `El lector no ve «${b}».`);
    await desplegar(page, 'Historial administrativo');
    await page.getByText(/· CUENTA_DESACTIVAR · /).waitFor();

    assert.deepEqual(errores, [], 'Sin errores de página.');
    for (const c of [admin, usuarioCtx]) assert.equal((await c.cookies()).length, 0);
    assert.equal(await page.evaluate(() => localStorage.length + sessionStorage.length), 0);
  } finally {
    await browser.close();
  }
});
