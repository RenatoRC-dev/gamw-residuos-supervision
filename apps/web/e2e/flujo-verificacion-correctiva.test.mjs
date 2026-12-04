import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { irA } from './navegacion.mjs';
import { seleccionarReferencia } from './interfaz.mjs';

// Únicamente vía VerificacionCorrectivaNavegadorIT. CU-23 (A3): verificación humana de la atención A4 en la interfaz real con JWT y categoría
// SINTÉTICA de prueba (PENDING-07). Un rechazo definitivo (409) libera los datos para corregirlos; un resultado incierto (503) conserva la misma
// solicitud para reintentar; nunca hay falso éxito. El lector y la empresa ven la cadena histórica sin poder verificar.
test('CU-23: A3 verifica la atención (409 corregible, 503 reintentable); lector y A4 consultan sin verificar', { timeout: 170000 }, async () => {
  assert.equal(process.env.GAMW_WEB_INTEGRACION, 'true', 'Use el aprovisionador aislado de Maven.');
  const base = new URL(process.env.GAMW_WEB_TEST_BASE);
  assert.equal(base.hostname, '127.0.0.1');
  const d = JSON.parse(process.env.GAMW_WEB_TEST_DATOS);
  assert.ok(d.verificador?.startsWith('vc-ver-') && d.lector?.startsWith('vc-lec-') && d.operador?.startsWith('vc-op-') && d.clave && d.accion && d.respuesta && d.categoria);
  const browser = await chromium.launch();
  const contexto = await browser.newContext();
  const page = await contexto.newPage();
  const errores = [], cuerpos = [];
  page.on('pageerror', x => errores.push(`${x.name}: ${x.message}`));
  const ruta = `/api/correctivas/acciones/${d.accion}/verificaciones`;
  page.on('request', r => { if (r.method() === 'POST' && r.url().endsWith(ruta)) cuerpos.push(r.postData() ?? ''); });
  const solicitud = c => /"solicitudId":"([0-9a-f-]{36})"/.exec(c)?.[1];
  const ingresar = async nombre => {
    await page.goto(new URL('/acceso', base).href);
    await page.getByLabel('Nombre de usuario', { exact: true }).fill(nombre);
    await page.getByLabel('Contraseña', { exact: true }).fill(d.clave);
    const login = page.waitForResponse(r => r.url().endsWith('/api/autenticacion/login'));
    await page.getByRole('button', { name: 'Ingresar', exact: true }).click();
    assert.equal((await login).status(), 200);
    await page.getByRole('heading', { name: /^(Usuario autenticado|Panel principal)$/ }).first().waitFor();
  };
  const salir = async () => {
    await page.getByRole('link', { name: 'Inicio', exact: true }).click();
    await page.locator('.menu-sesion-boton').click(); // Con sesión, el cierre está en el menú de cuenta.
    await page.getByRole('button', { name: 'Cerrar sesión' }).click();
    await page.getByRole('button', { name: 'Ingresar', exact: true }).waitFor();
  };
  const abrirMunicipal = async () => {
    await page.getByRole('link', { name: 'Inicio', exact: true }).click();
    await page.getByRole('link', { name: 'Incidencias y actuaciones correctivas' }).click();
    await page.getByRole('heading', { name: 'Incidencias y acciones correctivas', level: 1 }).waitFor();
    // El directorio filtra por fecha; el expediente de la jornada se abre por su enlace directo (mismo que usan mapas y tableros).
    await irA(page, `/correctivas?jornada=${d.jornada}`);
    await accion().waitFor();
  };
  // Las identidades técnicas se conservan como atributos de datos; la interfaz muestra fechas y nombres legibles.
  const accion = () => page.locator(`article[data-accion-id="${d.accion}"]`);
  const diag = async (f, e) => {
    const estado = await f.evaluate(x => ({ botones: [...x.querySelectorAll('button')].map(b => [b.textContent, b.disabled]),
      fieldset: x.querySelector('fieldset')?.disabled })).catch(() => 'sin formulario');
    console.log(`DIAG formulario: ${JSON.stringify(estado)} · mensajes: ${JSON.stringify(await page.locator('[role=status],[role=alert]').allTextContents())}`);
    throw e;
  };
  const cadenaVisible = async () => {
    const a = accion();
    await a.getByText(d.descripcionAccion, { exact: true }).first().waitFor(); // también figura en la línea de tiempo
    assert.equal(await a.getAttribute('data-solicitante'), d.solicitanteId, 'Solicitante conservado.');
    const atencion = a.locator(`section[data-respuesta-id="${d.respuesta}"]`);
    await atencion.getByRole('heading', { name: 'Atención empresarial', exact: true }).waitFor();
    assert.equal(await atencion.getAttribute('data-autor'), d.operadorId, 'Autor de la atención conservado.');
    await atencion.getByText(/^Comunicación /).waitFor();
    const texto = await page.locator('main').innerText();
    assert.ok(![d.accion, d.respuesta, d.operadorId, d.solicitanteId].some(id => texto.includes(id)), 'Sin identificadores técnicos visibles.');
  };
  try {
    // ================= Verificador municipal (CORRECTIVA_CONSULTAR + CORRECTIVA_VERIFICAR) =================
    await ingresar(d.verificador);
    await abrirMunicipal();
    await cadenaVisible();
    assert.equal(await accion().getByRole('heading', { name: /^Verificación humana/ }).count(), 0, 'La atención empresarial no se autoverifica.');
    const form = accion().locator('form').filter({ has: page.getByRole('heading', { name: 'Registrar verificación municipal', exact: true }) });
    await form.waitFor();
    const completar = async () => {
      try {
        await form.locator('select[name=respuesta]').selectOption(d.respuesta, { timeout: 15000 });
        await form.locator('select[name=resultado]').selectOption(d.categoria);
        await form.locator('textarea[name=observaciones]').fill(`Comprobado en visita ${d.marca}`);
        await form.getByRole('checkbox').check();
      } catch (e) { await diag(form, e); }
    };
    const enviar = async () => { try { await form.getByRole('button', { name: /^(Registrar verificación|Reintentar misma verificación)$/ }).click({ timeout: 15000 }); } catch (e) { await diag(form, e); } };
    let modo = '409';
    await page.route(`**${ruta}`, r => modo === '409' ? r.fulfill({ status: 409, contentType: 'application/problem+json', body: '{"status":409}' })
      : modo === '503' ? r.fulfill({ status: 503, contentType: 'application/problem+json', body: '{"status":503}' }) : r.continue());
    // 1) Rechazo definitivo (409): mensaje, sin éxito, y el formulario queda editable con una solicitud nueva.
    await completar();
    await enviar();
    await page.locator('[role=alert]').filter({ hasText: 'Actuación incompatible, ya evaluada o catálogo no habilitado.' }).waitFor();
    assert.equal(await page.getByText('Registro confirmado por el servidor', { exact: false }).count(), 0);
    try { await form.getByRole('button', { name: 'Registrar verificación', exact: true }).waitFor({ timeout: 15000 }); } catch (e) { await diag(form, e); }
    assert.equal(await form.locator('fieldset').evaluate(f => f.disabled), false, 'Un rechazo definitivo no bloquea el formulario.');
    // 2) Resultado incierto (503): datos fijados y «Reintentar misma verificación».
    modo = '503';
    await completar();
    await enviar();
    try { await form.getByRole('button', { name: 'Reintentar misma verificación', exact: true }).waitFor({ timeout: 15000 }); } catch (e) { await diag(form, e); }
    assert.equal(await page.getByText('Registro confirmado por el servidor', { exact: false }).count(), 0, 'Sin falso éxito ante 503.');
    // 3) Reintento real: la misma solicitud se confirma una sola vez.
    modo = 'real';
    await enviar();
    await page.getByText('Registro confirmado por el servidor; historial anterior conservado.').waitFor();
    const verif = accion().locator('section').filter({ has: page.getByRole('heading', { name: `Verificación humana: ${d.nombreCategoria}`, exact: true }) });
    await verif.waitFor();
    assert.equal(await verif.getAttribute('data-respuesta-evaluada'), d.respuesta, 'La verificación evalúa la atención elegida.');
    assert.equal(await verif.getAttribute('data-autor'), d.verificadorId, 'Autor municipal de la verificación.');
    await verif.getByText(`Comprobado en visita ${d.marca}`, { exact: true }).waitFor();
    assert.equal(cuerpos.length, 3);
    assert.notEqual(solicitud(cuerpos[0]), solicitud(cuerpos[1]), 'Tras un rechazo definitivo se genera una solicitud nueva.');
    assert.equal(solicitud(cuerpos[1]), solicitud(cuerpos[2]), 'Tras un resultado incierto se reintenta la misma solicitud.');
    assert.equal(await accion().locator('form').count(), 0, 'Atención ya evaluada: no se ofrece otra verificación.');
    await salir();

    // ================= Lector (solo CORRECTIVA_CONSULTAR) =================
    await ingresar(d.lector);
    await abrirMunicipal();
    await cadenaVisible();
    await accion().getByRole('heading', { name: `Verificación humana: ${d.nombreCategoria}`, exact: true }).waitFor();
    assert.equal(await page.locator('form').filter({ has: page.getByRole('heading', { name: 'Registrar verificación municipal' }) }).count(), 0);
    assert.deepEqual((await page.locator('[role=alert]').allTextContents()).filter(t => t.trim()), [], 'El lector no ve errores.');
    await salir();

    // ================= Operador de empresa (A4, concesión de su periodo) =================
    await ingresar(d.operador);
    await page.getByRole('link', { name: 'Inicio', exact: true }).click();
    await page.getByRole('link', { name: 'Atender correctivas de periodos autorizados' }).click();
    await page.locator(`tr[data-accion="${d.accion}"]`).getByRole('button', { name: 'Abrir', exact: true }).click({ timeout: 20000 });
    await page.getByRole('heading', { name: 'Verificaciones municipales registradas', exact: true }).waitFor();
    await page.locator(`article[data-respuesta-evaluada="${d.respuesta}"][data-autor="${d.verificadorId}"]`).waitFor();
    assert.equal(await page.getByRole('button', { name: /Registrar verificación/ }).count(), 0, 'La empresa no verifica.');

    assert.equal(cuerpos.length, 3, 'Ni el lector ni la empresa envían verificaciones.');
    assert.deepEqual(errores, [], 'Sin errores de página.');
    assert.equal(await page.evaluate(() => localStorage.length + sessionStorage.length), 0);
    assert.equal((await contexto.cookies()).length, 0);
  } finally {
    await browser.close();
  }
});
