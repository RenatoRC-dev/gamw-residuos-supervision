import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { seleccionarReferencia } from './interfaz.mjs';
import { elegirAntecedente } from './navegacion.mjs';

// Únicamente vía PuntosCriticosNavegadorIT. CU-28 (A3): registro de un candidato a punto crítico por la interfaz real con JWT, rechazo de
// coordenadas/antecedentes inválidos, reintento idempotente, 503 sin falso éxito, observaciones con historia, validación PENDING-10 cerrada
// para el validador y consulta de solo lectura. El candidato nunca se presenta como punto crítico oficial. Coordenadas sintéticas.
test('CU-28: A3 registra y observa un candidato; validación PENDING-10 cerrada; el lector consulta sin actuar', { timeout: 170000 }, async () => {
  assert.equal(process.env.GAMW_WEB_INTEGRACION, 'true', 'Use el aprovisionador aislado de Maven.');
  const base = new URL(process.env.GAMW_WEB_TEST_BASE);
  assert.equal(base.hostname, '127.0.0.1');
  const d = JSON.parse(process.env.GAMW_WEB_TEST_DATOS);
  assert.ok(d.registrador?.startsWith('pc-reg-') && d.validador?.startsWith('pc-val-') && d.lector?.startsWith('pc-lec-') && d.clave && d.reclamo && d.inspeccion);
  const browser = await chromium.launch();
  const contexto = await browser.newContext();
  const page = await contexto.newPage();
  const errores = [];
  page.on('pageerror', x => errores.push(`${x.name}: ${x.message}`));
  const registros = [], observaciones = [];
  page.on('request', r => {
    if (r.method() !== 'POST') return;
    if (r.url().endsWith('/api/puntos-criticos')) registros.push(r.postData() ?? '');
    if (/\/api\/puntos-criticos\/[0-9a-f-]{36}\/observaciones$/.test(r.url())) observaciones.push(r.postData() ?? '');
  });
  const solicitud = c => /"solicitudId":"([0-9a-f-]{36})"/.exec(c)?.[1];
  const ingresar = async nombre => {
    await page.getByLabel('Nombre de usuario', { exact: true }).fill(nombre);
    await page.getByLabel('Contraseña', { exact: true }).fill(d.clave);
    const login = page.waitForResponse(r => r.url().endsWith('/api/autenticacion/login'));
    await page.getByRole('button', { name: 'Ingresar', exact: true }).click();
    const respuesta = await login;
    assert.equal(respuesta.status(), 200);
    await page.getByRole('heading', { name: /^(Usuario autenticado|Panel principal)$/ }).first().waitFor();
    return (await respuesta.json()).tokenAcceso;
  };
  // Detalle del punto: identidad, autoría, antecedentes y coordenadas originales como atributos de datos (sin UUID visible).
  const detalle = () => page.locator('section[aria-label="Detalle del punto"][data-punto-id]');
  const elegirPunto = async id => {
    await page.locator(`input[type=radio][value="${id}"]`).waitFor({ state: 'attached', timeout: 20000 });
    await seleccionarReferencia(page, 'Punto registrado', id);
  };
  const salir = async () => {
    await page.getByRole('link', { name: 'Inicio', exact: true }).click();
    await page.locator('.menu-sesion-boton').click(); // Con sesión, el cierre está en el menú de cuenta.
    await page.getByRole('button', { name: 'Cerrar sesión' }).click();
    await page.getByRole('button', { name: 'Ingresar', exact: true }).waitFor();
  };
  const abrirPuntos = async () => {
    await page.getByRole('link', { name: 'Inicio', exact: true }).click();
    await page.getByRole('link', { name: 'Gestionar reclamos institucionales y puntos críticos' }).click();
    const pestana = page.getByRole('button', { name: 'Puntos y observaciones', exact: true });
    await pestana.waitFor();
    await pestana.click();
    await page.getByRole('heading', { name: 'Referencias críticas y candidatos municipales', exact: true }).waitFor();
  };
  const formulario = titulo => page.locator('form').filter({ has: page.getByRole('heading', { name: titulo, exact: true }) });
  const diag = async (f, e) => {
    const estado = await f.evaluate(x => ({ botones: [...x.querySelectorAll('button')].map(b => [b.textContent, b.disabled]),
      fieldset: x.querySelector('fieldset')?.disabled, alerta: x.querySelector('[role=alert]')?.textContent })).catch(() => 'sin formulario');
    const estados = await page.locator('[role=status],[role=alert]').allTextContents().catch(() => []);
    console.log(`DIAG formulario: ${JSON.stringify(estado)} · mensajes: ${JSON.stringify(estados)}`);
    throw e;
  };
  const enviar = async f => { try { await f.getByRole('button', { name: /^(Registrar|Reintentar misma solicitud)$/ }).click({ timeout: 15000 }); } catch (e) { await diag(f, e); } };
  const llenar = async (f, etiqueta, valor) => { try { await f.getByLabel(etiqueta, { exact: true }).fill(valor, { timeout: 15000 }); } catch (e) { await diag(f, e); } };
  const mensaje = async texto => {
    try { await page.locator('[role=status]').filter({ hasText: texto }).first().waitFor({ timeout: 15000 }); }
    catch (e) { console.log(`DIAG mensajes: ${JSON.stringify(await page.locator('[role=status],[role=alert]').allTextContents())}`); throw e; }
  };
  const candidato = /^Candidato sin validación municipal\s*No es referencia confirmada ni zona roja\.$/;
  const nombre = `Candidato sintético ${d.marca}`;
  // Fecha observada en hora de Bolivia (UTC-4), dos horas antes de ahora, con segundos (datetime-local step=1).
  const observada = new Date(Date.now() - 6 * 3600 * 1000).toISOString().slice(0, 19);
  try {
    // ================= Registrador municipal (consulta + registro de puntos; consulta de reclamos e inspecciones) =================
    await page.goto(new URL('/acceso', base).href);
    const tokenRegistrador = await ingresar(d.registrador);
    await abrirPuntos();
    await page.getByRole('button', { name: 'Nueva ubicación', exact: true }).click(); // registro bajo demanda
    const alta = formulario('Registrar ubicación para revisión municipal');
    await alta.waitFor();
    await page.getByText('Este registro no confirma por sí solo un punto crítico oficial; requiere actuación explícita de validación.').waitFor();
    await llenar(alta, 'Denominación', nombre);
    await llenar(alta, 'Descripción', `Acumulación observada en vía pública ${d.marca}`);
    await llenar(alta, 'Observación/sustento municipal', `Observación directa del fiscalizador ${d.marca}`);
    await llenar(alta, 'Longitud (EPSG:4326)', String(d.longitud));
    // Latitud fuera de rango: el navegador no envía la solicitud.
    await llenar(alta, 'Latitud (EPSG:4326)', '95');
    await enviar(alta);
    assert.equal(registros.length, 0, 'Coordenada fuera de EPSG:4326 no se envía.');
    await llenar(alta, 'Latitud (EPSG:4326)', String(d.latitud));
    // Reclamo inexistente: la interfaz solo ofrece reclamos autorizados; el servidor sigue rechazándolo (400) por la API.
    const directo = await page.request.post(new URL('/api/puntos-criticos', base).href, { headers: { Authorization: `Bearer ${tokenRegistrador}` },
      data: { solicitudId: crypto.randomUUID(), denominacion: `${nombre} inválido`, descripcion: 'Prueba de antecedente inexistente', longitud: d.longitud, latitud: d.latitud,
        sustentoMunicipal: 'Sustento sintético', reclamoId: '00000000-0000-4000-8000-0000000000aa', inspeccionId: null } });
    assert.equal(directo.status(), 400, 'Reclamo inexistente: rechazo definitivo del servidor.');
    // Un rechazo definitivo (400) en la interfaz deja el formulario editable y no fija la solicitud.
    await page.route('**/api/puntos-criticos', route => route.request().method() === 'POST'
      ? route.fulfill({ status: 400, contentType: 'application/problem+json', body: '{"status":400}' }) : route.continue(), { times: 1 });
    await enviar(alta);
    await alta.getByText('Revise los campos. La solicitud inválida no se confirma.').waitFor();
    assert.equal(await alta.getByRole('button', { name: 'Reintentar misma solicitud' }).count(), 0, 'Un rechazo definitivo no fija la solicitud.');
    await elegirAntecedente(alta, 'Reclamo recibido', d.reclamo);
    await elegirAntecedente(alta, 'Inspección de campo', d.inspeccion, d.jornadaInspeccion);
    // Fallo de transporte: los datos quedan fijados y el reintento reutiliza la solicitud.
    await page.route('**/api/puntos-criticos', route => route.request().method() === 'POST' ? route.abort('failed') : route.continue(), { times: 1 });
    await enviar(alta);
    await alta.getByRole('button', { name: 'Reintentar misma solicitud' }).waitFor();
    const confirmado = page.waitForResponse(r => r.url().endsWith('/api/puntos-criticos') && r.request().method() === 'POST');
    await enviar(alta);
    const creado = await confirmado;
    assert.equal(creado.status(), 200);
    const punto = (await creado.json()).punto;
    assert.equal(registros.length, 3, 'Un rechazo, un envío fallido y un reintento.');
    assert.ok(solicitud(registros[1]) && solicitud(registros[1]) === solicitud(registros[2]), 'El reintento reenvía la misma solicitud.');
    assert.notEqual(solicitud(registros[0]), solicitud(registros[1]), 'El rechazo definitivo libera la solicitud.');
    await mensaje('Registro confirmado; origen e historia conservados.');
    // Detalle: coordenadas EPSG:4326 [lon, lat], autoría, antecedentes y estado explícito de candidato.
    await page.getByRole('heading', { name: nombre, exact: true }).waitFor();
    assert.equal(await detalle().getAttribute('data-punto-id'), punto.id);
    assert.equal(await detalle().getAttribute('data-coordenadas'), `${d.longitud}, ${d.latitud}`, 'EPSG:4326 [longitud, latitud] originales.');
    assert.equal(await detalle().getAttribute('data-registrante'), d.registradorId, 'Autoría del registro.');
    assert.equal(await detalle().getAttribute('data-reclamo'), d.reclamo);
    assert.equal(await detalle().getAttribute('data-inspeccion'), d.inspeccion);
    await detalle().getByText('Reclamo asociado · inspección asociada', { exact: true }).waitFor();
    await page.getByText(candidato).waitFor();
    await page.locator('label.ct-seleccion-fila').filter({ has: page.locator(`input[value="${punto.id}"]`) }).filter({ hasText: nombre }).filter({ hasText: 'Candidato sin validación' }).waitFor({ state: 'attached' });
    const visible = await detalle().innerText();
    assert.ok(![punto.id, d.reclamo, d.inspeccion, d.registradorId].some(x => visible.includes(x)), 'Identidades solo en atributos, no visibles.');
    assert.equal(await page.getByText('Validado municipalmente').count(), 0);
    // Sin facultad de validar: no hay formulario de validación.
    assert.equal(await page.getByRole('heading', { name: 'Validar identificación municipal' }).count(), 0);

    // ---- Observación: el servidor responde 503: sin falso éxito; el reintento confirma una sola vez ----
    const obs = formulario('Agregar observación sin borrar antecedentes');
    await obs.waitFor();
    await llenar(obs, 'Fecha observada (Bolivia)', observada);
    await llenar(obs, 'Observación', `Persiste acumulación ${d.marca}`);
    await elegirAntecedente(obs, 'Reclamo recibido', d.reclamo);
    await page.route(`**/api/puntos-criticos/${punto.id}/observaciones`, route => route.fulfill({ status: 503, contentType: 'application/problem+json', body: '{"status":503}' }), { times: 1 });
    await enviar(obs);
    await mensaje('Operación no confirmada');
    assert.equal(await page.getByText(`Persiste acumulación ${d.marca}`, { exact: false }).count(), 0, 'Sin observación mostrada ante 503.');
    await obs.getByRole('button', { name: 'Reintentar misma solicitud' }).waitFor();
    await enviar(obs);
    const historia = detalle().locator('p[data-observacion]').filter({ hasText: `Persiste acumulación ${d.marca} · observada` });
    await historia.waitFor();
    assert.equal(await historia.getAttribute('data-autor'), d.registradorId, 'Autor de la observación.');
    assert.equal(await historia.getAttribute('data-reclamo'), d.reclamo, 'Reclamo relacionado.');
    assert.equal(await historia.getAttribute('data-inspeccion'), null, 'Inspección no asociada.');
    const textoHistoria = await historia.textContent();
    assert.ok(textoHistoria.includes('con reclamo') && !textoHistoria.includes('con inspección'), textoHistoria);
    assert.equal(observaciones.length, 2);
    assert.equal(solicitud(observaciones[0]), solicitud(observaciones[1]), 'El reintento tras 503 reutiliza la solicitud.');
    // Una observación con reclamo asociado no oficializa el candidato.
    await page.getByText(candidato).waitFor();
    await salir();

    // ================= Validador (consulta + validación): PENDING-10 cerrado, sin registro =================
    await ingresar(d.validador);
    await abrirPuntos();
    await elegirPunto(punto.id);
    await page.getByRole('heading', { name: nombre, exact: true }).waitFor();
    // PENDING-10: sin política aprobada no hay validación posible.
    await page.getByText('La validación requiere una política institucional aprobada; actualmente no está habilitada.').waitFor();
    await page.getByText(candidato).waitFor();
    assert.equal(await page.getByRole('heading', { name: 'Validar identificación municipal' }).count(), 0, 'Sin política no hay formulario de validación.');
    assert.equal(await page.getByRole('heading', { name: 'Registrar ubicación para revisión municipal' }).count(), 0);
    assert.equal(await page.getByRole('heading', { name: 'Agregar observación sin borrar antecedentes' }).count(), 0);
    await salir();

    // ================= Lector (solo PUNTO_CRITICO_CONSULTAR): historia completa, sin acciones =================
    await ingresar(d.lector);
    await abrirPuntos();
    await elegirPunto(punto.id);
    await page.getByRole('heading', { name: nombre, exact: true }).waitFor();
    assert.equal(await detalle().getAttribute('data-coordenadas'), `${d.longitud}, ${d.latitud}`);
    await detalle().locator('p[data-observacion]').filter({ hasText: `Persiste acumulación ${d.marca} · observada` }).waitFor();
    await page.getByText(candidato).waitFor();
    for (const titulo of ['Registrar ubicación para revisión municipal', 'Agregar observación sin borrar antecedentes', 'Validar identificación municipal'])
      assert.equal(await page.getByRole('heading', { name: titulo }).count(), 0, `El lector no ve «${titulo}».`);
    assert.equal(await page.getByText('La validación requiere una política institucional aprobada').count(), 0, 'Sin facultad de validar no se ofrece la acción.');
    const alertas = (await page.locator('[role=alert]').allTextContents()).filter(t => t.trim());
    assert.deepEqual(alertas, [], 'El lector no ve errores.');

    assert.deepEqual(errores, [], 'Sin errores de página.');
    assert.equal(await page.evaluate(() => localStorage.length + sessionStorage.length), 0);
    assert.equal((await contexto.cookies()).length, 0);
  } finally {
    await browser.close();
  }
});
