import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { elegirJornadaPaginada } from './paginacion.mjs';
import { irA, esperarSinAutorizacion } from './navegacion.mjs';
import { abrirFormulario, desplegar } from './interfaz.mjs';

// Únicamente vía PermisosAdministracionNavegadorIT. CU-03 (A1): otorgamiento y revocación de permisos técnicos explícitos dentro de
// facultades sintéticas, con JWT real. Duplicado (409 real) y 503 simulado sin falso éxito; la sesión ya abierta de la cuenta objetivo
// gana y pierde acceso de inmediato; administrador sin facultades y lector no otorgan; cuenta administrativa protegida. Sin catálogo de roles.
test('CU-03: A1 otorga y revoca permisos explícitos; el JWT abierto refleja cada cambio; sin facultad no se delega', { timeout: 170000 }, async () => {
  assert.equal(process.env.GAMW_WEB_INTEGRACION, 'true', 'Use el aprovisionador aislado de Maven.');
  const base = new URL(process.env.GAMW_WEB_TEST_BASE);
  assert.equal(base.hostname, '127.0.0.1');
  const d = JSON.parse(process.env.GAMW_WEB_TEST_DATOS);
  assert.ok(d.admin?.startsWith('pa-admin-') && d.objetivo?.startsWith('pa-objetivo-') && d.clave && d.objetivoId && d.protegidoId
    && d.facultadReclamo && d.facultadPeriodo && d.periodoId && d.sinFacultad && d.lector);
  const browser = await chromium.launch();
  const adminCtx = await browser.newContext(), usuarioCtx = await browser.newContext();
  const page = await adminCtx.newPage(), otra = await usuarioCtx.newPage();
  const errores = [];
  for (const p of [page, otra]) p.on('pageerror', x => errores.push(`${x.name}: ${x.message}`));
  const ingresar = async (p, nombre) => {
    await p.goto(new URL('/acceso', base).href);
    await p.getByLabel('Nombre de usuario', { exact: true }).fill(nombre);
    await p.getByLabel('Contraseña', { exact: true }).fill(d.clave);
    const login = p.waitForResponse(r => r.url().endsWith('/api/autenticacion/login'));
    await p.getByRole('button', { name: 'Ingresar', exact: true }).click();
    assert.equal((await login).status(), 200);
    await p.getByRole('heading', { name: /^(Usuario autenticado|Panel principal)$/ }).first().waitFor();
  };
  const salir = async () => {
    await page.getByRole('link', { name: 'Inicio', exact: true }).click();
    await page.locator('.menu-sesion-boton').click(); // Con sesión, el cierre está en el menú de cuenta.
    await page.getByRole('button', { name: 'Cerrar sesión' }).click();
    await page.getByRole('button', { name: 'Ingresar', exact: true }).waitFor();
  };
  // Acceso efectivo de la sesión abierta de la cuenta objetivo (mismo JWT en memoria): opciones de reclamos exige RECLAMO_CONSULTAR.
  // UX-02: sin concesión la navegación no ofrece el módulo; se abre por URL interna (sin recargar) y la vista consulta al servidor
  // antes de montarse, de modo que el mismo JWT refleja otorgamientos y revocaciones durante la sesión.
  const accesoReclamos = async () => {
    await irA(otra, '/');
    await otra.getByRole('heading', { name: 'Panel principal', level: 1 }).waitFor();
    const r = otra.waitForResponse(x => x.url().includes('/api/reclamos-institucionales/opciones'));
    await irA(otra, '/reclamos');
    const estado = (await r).status();
    // Sin concesión desde el ingreso: página 403. Tras una revocación con la vista ya autorizada en esta sesión, la vista
    // puede montarse y mostrar la denegación del propio servidor; en ambos casos no se exponen datos (se verifica el 403).
    if (estado === 403) await otra.locator('[role=alert]').filter({ hasText: /\S/ }).first().waitFor();
    else await otra.getByRole('heading', { name: 'Reclamos institucionales y puntos críticos' }).waitFor();
    return estado;
  };
  const abrirCuenta = async id => {
    await page.getByRole('link', { name: 'Inicio', exact: true }).click();
    await page.getByRole('link', { name: 'Administrar usuarios y permisos institucionales' }).click();
    await elegirJornadaPaginada(page, 'Cuenta', 'Siguiente', id);
    // UX-02: el identificador técnico ya no se muestra; el detalle cargado lo conserva como atributo de datos.
    await page.locator(`[data-cuenta-id="${id}"] h2`).waitFor();
  };
  const estado = async texto => {
    try { await page.locator('[role=status]').filter({ hasText: texto }).first().waitFor({ timeout: 15000 }); }
    catch (e) { console.log(`DIAG: ${JSON.stringify(await page.locator('[role=status],[role=alert],h2,h3,article').allTextContents())}`); throw e; }
  };
  const formOtorgar = () => page.locator('form').filter({ has: page.getByRole('button', { name: 'Otorgar permiso', exact: true }) });
  const otorgar = async (facultad, motivo, historico = false) => {
    await abrirFormulario(page, formOtorgar(), 'Nuevo otorgamiento');
    await formOtorgar().locator('select').selectOption(facultad);
    if (historico) await formOtorgar().getByRole('checkbox', { name: /Autorizar explícitamente jornadas/ }).check();
    await formOtorgar().getByLabel('Motivo y fundamento').fill(motivo);
    await formOtorgar().getByRole('checkbox', { name: /Confirmo permiso y ámbito/ }).check();
    await formOtorgar().getByRole('button', { name: 'Otorgar permiso' }).click();
  };
  const concesion = texto => page.locator('article').filter({ hasText: texto });
  // Concesión por periodo: el ámbito se muestra con empresa y fechas; el periodo se identifica por atributo de datos.
  const concesionPeriodo = () => page.locator(`article[data-permiso="JORNADA_PROGRAMAR"][data-periodo="${d.periodoId}"]`);
  try {
    // ---- Cuenta objetivo con sesión abierta y sin concesiones: autenticación válida no autoriza ----
    await ingresar(otra, d.objetivo);
    assert.equal(await accesoReclamos(), 403, 'Sin concesión, el JWT válido no abre reclamos.');
    await esperarSinAutorizacion(otra);

    // ================= Administrador con facultades sintéticas =================
    await ingresar(page, d.admin);
    await abrirCuenta(d.objetivoId);
    await page.getByRole('heading', { name: 'Concesiones explícitas e historial', exact: true }).waitFor();
    await page.getByText('Catálogo institucional de roles pendiente', { exact: false }).waitFor();
    await page.getByText('Sin concesiones en esta página.').waitFor();
    // 1) Otorgamiento municipal dentro de la facultad: confirmado, auditado y efectivo en la sesión abierta.
    await otorgar(d.facultadReclamo, 'Otorgamiento sintético de consulta');
    await estado('Actuación confirmada y registrada sin eliminar historia.');
    await concesion('RECLAMO_CONSULTAR · Municipal GAMW').filter({ hasText: 'Vigente' }).waitFor();
    await desplegar(page, 'Historial administrativo');
    await page.getByText(/· PERMISO_OTORGAR · actor .* · Otorgamiento sintético de consulta/).waitFor();
    assert.equal(await accesoReclamos(), 200, 'El mismo JWT obtiene la concesión persistida.');
    // 2) Duplicado vigente: 409 real, sin segunda concesión; el formulario sigue disponible.
    await otorgar(d.facultadReclamo, 'Intento duplicado');
    await estado('Operación bloqueada: nombre/concesión existente');
    assert.equal(await concesion('RECLAMO_CONSULTAR').count(), 1);
    assert.equal(await formOtorgar().locator('fieldset').evaluate(f => f.disabled), false);
    // 3) Concesión por periodo con histórico explícito (la facultad lo permite).
    await otorgar(d.facultadPeriodo, 'Programación sintética del periodo', true);
    await estado('Actuación confirmada y registrada sin eliminar historia.');
    await concesionPeriodo().filter({ hasText: 'histórico autorizado' }).filter({ hasText: 'Vigente' }).waitFor();
    assert.ok(!(await page.locator('main').innerText()).includes(d.periodoId), 'El periodo se identifica sin UUID visible.');
    // 4) Revocación con 503 simulado: sin falso éxito; la concesión sigue vigente y efectiva.
    let fallar = true;
    await page.route(`**/api/administracion/identidad/usuarios/${d.objetivoId}/permisos/*/revocacion`, r => {
      if (fallar) { fallar = false; return r.fulfill({ status: 503, contentType: 'application/problem+json', body: '{"status":503}' }); }
      return r.continue();
    });
    const formRevocar = () => concesion('RECLAMO_CONSULTAR · Municipal GAMW').locator('form');
    // UX-02.1: la revocación se abre bajo pedido dentro de la concesión vigente.
    await concesion('RECLAMO_CONSULTAR · Municipal GAMW').getByRole('button', { name: 'Iniciar revocación' }).click();
    await formRevocar().getByLabel('Motivo de revocación').fill('Retiro sintético');
    await formRevocar().getByRole('button', { name: 'Revocar esta concesión' }).click();
    await estado('Operación no confirmada.');
    assert.equal(await page.getByText('Actuación confirmada', { exact: false }).count(), 0);
    await concesion('RECLAMO_CONSULTAR · Municipal GAMW').filter({ hasText: 'Vigente' }).waitFor();
    assert.equal(await accesoReclamos(), 200);
    // 5) Revocación real: conserva la fila con fecha de revocación; la sesión abierta pierde el acceso de inmediato.
    await formRevocar().getByRole('button', { name: 'Revocar esta concesión' }).click();
    await estado('Actuación confirmada y registrada sin eliminar historia.');
    // UX-02.1: vigentes primero; la concesión revocada se conserva (inmutable) en «Permisos revocados».
    await desplegar(page, 'Permisos revocados');
    await concesion('RECLAMO_CONSULTAR · Municipal GAMW').filter({ hasText: 'Revocado' }).waitFor();
    assert.equal(await concesion('RECLAMO_CONSULTAR').getByRole('button', { name: 'Revocar esta concesión' }).count(), 0);
    assert.equal(await concesion('RECLAMO_CONSULTAR').getByRole('button', { name: 'Iniciar revocación' }).count(), 0, 'Revocada: sin acción.');
    await page.getByText(/· PERMISO_REVOCAR · actor .* · Retiro sintético/).waitFor();
    assert.equal(await accesoReclamos(), 403, 'El JWT vigente pierde la concesión revocada.');
    // 6) Cuenta administrativa protegida: sin otorgamiento ni revocación.
    await abrirCuenta(d.protegidoId);
    await page.getByText('Cuenta administrativa protegida', { exact: false }).waitFor();
    assert.equal(await page.getByRole('button', { name: 'Otorgar permiso' }).count(), 0);
    assert.equal(await page.getByRole('button', { name: 'Revocar esta concesión' }).count(), 0);
    for (const b of ['Nuevo otorgamiento', 'Iniciar revocación'])
      assert.equal(await page.getByRole('button', { name: b }).count(), 0, `Cuenta protegida: sin «${b}».`);
    assert.ok(!/\$2[aby]\$/.test(await page.locator('main').innerText()), 'Sin hashes en pantalla.');
    await salir();

    // ================= PERMISOS_ADMINISTRAR sin facultades: ve, no delega ni revoca =================
    await ingresar(page, d.sinFacultad);
    await abrirCuenta(d.objetivoId);
    await page.getByText('Sin límites de delegación provisionados localmente', { exact: false }).waitFor();
    await concesionPeriodo().filter({ hasText: 'Vigente' }).waitFor();
    assert.equal(await page.getByRole('button', { name: 'Otorgar permiso' }).count(), 0);
    assert.equal(await page.getByRole('button', { name: 'Revocar esta concesión' }).count(), 0);
    for (const b of ['Nuevo otorgamiento', 'Iniciar revocación'])
      assert.equal(await page.getByRole('button', { name: b }).count(), 0, `Sin facultades: sin «${b}».`);
    await salir();

    // ================= Lector (solo USUARIOS_CONSULTAR): no ve concesiones ni formularios =================
    await ingresar(page, d.lector);
    await abrirCuenta(d.objetivoId);
    assert.equal(await page.getByRole('heading', { name: 'Concesiones explícitas e historial' }).count(), 0);
    for (const b of ['Otorgar permiso', 'Revocar esta concesión', 'Nuevo otorgamiento', 'Iniciar revocación'])
      assert.equal(await page.getByRole('button', { name: b }).count(), 0, `El lector no ve «${b}».`);
    await desplegar(page, 'Historial administrativo');
    await page.getByText(/· PERMISO_REVOCAR · /).waitFor();

    assert.deepEqual(errores, [], 'Sin errores de página.');
    for (const c of [adminCtx, usuarioCtx]) assert.equal((await c.cookies()).length, 0);
    assert.equal(await page.evaluate(() => localStorage.length + sessionStorage.length), 0);
  } finally {
    await browser.close();
  }
});
