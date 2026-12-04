import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { irA, esperarSinAutorizacion, estadoApi, sinEnlaceEnInicio } from './navegacion.mjs';

// Únicamente vía TrayectoriaMunicipalNavegadorIT. CU-16 (A3): trayectoria GPS histórica de una jornada con JWT y permiso municipal
// TRAYECTORIA_JORNADA_CONSULTAR. Los intervalos sin muestras NO acreditan recorrido; la línea inferida está apagada por defecto.
test('CU-16: A3 consulta trayectorias (0, 1, N muestras, orden por captura, paginación, línea inferida) y A4 queda sin acceso', { timeout: 140000 }, async () => {
  assert.equal(process.env.GAMW_WEB_INTEGRACION, 'true', 'Use el aprovisionador aislado de Maven.');
  const base = new URL(process.env.GAMW_WEB_TEST_BASE);
  assert.equal(base.hostname, '127.0.0.1');
  const d = JSON.parse(process.env.GAMW_WEB_TEST_DATOS);
  assert.ok(d.municipal?.startsWith('tra-mun-') && d.operador?.startsWith('tra-op-') && d.sinPermiso?.startsWith('tra-sin-') && d.clave);
  const browser = await chromium.launch();
  const contexto = await browser.newContext();
  const page = await contexto.newPage();
  const errores = [];
  page.on('pageerror', x => errores.push(x.name));
  const mutaciones = [];
  // Ingreso y cierre de sesión (revocación en servidor) no son escrituras de la consulta.
  page.on('request', r => { if (r.method() !== 'GET' && !/\/api\/autenticacion\/(login|cierre)$/.test(r.url())) mutaciones.push(`${r.method()} ${r.url()}`); });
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
  const abrir = async () => {
    await page.getByRole('link', { name: 'Inicio', exact: true }).click();
    await page.getByRole('link', { name: 'Consultar trayectoria GPS de jornada' }).click();
    await page.getByRole('heading', { name: 'Trayectoria GPS de jornada' }).waitFor();
  };
  // BD compartida: la jornada puede no estar en la primera página. Se reabre el listado (página 0) y el ayudante espera la carga
  // y avanza con la paginación real hasta el identificador exacto.
  // La trayectoria de una jornada concreta se abre por su enlace directo (mismo que usan mapa del día, monitoreo y expediente).
  const elegir = async id => {
    await abrir();
    await irA(page, `/trayectorias?jornada=${id}`);
    await page.locator(`section[data-jornada="${id}"]`).waitFor();
  };
  const muestrasMostradas = () => page.locator('section[aria-label="Evidencia de la jornada"] dt', { hasText: /^Muestras$/ }).locator('xpath=following-sibling::dd[1]');
  const unir = page.getByLabel('Unir muestras con trazos inferidos');
  const inferidas = 'Los trazos grises punteados son conexiones visuales inferidas, no recorrido físico confirmado.';
  const filas = () => page.locator('tbody tr');
  const columna = async n => filas().evaluateAll((rs, i) => rs.map(r => r.dataset[['captura','capturado','recibido','coordenadas','precision','asignacion'][i]]), n);
  try {
    await page.goto(new URL('/acceso', base).href);
    await ingresar(d.municipal);
    await abrir();

    // ---- Cero muestras ----
    await elegir(d.j.cero);
    await page.getByText('No hay posiciones en esta consulta. No se fabrica una ubicación ni se concluye incumplimiento.').waitFor();
    assert.equal(await filas().count(), 0);
    // Vista completa (no paginada) del corte consultado.
    assert.equal(await muestrasMostradas().innerText(), 'ninguna');
    assert.equal(await page.getByRole('button', { name: 'Muestras siguientes' }).isDisabled(), true);
    // Mapa contenido (los marcadores WebGL no se afirman por DOM) y línea inferida apagada por defecto.
    const mapa = page.locator('.maplibregl-map').first();
    await mapa.waitFor();
    assert.deepEqual(await mapa.evaluate(n => [getComputedStyle(n).position, getComputedStyle(n).overflow]), ['relative', 'hidden']);
    assert.equal(await unir.isChecked(), false, 'La línea inferida está apagada por defecto.');
    assert.equal(await page.getByText('conexiones visuales inferidas', { exact: false }).count(), 0);

    // ---- Una muestra ----
    await elegir(d.j.una);
    await page.getByText('Una muestra aislada no representa un recorrido continuo.').waitFor();
    assert.equal(await filas().count(), 1);

    // ---- Varias muestras: orden por CAPTURA (no por recepción), desempate por captura_id ----
    await elegir(d.j.varias);
    await page.waitForFunction(() => document.querySelectorAll('tbody tr').length === 4);
    assert.deepEqual(await columna(0), d.orden.map(p => p.capturaId), 'Orden determinista por captura.');
    assert.deepEqual(await columna(1), d.orden.map(p => p.capturadoEn));
    assert.deepEqual(await columna(2), d.orden.map(p => p.recibidoEn), 'La recepción tardía conserva su hora real.');
    assert.deepEqual(await columna(3), d.orden.map(p => `${p.lon}, ${p.lat}`), 'Longitud, latitud.');
    assert.deepEqual(await columna(4), d.orden.map(p => String(p.precision)));
    assert.deepEqual(await columna(5), d.orden.map(() => d.asignacionVarias), 'Vínculo con la asignación original.');
    assert.ok(Date.parse(d.orden[0].recibidoEn) > Date.parse(d.orden[3].recibidoEn), 'La primera por captura fue la última recibida (sincronización tardía).');
    await page.locator(`section[data-version-ruta="${d.versionOriginal}"]`).waitFor();
    await page.getByText(/· versión 1 \(histórica de la jornada\)$/).waitFor();
    await page.getByText('Los intervalos sin muestras no acreditan recorrido.', { exact: false }).waitFor();
    // Línea inferida: solo al activarla, y rotulada.
    await unir.check();
    await page.getByText(inferidas).waitFor();
    await unir.uncheck();
    assert.equal(await page.getByText('conexiones visuales inferidas', { exact: false }).count(), 0);

    // ---- Jornada con versión posterior de ruta: cada una conserva su referencia ----
    await elegir(d.j.v2);
    await page.getByText(/· versión 2 \(histórica de la jornada\)$/).waitFor();
    await page.locator(`section[data-version-ruta="${d.versionNueva}"]`).waitFor();

    // ---- Paginación (500 + 5) con advertencia explícita de vista parcial ----
    await elegir(d.j.paginada);
    await page.waitForFunction(() => document.querySelectorAll('tbody tr').length === 500);
    // Advertencia explícita de vista parcial en el rango de muestras.
    await page.getByText('1–500 (vista paginada)', { exact: true }).waitFor();
    const primera = (await columna(0))[0];
    await page.getByRole('button', { name: 'Muestras siguientes' }).click();
    await page.waitForFunction(() => document.querySelectorAll('tbody tr').length === 5);
    await page.getByText('501–505 (vista paginada)', { exact: true }).waitFor();
    assert.ok(!(await columna(0)).includes(primera), 'Sin repetir muestras entre páginas.');
    assert.equal(await page.getByRole('button', { name: 'Muestras siguientes' }).isDisabled(), true, 'Límite de la última página.');
    await page.getByRole('button', { name: 'Muestras anteriores' }).click();
    await page.waitForFunction(() => document.querySelectorAll('tbody tr').length === 500);
    assert.equal((await columna(0))[0], primera);

    // La consulta no editó nada ni emitió hallazgos.
    assert.deepEqual(mutaciones, [], 'Solo lecturas.');
    assert.equal(await page.getByText(/\b(cumple|incumple)\b/i).count(), 0);

    // ================= A4 (periodo): sin acceso a trayectorias (D1: no se amplía) =================
    for (const nombre of [d.operador, d.sinPermiso]) {
      await page.getByRole('link', { name: 'Inicio', exact: true }).click();
      await page.locator('.menu-sesion-boton').click(); // Con sesión, el cierre está en el menú de cuenta.
      await page.getByRole('button', { name: 'Cerrar sesión' }).click();
      const token = await ingresar(nombre);
      // UX-02: sin entrada de navegación; la URL directa muestra la página 403 sin datos ni formularios.
      assert.ok(await sinEnlaceEnInicio(page, 'Consultar trayectoria GPS de jornada'), `${nombre}: sin acceso ofrecido.`);
      await irA(page, '/trayectorias');
      await esperarSinAutorizacion(page);
      assert.equal(await estadoApi(page, base, token, '/api/trayectorias/jornadas?limite=1&desplazamiento=0'), 403, `${nombre}: el servidor deniega.`);
      assert.equal(await page.locator('option[value]:not([value=""])').count(), 0, `${nombre}: sin jornadas.`);
      assert.equal(await filas().count(), 0);
      for (const id of Object.values(d.j)) assert.equal(await page.getByText(id).count(), 0);
    }
    assert.deepEqual(errores, [], 'Sin errores de página.');
    assert.equal(await page.evaluate(() => localStorage.length + sessionStorage.length), 0);
    assert.equal((await contexto.cookies()).length, 0);
  } catch (fallo) {
    console.log(`DIAG fallo: ${String(fallo?.message ?? fallo).split('\n')[0].slice(0, 300)}`);
    console.log(`DIAG url: ${page.url()}`);
    console.log(`DIAG texto: ${(await page.locator('main').innerText().catch(() => 'sin main')).replace(/\s+/g, ' ').slice(0, 700)}`);
    throw fallo;
  } finally {
    await browser.close();
  }
});
