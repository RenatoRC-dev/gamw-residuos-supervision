import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { irA, estadoApi, esperarSesion } from './navegacion.mjs';

// Únicamente vía MapaDiaNavegadorIT. Aceptación del espacio SIG: mapa del día multijornada (plan frente a GPS registrado), selección de
// vehículo con la persona de la ASIGNACIÓN histórica, panel principal → vistas filtradas conservando el rango, y aislamiento por empresa
// y por actor (A4 sin acceso municipal). GPS es evidencia técnica; no se afirma recolección ni cumplimiento. Solo lecturas.
test('SIG: mapa del día multijornada, responsable histórico, filtros conservados y aislamiento', { timeout: 140000 }, async () => {
  assert.equal(process.env.GAMW_WEB_INTEGRACION, 'true', 'Use el aprovisionador aislado de Maven.');
  const base = new URL(process.env.GAMW_WEB_TEST_BASE);
  assert.equal(base.hostname, '127.0.0.1');
  const d = JSON.parse(process.env.GAMW_WEB_TEST_DATOS);
  assert.ok(d.completo?.startsWith('rp-adm-') && d.operador?.startsWith('rp-op-') && d.j1 && d.j2 && d.jOtra);
  const browser = await chromium.launch();
  const contexto = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await contexto.newPage();
  const errores = [], escrituras = [];
  page.on('pageerror', x => errores.push(`${x.name}: ${x.message}`));
  page.on('request', r => { if (r.method() !== 'GET' && new URL(r.url()).pathname.startsWith('/api/') && !/\/api\/autenticacion\/(login|cierre)$/.test(new URL(r.url()).pathname)) escrituras.push(`${r.method()} ${r.url()}`); });
  const ingresar = async nombre => {
    await page.goto(new URL('/acceso', base).href);
    await page.getByLabel('Nombre de usuario', { exact: true }).fill(nombre);
    await page.getByLabel('Contraseña', { exact: true }).fill(d.clave);
    const login = page.waitForResponse(r => r.url().endsWith('/api/autenticacion/login'));
    await page.getByRole('button', { name: 'Ingresar', exact: true }).click();
    const respuesta = await login;
    assert.equal(respuesta.status(), 200);
    await esperarSesion(page);
    return (await respuesta.json()).tokenAcceso;
  };
  const panelPrincipal = async () => {
    await page.getByRole('link', { name: 'Inicio', exact: true }).click();
    await page.getByRole('heading', { name: 'Panel principal', level: 1 }).waitFor();
    const filtros = page.getByRole('form', { name: 'Filtros del resumen' });
    await filtros.getByLabel('Desde').fill('2026-03-01');
    await filtros.getByLabel('Hasta').fill('2026-03-31');
    const recuentos = page.waitForResponse(r => r.url().includes('/api/reportes-servicio/resumen') && r.url().includes('desde=2026-03-01'));
    await filtros.getByRole('button', { name: 'Aplicar' }).click();
    assert.equal((await recuentos).status(), 200);
  };
  const metrica = nombre => page.locator('.ct-metrica-enlace').filter({ hasText: nombre }).getByRole('link');
  const jornada = id => page.locator(`li[data-jornada="${id}"]`);
  const capa = c => page.locator(`li[data-capa="${c}"]`);
  const panel = () => page.getByRole('region', { name: 'Vehículo y jornada seleccionados' });
  const responsable = async () => (await panel().locator('dt', { hasText: 'Responsable asignado' }).locator('xpath=following-sibling::dd[1]').innerText()).trim();
  try {
    // ================= Municipal con consulta de jornadas, trayectorias, correctivas, fiscalización y reclamos =================
    await ingresar(d.completo);

    // ---- Panel principal → vista filtrada, conservando el rango (nunca se descarta en silencio) ----
    await panelPrincipal();
    await metrica('Servicios programados').click();
    await page.waitForURL(u => /^\/(fiscalizacion|jornadas)$/.test(new URL(u).pathname));
    const destino = new URL(page.url());
    assert.equal(destino.searchParams.get('desde'), '2026-03-01', 'Rango conservado (desde).');
    assert.equal(destino.searchParams.get('hasta'), '2026-03-31', 'Rango conservado (hasta).');
    if (destino.pathname === '/fiscalizacion') {
      const directorio = page.getByRole('region', { name: 'Directorio de jornadas' });
      assert.equal(await directorio.getByLabel('Desde').inputValue(), '2026-03-01', 'El directorio aplica el rango recibido.');
      assert.equal(await directorio.getByLabel('Hasta').inputValue(), '2026-03-31');
    }
    await panelPrincipal();
    await metrica('Posiciones GPS').click();
    await page.waitForURL(u => new URL(u).pathname === '/monitoreo/mapa-dia');
    assert.equal(new URL(page.url()).searchParams.get('fecha'), '2026-03-31', 'El mapa del día abre en el último día del rango.');
    assert.equal(await page.getByLabel('Fecha de servicio').inputValue(), '2026-03-31');
    await page.locator('.ct-sig-filtros > summary').click();
    await page.locator('.ct-sig-capas-flotante > summary').click();

    // ---- Mapa del día multijornada: dos jornadas, dos vehículos, misma empresa y período; más otra empresa ----
    const consulta = page.waitForResponse(r => r.url().includes('/api/monitoreo/mapa-dia') && r.url().includes('fecha=2026-03-10'));
    await page.getByLabel('Fecha de servicio').fill('2026-03-10');
    const respuestaDia = await consulta;
    assert.equal(respuestaDia.status(), 200);
    // La BD aislada de la regresión completa puede contener otras jornadas sintéticas de esa fecha: los conteos de capas se
    // contrastan con la respuesta autorizada del servidor y se exige que las tres jornadas del caso estén incluidas.
    const dia = await respuestaDia.json();
    const delCaso = dia.jornadas.filter(j => [d.j1, d.j2, d.jOtra].includes(j.id));
    assert.equal(delCaso.length, 3, 'Las tres jornadas del caso están en el mapa del día.');
    assert.ok(delCaso.every(j => j.gps.muestras > 1 && j.gps.ultimaPosicion), 'Cada jornada del caso tiene trayectoria y última muestra.');
    for (const id of [d.j1, d.j2, d.jOtra]) await jornada(id).waitFor();
    // Plan (versión histórica) frente a GPS registrado: cada jornada tiene ruta planificada; las de varias muestras, trayectoria.
    assert.equal(Number(await capa('planificadas').getAttribute('data-conteo')), dia.jornadas.length, 'Una ruta planificada por jornada visible.');
    assert.equal(Number(await capa('trayectorias').getAttribute('data-conteo')), dia.jornadas.filter(j => j.gps.muestras > 1).length, 'Trayectorias observadas (≥2 muestras).');
    assert.equal(Number(await capa('ultimas').getAttribute('data-conteo')), dia.jornadas.filter(j => j.gps.ultimaPosicion).length, 'Última muestra por jornada con GPS.');
    // Comparación plan/GPS: conmutador accesible.
    const comparacion = page.getByRole('radiogroup', { name: 'Comparación' });
    await comparacion.getByRole('radio', { name: 'Solo plan' }).click();
    assert.equal(await comparacion.getByRole('radio', { name: 'Solo plan' }).getAttribute('aria-checked'), 'true');
    await comparacion.getByRole('radio', { name: 'Plan y GPS' }).click();

    // ---- Aislamiento por empresa: el filtro deja solo las jornadas de la empresa elegida ----
    // (El texto de la etiqueta incluye sus opciones; se ubica el select por la etiqueta «Empresa» de los filtros.)
    await page.getByRole('search', { name: 'Filtros del mapa' }).locator('label', { hasText: /^Empresa/ }).locator('select').selectOption(d.empresa);
    await jornada(d.jOtra).waitFor({ state: 'detached' });
    for (const id of [d.j1, d.j2]) assert.equal(await jornada(id).count(), 1);
    assert.equal(Number(await capa('planificadas').getAttribute('data-conteo')), dia.jornadas.filter(j => j.empresaId === d.empresa).length,
      'Solo las jornadas de la empresa elegida.');
    assert.ok(dia.jornadas.some(j => j.empresaId !== d.empresa), 'El caso incluye al menos una jornada de otra empresa excluida por el filtro.');

    // ---- Selección de vehículo: responsable = persona de la asignación histórica de ESA jornada ----
    await jornada(d.j1).getByRole('button').click();
    await panel().getByRole('heading', { name: d.placa1 }).waitFor();
    assert.equal(await responsable(), 'Conductor sintético');
    assert.match(await panel().locator('header p').innerText(),/v1$/,'Se muestra la versión histórica de la ruta asignada.');
    await jornada(d.j2).getByRole('button').click();
    await panel().getByRole('heading', { name: d.placa2 }).waitFor();
    assert.equal(await responsable(), 'Conductora histórica B', 'Cada jornada conserva su propio responsable.');
    assert.equal(await panel().getByText('Supervisor', { exact: false }).count(), 0, 'No se infiere un supervisor.');
    // Aislar el vehículo seleccionado: queda solo su jornada visible.
    await panel().getByRole('button', { name: 'Aislar este vehículo' }).click();
    await page.locator(`li[data-jornada="${d.j1}"][data-visible="false"]`).waitFor();
    assert.equal(await page.locator(`li[data-jornada="${d.j2}"][data-visible="true"]`).count(), 1);
    assert.equal(Number(await capa('planificadas').getAttribute('data-conteo')), 1);
    const texto = await page.locator('main').innerText();
    assert.ok(!/\b(cumple|incumple|recolección confirmada)\b/i.test(texto), 'GPS no se presenta como prueba de recolección ni cumplimiento.');
    assert.ok(![d.j1, d.j2].some(id => texto.includes(id)), 'Sin identificadores técnicos visibles.');

    // ================= Operador de empresa (A4, concesión de período): sin acceso al mapa municipal =================
    await page.getByRole('link', { name: 'Inicio', exact: true }).click();
    await page.locator('.menu-sesion-boton').click();
    await page.getByRole('group', { name: 'Sesión actual' }).getByRole('button', { name: 'Cerrar sesión' }).click();
    const token = await ingresar(d.operador);
    assert.equal(await estadoApi(page, base, token, '/api/monitoreo/mapa-dia?fecha=2026-03-10'), 403, 'El servidor deniega el mapa municipal a A4.');
    await irA(page, '/monitoreo/mapa-dia?fecha=2026-03-10');
    await page.getByRole('heading', { name: 'Sin autorización para esta vista', exact: true })
      .or(page.getByRole('alert').filter({ hasText: 'no tiene autorización' })).first().waitFor();
    assert.equal(await page.locator('li[data-jornada]').count(), 0, 'Sin jornadas para A4.');

    assert.deepEqual(escrituras, [], 'Solo lecturas.');
    assert.deepEqual(errores, [], 'Sin errores de página.');
    assert.equal(await page.evaluate(() => localStorage.length + sessionStorage.length), 0);
    assert.equal((await contexto.cookies()).length, 0);
  } catch (fallo) {
    console.log(`DIAG fallo: ${String(fallo?.message ?? fallo).split('\n')[0].slice(0, 300)}`);
    console.log(`DIAG url: ${page.url()}`);
    console.log(`DIAG texto: ${(await page.locator('main').innerText().catch(() => 'sin main')).replace(/\s+/g, ' ').slice(0, 900)}`);
    throw fallo;
  } finally {
    await browser.close();
  }
});
