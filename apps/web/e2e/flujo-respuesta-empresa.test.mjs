import { seleccionarReferencia } from './interfaz.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';

// Únicamente vía RespuestaEmpresaNavegadorIT. CU-22 (A4): atención empresarial en la interfaz real con JWT y concesión por periodo.
// Un rechazo definitivo (409) libera los datos para corregirlos con una solicitud nueva; un resultado incierto (503 o fallo de red)
// conserva la misma solicitud para reintentar; nunca hay falso éxito ni verificación municipal automática. Otro periodo no ve la acción.
test('CU-22: A4 responde (409 corregible, 503 y red reintentables) sin duplicar ni autoverificar', { timeout: 170000 }, async () => {
  assert.equal(process.env.GAMW_WEB_INTEGRACION, 'true', 'Use el aprovisionador aislado de Maven.');
  const base = new URL(process.env.GAMW_WEB_TEST_BASE);
  assert.equal(base.hostname, '127.0.0.1');
  const d = JSON.parse(process.env.GAMW_WEB_TEST_DATOS);
  assert.ok(d.operador?.startsWith('re-op-') && d.otro?.startsWith('re-opb-') && d.clave && d.accion && d.fecha);
  const browser = await chromium.launch();
  const contexto = await browser.newContext();
  const page = await contexto.newPage();
  const errores = [], cuerpos = [];
  page.on('pageerror', x => errores.push(`${x.name}: ${x.message}`));
  const ruta = `/api/empresa/correctivas/${d.accion}/respuestas`;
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
  const abrir = async () => {
    await page.getByRole('link', { name: 'Inicio', exact: true }).click();
    await page.getByRole('link', { name: 'Atender correctivas de periodos autorizados' }).click();
    await page.getByRole('heading', { name: 'Atención empresarial de acciones correctivas', exact: true }).waitFor();
  };
  const form = page.locator('form').filter({ has: page.getByRole('heading', { name: 'Comunicar atención empresarial', exact: true }) });
  const diag = async e => {
    const estado = await form.evaluate(x => ({ botones: [...x.querySelectorAll('button')].map(b => [b.textContent, b.disabled]),
      fieldset: x.querySelector('fieldset')?.disabled, obs: x.querySelector('textarea[name=observaciones]')?.value })).catch(() => 'sin formulario');
    console.log(`DIAG formulario: ${JSON.stringify(estado)} · mensajes: ${JSON.stringify(await page.locator('[role=status],[role=alert]').allTextContents())}`);
    throw e;
  };
  const boton = nombre => form.getByRole('button', { name: nombre, exact: true });
  const esperarBoton = async nombre => { try { await boton(nombre).waitFor({ timeout: 15000 }); } catch (e) { await diag(e); } };
  const completar = async texto => {
    try {
      await form.getByLabel('Fecha/hora de comunicación (Bolivia UTC−04:00)').fill(d.fecha, { timeout: 15000 });
      await form.getByLabel('Observaciones y atención realizada').fill(texto);
      await form.getByLabel('Confirmo la respuesta empresarial, sin sustituir la solicitud ni emitir una verificación municipal.').check();
    } catch (e) { await diag(e); }
  };
  try {
    // ================= Operador A4 con concesión de su periodo =================
    await ingresar(d.operador);
    await abrir();
    // Directorio único: la fila conserva la identidad exacta como atributo de datos y abre el detalle junto a la lista.
    await page.locator(`tr[data-accion="${d.accion}"]`).getByRole('button', { name: 'Abrir', exact: true }).click({ timeout: 20000 });
    await page.getByText(d.descripcionAccion, { exact: true }).waitFor();
    await page.getByText('Sin respuesta empresarial registrada.').waitFor();
    await form.waitFor();
    let modo = '409';
    await page.route(`**${ruta}`, r => modo === '409' ? r.fulfill({ status: 409, contentType: 'application/problem+json', body: '{"status":409}' })
      : modo === '503' ? r.fulfill({ status: 503, contentType: 'application/problem+json', body: '{"status":503}' })
        : modo === 'red' ? r.abort('failed') : r.continue());
    // 1) Rechazo definitivo (409): mensaje, sin éxito; el formulario queda editable y conserva lo escrito.
    await completar(`Bloqueo retirado ${d.marca}`);
    await boton('Registrar atención').click();
    await page.locator('[role=alert]').filter({ hasText: 'Actuación incompatible, ya evaluada o catálogo no habilitado.' }).waitFor();
    await esperarBoton('Registrar atención');
    assert.equal(await form.locator('fieldset').evaluate(f => f.disabled), false, 'Un rechazo definitivo no bloquea el formulario.');
    assert.equal(await form.getByLabel('Observaciones y atención realizada').inputValue(), `Bloqueo retirado ${d.marca}`, 'Sin pérdida de lo escrito.');
    assert.equal(await page.getByText('Respuesta registrada.', { exact: false }).count(), 0);
    // 2) Resultado incierto (503): datos fijados; 3) fallo de red al reintentar: sigue fijado; 4) reintento real confirma una vez.
    modo = '503';
    await form.getByLabel('Observaciones y atención realizada').fill(`Bloqueo retirado y comunicado ${d.marca}`);
    await boton('Registrar atención').click();
    await esperarBoton('Reintentar misma respuesta');
    assert.equal(await form.locator('fieldset').evaluate(f => f.disabled), true, 'Solicitud fijada ante un resultado incierto.');
    modo = 'red';
    await boton('Reintentar misma respuesta').click();
    await page.waitForFunction(() => [...document.querySelectorAll('button')].some(b => b.textContent === 'Reintentar misma respuesta' && !b.disabled));
    assert.equal(await page.getByText('Respuesta registrada.', { exact: false }).count(), 0, 'Sin falso éxito ante 503 o fallo de red.');
    modo = 'real';
    await boton('Reintentar misma respuesta').click();
    await page.getByText('Respuesta registrada. No equivale a verificación municipal.').waitFor();
    await page.getByText(`Bloqueo retirado y comunicado ${d.marca}`, { exact: true }).waitFor();
    // Autoría atribuida por el servidor a la cuenta del operador; se verifica por atributo de datos (sin UUID visible).
    await page.locator(`article[data-autor="${d.operadorId}"]`).filter({ hasText: `Bloqueo retirado y comunicado ${d.marca}` }).filter({ hasText: 'Comunicada' }).waitFor();
    assert.ok(!(await page.locator('main').innerText()).includes(d.operadorId), 'Autor sin identificador técnico visible.');
    await page.getByText('Sin verificación; la atención no se declara validada automáticamente.').waitFor();
    assert.equal(cuerpos.length, 4);
    assert.notEqual(solicitud(cuerpos[0]), solicitud(cuerpos[1]), 'Tras un rechazo definitivo se usa una solicitud nueva.');
    assert.ok(solicitud(cuerpos[1]) === solicitud(cuerpos[2]) && solicitud(cuerpos[2]) === solicitud(cuerpos[3]), 'Tras resultados inciertos se reintenta la misma solicitud.');
    await page.getByRole('link', { name: 'Inicio', exact: true }).click();
    await page.locator('.menu-sesion-boton').click(); // Con sesión, el cierre está en el menú de cuenta.
    await page.getByRole('button', { name: 'Cerrar sesión' }).click();
    await page.getByRole('button', { name: 'Ingresar', exact: true }).waitFor();

    // ================= Operador de OTRO periodo: no ve la acción =================
    await ingresar(d.otro);
    await abrir();
    await page.getByText('No hay acciones disponibles en los periodos expresamente concedidos.').waitFor();
    assert.equal(await page.locator(`option[value="${d.accion}"], input[value="${d.accion}"]`).count(), 0);

    assert.equal(cuerpos.length, 4, 'El otro operador no envía nada.');
    assert.deepEqual(errores, [], 'Sin errores de página.');
    assert.equal(await page.evaluate(() => localStorage.length + sessionStorage.length), 0);
    assert.equal((await contexto.cookies()).length, 0);
  } finally {
    await browser.close();
  }
});
