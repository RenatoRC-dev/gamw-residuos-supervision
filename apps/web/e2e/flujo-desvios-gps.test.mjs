import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { irA, esperarSinAutorizacion, estadoApi, sinEnlaceEnInicio, esComprobacionDeAcceso } from './navegacion.mjs';
import { abrirParametros } from './revisionGps.mjs';

// Únicamente vía DesviosDetencionesNavegadorIT. CU-19 (A3): separaciones respecto de la RutaVersion histórica y detenciones CANDIDATAS, con JWT y permiso
// municipal GPS_DESVIOS_REVISAR. Umbrales provisionales explícitos. Nada de esto es fraude, vehículo detenido, recolección omitida, sanción ni cumplimiento.
test('CU-19: A3 revisa separaciones y detenciones candidatas sin dictaminar; A4 queda sin acceso', { timeout: 140000 }, async () => {
  assert.equal(process.env.GAMW_WEB_INTEGRACION, 'true', 'Use el aprovisionador aislado de Maven.');
  const base = new URL(process.env.GAMW_WEB_TEST_BASE);
  assert.equal(base.hostname, '127.0.0.1');
  const d = JSON.parse(process.env.GAMW_WEB_TEST_DATOS);
  assert.ok(d.revisor?.startsWith('des-rev-') && d.operador?.startsWith('des-op-') && d.sinPermiso?.startsWith('des-sin-') && d.clave);
  const browser = await chromium.launch();
  const contexto = await browser.newContext();
  const page = await contexto.newPage();
  const errores = [];
  page.on('pageerror', x => errores.push(x.name));
  const mutaciones = [];
  // Ingreso y cierre de sesión (revocación en servidor) no son escrituras de la revisión.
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
    await page.getByRole('link', { name: 'Revisar evidencia GPS' }).click();
    await page.getByRole('heading', { name: 'Revisión técnica de evidencia GPS' }).waitFor();
    await page.locator('form.ct-formulario-revision select').first().selectOption('desvios'); // «Revisión»: único select del formulario
    await abrirParametros(page); // umbrales provisionales en sección plegable
  };
  const revisar = async jornada => {
    if (!(await page.getByLabel('Referencia de jornada').isVisible())) await page.getByText('Diagn\u00f3stico de la referencia', {exact:true}).click();
    await page.getByLabel('Referencia de jornada').fill(jornada);
    const respuesta = page.waitForResponse(r => r.url().includes('/api/revision-gps/') && r.url().includes('/desvios') && !esComprobacionDeAcceso(r.url()));
    await page.getByRole('button', { name: 'Revisar muestras recibidas' }).click();
    return (await respuesta).status();
  };
  const tipos = () => page.locator('tbody tr').evaluateAll(rs => rs.map(r => r.dataset.tipo).sort());
  try {
    await page.goto(new URL('/acceso', base).href);
    await ingresar(d.revisor);
    await abrir();
    // Umbrales provisionales explícitos de la prueba.
    for (const [etiqueta, valor] of [['Separación temporal (s)', '120'], ['Precisión reportada máxima (m)', '50'], ['Separación de ruta (m)', '100'],
      ['Radio técnico de agrupación (m)', '25'], ['Duración candidata de detención (s)', '180']]) await page.getByLabel(etiqueta).fill(valor);

    // ---- Jornada con separaciones, una detención candidata y falsos candidatos rechazados ----
    assert.equal(await revisar(d.j.principal), 200);
    await page.locator('[data-estado="REVISION_TECNICA"]').waitFor();
    await page.locator('tbody tr').first().waitFor();
    assert.deepEqual(await tipos(), d.esperados, 'Solo las señales esperadas: sin detenciones por huecos, duplicados, baja precisión, dispersión o poco tiempo.');
    for (const e of await page.locator('tbody tr').evaluateAll(rs => rs.map(r => r.dataset.estado))) assert.equal(e, 'POR_REVISAR');
    const fila = t => page.locator(`tbody tr[data-tipo="${t}"]`);
    const detencion = fila('DETENCION_CANDIDATA');
    await detencion.getByText('3 min 20 s', { exact: false }).waitFor(); // 200 s en formato legible
    // Instantes exactos como atributos de datos (la interfaz los muestra en hora de Bolivia).
    assert.equal(Date.parse(await detencion.getAttribute('data-desde')), Date.parse(d.detencion.desde));
    assert.equal(Date.parse(await detencion.getAttribute('data-hasta')), Date.parse(d.detencion.hasta));
    await detencion.getByText('no prueba camión detenido', { exact: false }).waitFor();
    await fila('DESVIO_CANDIDATO').getByText('no tramo recorrido ni incumplimiento', { exact: false }).waitFor();
    assert.equal(await fila('SEPARACION_INDETERMINADA_POR_PRECISION').count(), 2, 'Precisión reportada vuelve incierta la separación.');
    assert.equal(await page.locator('section[aria-label="Resultado técnico de revisión"]').getAttribute('data-ruta-version'), d.versionHistorica, 'Separación respecto de la RutaVersion histórica.');
    // H-08: contexto de incidencias solo con el permiso existente CORRECTIVA_CONSULTAR; este revisor no lo tiene.
    await page.getByText('Su cuenta no puede consultar incidencias: no se muestran las de esta jornada.').waitFor();
    assert.equal(await page.getByText(d.incidencia, { exact: false }).count(), 0, 'Sin permiso: la incidencia no se expone.');
    const cuerpo = (await page.locator('main').innerText()).replace(/no prueba camión detenido|no son sanciones, fraude comprobado ni cumplimiento|no tramo recorrido ni incumplimiento|no certifica integridad, presencia del camión ni cumplimiento|No son sanciones ni determinación de cumplimiento/gi, '');
    const veredicto = /fraude|vehículo detenido|camión detenido|recolección omitida|sanci|\bcumple\b|incumpl/i.exec(cuerpo);
    assert.ok(!veredicto, `Sin veredictos automáticos: «${veredicto?.[0]}» en «${cuerpo.slice(Math.max(0, (veredicto?.index ?? 0) - 80), (veredicto?.index ?? 0) + 40)}».`);

    // ---- Cero candidatos ----
    assert.equal(await revisar(d.j.sinCandidatos), 200);
    await page.locator('[data-estado="REVISION_TECNICA"]').waitFor();
    await page.getByText('Sin señales listadas bajo estos parámetros; no certifica continuidad, autenticidad ni ausencia de detenciones.').waitFor();

    // ---- Cero y una muestra: insuficiente, no «revisión parcial» ----
    for (const j of [d.j.cero, d.j.una]) {
      assert.equal(await revisar(j), 200);
      await page.locator('[data-estado="EVIDENCIA_INSUFICIENTE"]').waitFor();
    }

    // ---- Parámetro inválido: sin petición; jornada inexistente ----
    await page.getByLabel('Radio técnico de agrupación (m)').fill('0');
    let revisiones = 0;
    const contarRevision = r => { if (r.url().includes('/api/revision-gps/') && !esComprobacionDeAcceso(r.url())) revisiones++; };
    page.on('request', contarRevision);
    if (!(await page.getByLabel('Referencia de jornada').isVisible())) await page.getByText('Diagn\u00f3stico de la referencia', {exact:true}).click();
    await page.getByLabel('Referencia de jornada').fill(d.j.principal);
    await page.getByRole('button', { name: 'Revisar muestras recibidas' }).click();
    assert.equal(await page.locator('form').evaluate(f => f.checkValidity()), false);
    assert.equal(revisiones, 0, 'Umbral inválido: sin petición.');
    page.off('request', contarRevision);
    await page.getByLabel('Radio técnico de agrupación (m)').fill('25');
    assert.equal(await revisar('00000000-0000-4000-8000-0000000000ff'), 404);
    await page.getByRole('alert').filter({ hasText: /\S/ }).waitFor();
    assert.equal(await page.locator('section[aria-label="Resultado técnico de revisión"]').count(), 0);
    assert.deepEqual(mutaciones, [], 'Solo lecturas.');

    // ================= Revisor con CORRECTIVA_CONSULTAR: ve el contexto, sin asociación causal =================
    await page.getByRole('link', { name: 'Inicio', exact: true }).click();
    await page.locator('.menu-sesion-boton').click(); // Con sesión, el cierre está en el menú de cuenta.
    await page.getByRole('button', { name: 'Cerrar sesión' }).click();
    await ingresar(d.revisorContexto);
    await abrir();
    assert.equal(await revisar(d.j.principal), 200);
    const contextoIncidencias = page.getByRole('region', { name: 'Incidencias registradas de la jornada' });
    // El hecho se muestra en hora de Bolivia; el instante exacto se conserva como atributo de datos.
    const hecho = contextoIncidencias.locator('li[data-ocurrida]').filter({ hasText: 'Hecho: ' }).first();
    await hecho.waitFor();
    assert.equal(Date.parse(await hecho.getAttribute('data-ocurrida')), Date.parse(d.incidenciaOcurrida));
    await contextoIncidencias.getByText(d.incidencia, { exact: false }).waitFor();
    await contextoIncidencias.getByText('no se asocian automáticamente a las señales ni explican, justifican o excusan una separación o detención', { exact: false }).waitFor();
    assert.deepEqual(await tipos(), d.esperados, 'El contexto no modifica ni suprime señales.');
    for (const e of await page.locator('tbody tr').evaluateAll(rs => rs.map(r => r.dataset.estado))) assert.equal(e, 'POR_REVISAR');
    assert.equal(await revisar(d.j.sinCandidatos), 200);
    await page.getByRole('region', { name: 'Incidencias registradas de la jornada' }).getByText('Sin incidencias registradas para esta jornada; no se infiere ninguna causa.').waitFor();
    assert.deepEqual(mutaciones, [], 'Solo lecturas.');

    // ================= A4 y cuenta sin permiso =================
    for (const nombre of [d.operador, d.sinPermiso]) {
      await page.getByRole('link', { name: 'Inicio', exact: true }).click();
      await page.locator('.menu-sesion-boton').click(); // Con sesión, el cierre está en el menú de cuenta.
      await page.getByRole('button', { name: 'Cerrar sesión' }).click();
      const token = await ingresar(nombre);
      // UX-02: sin entrada de navegación; la URL directa muestra la página 403 sin formulario ni datos.
      assert.ok(await sinEnlaceEnInicio(page, 'Revisar evidencia GPS'), `${nombre}: sin acceso ofrecido.`);
      await irA(page, '/revision-gps');
      await esperarSinAutorizacion(page);
      assert.equal(await estadoApi(page, base, token, `/api/revision-gps/jornadas/${d.j.principal}/desvios`), 403, `${nombre} sin acceso.`);
      assert.equal(await page.locator('section[aria-label="Resultado técnico de revisión"]').count(), 0);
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
