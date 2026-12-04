import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { irA, esperarSinAutorizacion, estadoApi, sinEnlaceEnInicio } from './navegacion.mjs';

// Únicamente vía FiscalizacionMunicipalNavegadorIT. CU-21 (A3): revisión municipal del expediente en la interfaz real con JWT: contexto
// histórico, INICIO/FIN, GPS recibido, inspección, fuentes con permiso propio, 503 sin datos inventados, PENDING-05 (revisión sin dictamen),
// lectura sin facultades de escritura y denegación a un operador de empresa (A4). Datos sintéticos.
test('CU-21: A3 revisa el expediente sin dictamen (PENDING-05); el lector no escribe; A4 no accede', { timeout: 170000 }, async () => {
  assert.equal(process.env.GAMW_WEB_INTEGRACION, 'true', 'Use el aprovisionador aislado de Maven.');
  const base = new URL(process.env.GAMW_WEB_TEST_BASE);
  assert.equal(base.hostname, '127.0.0.1');
  const d = JSON.parse(process.env.GAMW_WEB_TEST_DATOS);
  assert.ok(d.revisor?.startsWith('fm-rev-') && d.lector?.startsWith('fm-lec-') && d.operador?.startsWith('fm-op-') && d.clave && d.jornada);
  const browser = await chromium.launch();
  const contexto = await browser.newContext();
  const page = await contexto.newPage();
  const errores = [], escrituras = [];
  page.on('pageerror', x => errores.push(`${x.name}: ${x.message}`));
  page.on('request', r => { if (r.method() === 'POST' && r.url().includes('/api/fiscalizacion/')) escrituras.push(r.url()); });
  const ingresar = async nombre => {
    await page.goto(new URL('/acceso', base).href);
    await page.getByLabel('Nombre de usuario', { exact: true }).fill(nombre);
    await page.getByLabel('Contraseña', { exact: true }).fill(d.clave);
    const login = page.waitForResponse(r => r.url().endsWith('/api/autenticacion/login'));
    await page.getByRole('button', { name: 'Ingresar', exact: true }).click();
    const respuesta = await login;
    assert.equal(respuesta.status(), 200);
    await page.getByRole('heading', { name: /^(Usuario autenticado|Panel principal)$/ }).first().waitFor();
    return (await respuesta.json()).tokenAcceso;
  };
  const salir = async () => {
    await page.getByRole('link', { name: 'Inicio', exact: true }).click();
    await page.locator('.menu-sesion-boton').click(); // Con sesión, el cierre está en el menú de cuenta.
    await page.getByRole('button', { name: 'Cerrar sesión' }).click();
    await page.getByRole('button', { name: 'Ingresar', exact: true }).waitFor();
  };
  const abrirFiscalizacion = async () => {
    await page.getByRole('link', { name: 'Inicio', exact: true }).click();
    await page.getByRole('link', { name: 'Registrar inspección y fiscalizar jornada' }).click();
    await page.getByRole('heading', { name: 'Inspección y fiscalización municipal', exact: true }).waitFor();
  };
  const texto = async (t, exact = false) => {
    try { await page.getByText(t, { exact }).first().waitFor({ timeout: 15000 }); }
    catch (e) { console.log(`DIAG «${t}»: ${JSON.stringify(await page.locator('[role=status],[role=alert],h2,h3').allTextContents())}`); throw e; }
  };
  const referencia = modulo => page.locator('li').filter({ has: page.getByRole('link', { name: modulo, exact: true }) });
  // Expediente por pestañas (Resumen, Evidencia GPS, Inspecciones, Fiscalización humana). Las identidades técnicas se comprueban
  // en atributos de datos; la interfaz muestra empresa, ruta, placa, fechas y nombres legibles.
  const pestana = async nombre => {
    const t = page.getByRole('tab', { name: new RegExp(`^${nombre}`) });
    if (await t.getAttribute('aria-selected') !== 'true') await t.click();
  };
  const abrirExpediente = () => irA(page, `/fiscalizacion?jornada=${d.jornada}`);
  const expedienteCompleto = async () => {
    await pestana('Resumen');
    const resumen = page.locator(`section.ct-expediente-resumen[data-jornada-id="${d.jornada}"][data-periodo-id="${d.periodo}"]`).first();
    await resumen.locator('.antetitulo').filter({ hasText: d.empresa }).waitFor();
    await resumen.getByRole('heading', { level: 2 }).filter({ hasText: `${d.codigoRuta} v1` }).waitFor();
    await resumen.locator(`dd[data-vehiculo-id="${d.vehiculo}"]`).filter({ hasText: d.placa }).waitFor();
    await texto('Inicio registrado', true);
    await texto('Fin registrado', true);
    await texto('3 muestras recibidas', true);
    const visible = await page.locator('main').innerText();
    assert.ok(![d.jornada, d.periodo, d.vehiculo].some(id => visible.includes(id)), 'Sin identificadores técnicos visibles.');
    await pestana('Inspecciones');
    const inspeccion = page.locator(`article[data-inspeccion-id="${d.inspeccion}"][data-inspector="${d.inspector}"]`);
    await inspeccion.getByText(/^Realizada /).waitFor();
    await inspeccion.getByText(d.observacionInspeccion, { exact: true }).waitFor();
    await pestana('Evidencia GPS');
    await texto('Muestras de esta página: 3');
    await texto('GPS recibido: evidencia técnica, no dictamen', true);
    await pestana('Resumen');
  };
  try {
    // ================= A3 revisor (consulta + emisión + reclamos): sin catálogo aprobado, sin dictamen =================
    await ingresar(d.revisor);
    await abrirFiscalizacion();
    // Primera consulta del expediente con 503: no se muestran datos parciales ni inventados; luego se actualiza.
    // (En desarrollo, StrictMode repite el efecto y aborta la primera petición: se falla mientras dure la bandera, no «una vez».)
    let fallar = true;
    await page.route(`**/api/fiscalizacion/jornadas/${d.jornada}`, route => fallar
      ? route.fulfill({ status: 503, contentType: 'application/problem+json', body: '{"status":503}' }) : route.continue());
    await abrirExpediente();
    await texto('No se pudo completar la operación.');
    assert.equal(await page.locator('section.ct-expediente-resumen').count(), 0, 'Sin expediente ante 503.');
    assert.equal(await page.getByRole('heading', { name: 'Revisión sin dictamen' }).count(), 0);
    fallar = false;
    await page.getByRole('button', { name: 'Actualizar antecedentes', exact: true }).click();
    await expedienteCompleto();
    assert.equal(await page.locator('[role=alert]').filter({ hasText: /\S/ }).count(), 0, 'El error previo se limpia al recargar.');
    // Fuentes con permiso propio: reclamos contados; incidencias y acciones desconocidas (no «sin registros»).
    await referencia('Reclamos vinculados (directos o por relación)').getByText('1 registro(s)', { exact: true }).waitFor();
    for (const m of ['Incidencias operativas', 'Acciones correctivas'])
      await referencia(m).getByText('Sin acceso', { exact: true }).waitFor();
    await pestana('Fiscalización humana');
    if (d.catalogoVacio) {
      // PENDING-05 (JVM aislada de navegador, CI): puede emitir por permiso, pero sin catálogo habilitado solo hay revisión sin dictamen.
      await page.getByRole('heading', { name: 'Revisión sin dictamen', exact: true }).waitFor();
      await texto('Catálogo institucional no habilitado. Puede revisar evidencia, pero no registrar categorías inventadas ni una determinación definitiva.', true);
      assert.equal(await page.getByRole('button', { name: 'Confirmar determinación municipal' }).count(), 0);
    } else {
      // `verify` local completo: solo fixtures sintéticas de otra prueba (ya comprobado en Java que no hay catálogo oficial). No se emite.
      const opciones = (await page.getByLabel('Resultado del catálogo habilitado').locator('option').allTextContents()).slice(1);
      assert.ok(opciones.length > 0 && opciones.every(o => o.startsWith('CAT-SINT-')), `Solo fixtures sintéticas: ${JSON.stringify(opciones)}`);
      assert.ok(await page.getByRole('button', { name: 'Confirmar determinación municipal' }).isDisabled(), 'Sin confirmación explícita no se emite.');
    }
    assert.equal(await page.getByRole('heading', { name: 'Resultado humano registrado' }).count(), 0);
    await pestana('Inspecciones');
    await texto('Sin permiso de registro de inspección. La consulta no concede facultad de escritura.', true);
    await salir();

    // ================= Lector (solo FISCALIZACION_CONSULTAR): expediente completo, ninguna escritura =================
    await ingresar(d.lector);
    await abrirFiscalizacion();
    await abrirExpediente();
    await expedienteCompleto();
    for (const m of ['Incidencias operativas', 'Acciones correctivas', 'Reclamos vinculados (directos o por relación)'])
      await referencia(m).getByText('Sin acceso', { exact: true }).waitFor();
    await pestana('Fiscalización humana');
    await texto('No dispone de permiso para emitir resultados. Puede mantener una revisión sin dictamen.', true);
    await pestana('Inspecciones');
    await texto('Sin permiso de registro de inspección. La consulta no concede facultad de escritura.', true);
    assert.equal(await page.locator('form').count(), 1, 'Solo el formulario técnico de revisión GPS (permisos propios), sin inspección ni resultado.');
    assert.equal(await page.getByRole('button', { name: 'Confirmar determinación municipal' }).count(), 0);
    assert.deepEqual((await page.locator('[role=alert]').allTextContents()).filter(t => t.trim()), [], 'El lector no ve errores.');
    await salir();

    // ================= Operador de empresa (A4, concesión de su periodo): sin acceso municipal =================
    const token = await ingresar(d.operador);
    // UX-02: sin entrada de navegación; la URL directa muestra la página 403 sin selector, expediente ni formularios.
    assert.ok(await sinEnlaceEnInicio(page, 'Registrar inspección y fiscalizar jornada'), 'A4: sin acceso ofrecido.');
    await irA(page, '/fiscalizacion');
    await esperarSinAutorizacion(page);
    await page.getByRole('alert').filter({ hasText: 'No tiene autorización municipal' }).waitFor();
    assert.equal(await estadoApi(page, base, token, '/api/fiscalizacion/jornadas?desplazamiento=0'), 403, 'El servidor deniega el listado municipal.');
    assert.equal(await estadoApi(page, base, token, `/api/fiscalizacion/jornadas/${d.jornada}`), 403, 'El servidor deniega el expediente.');
    assert.equal(await page.locator(`option[value="${d.jornada}"], input[value="${d.jornada}"]`).count(), 0, 'A4 no lista jornadas municipales.');
    assert.equal(await page.getByText('Sin jornadas disponibles en esta página autorizada.').count(), 0, 'La denegación no se presenta como ausencia de jornadas.');

    assert.deepEqual(escrituras, [], 'Ninguna escritura de fiscalización desde la interfaz.');
    assert.deepEqual(errores, [], 'Sin errores de página.');
    assert.equal(await page.evaluate(() => localStorage.length + sessionStorage.length), 0);
    assert.equal((await contexto.cookies()).length, 0);
  } finally {
    await browser.close();
  }
});
