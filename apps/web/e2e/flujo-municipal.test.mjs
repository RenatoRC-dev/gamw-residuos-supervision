import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { irA, esperarSinAutorizacion, estadoApi, sinEnlaceEnInicio } from './navegacion.mjs';
import { seleccionarReferencia } from './interfaz.mjs';

// Únicamente vía FlujoMunicipalNavegadorIT: navegador real, Vite y backend/PostgreSQL nuevos, REST real y datos sintéticos.
// El conductor (A5) ya ejecutó la jornada por la API real: INICIO, GPS desordenado con un hueco temporal, reintento duplicado y FIN.
test('Flujo municipal: trayectoria, expediente e historial con permisos separados y sin dictamen automático', { timeout: 150000 }, async () => {
  assert.equal(process.env.GAMW_WEB_INTEGRACION, 'true', 'Use el aprovisionador aislado de Maven.');
  const base = new URL(process.env.GAMW_WEB_TEST_BASE);
  assert.equal(base.hostname, '127.0.0.1');
  assert.ok(base.port && !['8080', '5173', '5433'].includes(base.port));
  const { fiscal, supervisor, clave, jornada } = {
    fiscal: process.env.GAMW_WEB_TEST_FISCAL, supervisor: process.env.GAMW_WEB_TEST_SUPERVISOR,
    clave: process.env.GAMW_WEB_TEST_PASSWORD, jornada: process.env.GAMW_WEB_TEST_JORNADA,
  };
  assert.ok(fiscal?.startsWith('flujo-') && supervisor?.startsWith('flujo-') && clave && jornada);
  const browser = await chromium.launch();
  const contexto = await browser.newContext();
  const page = await contexto.newPage();
  const errores = [];
  page.on('pageerror', e => errores.push(e.name));
  // La sesión vive solo en memoria: se navega con enlaces de la propia aplicación (sin recargar).
  const irInicio = async () => { await page.getByRole('link', { name: 'Inicio', exact: true }).click(); };
  const ingresar = async (nombre) => {
    await page.goto(new URL('/acceso', base).href);
    await page.getByLabel('Nombre de usuario', { exact: true }).fill(nombre);
    await page.getByLabel('Contraseña', { exact: true }).fill(clave);
    const respuesta = page.waitForResponse(r => r.url().endsWith('/api/autenticacion/login'));
    await page.getByRole('button', { name: 'Ingresar', exact: true }).click();
    const login = await respuesta;
    assert.equal(login.status(), 200);
    await page.getByRole('heading', { name: /^(Usuario autenticado|Panel principal)$/ }).first().waitFor();
    return (await login.json()).tokenAcceso;
  };
  // UX-02: vista sin concesión: no se ofrece en la navegación y la URL directa muestra la página 403 (servidor: 403).
  const denegada = async (token, enlace, ruta, api) => {
    assert.ok(await sinEnlaceEnInicio(page, enlace), `Sin acceso ofrecido a «${enlace}».`);
    await irA(page, ruta);
    await esperarSinAutorizacion(page);
    assert.equal(await estadoApi(page, base, token, api), 403, `El servidor deniega ${api}.`);
  };
  const salir = async () => {
    await irInicio();
    await page.locator('.menu-sesion-boton').click(); // Con sesión, el cierre está en el menú de cuenta.
    await page.getByRole('button', { name: 'Cerrar sesión' }).click();
    await page.getByRole('button', { name: 'Ingresar', exact: true }).waitFor();
  };
  try {
    // ---------- Fiscalizador: trayectoria ----------
    await ingresar(fiscal);
    await irInicio();
    await page.getByRole('link', { name: 'Consultar trayectoria GPS de jornada' }).click();
    // El Centro de monitoreo agrupa las vistas GPS en pestañas; la trayectoria de una jornada se abre por su enlace directo.
    await irA(page, `/trayectorias?jornada=${jornada}`);
    await page.locator(`section[aria-label="Evidencia de la jornada"][data-jornada="${jornada}"]`).waitFor();
    // Registro cronológico (plegable) con los valores originales como atributos de datos.
    const filas = page.locator('table.ct-tabla-evidencia tbody tr[data-captura]');
    await filas.nth(2).waitFor({ state: 'attached' });
    assert.equal(await filas.count(), 3, 'Tres muestras recibidas (el reintento duplicado no se duplica).');
    const capturas = await filas.evaluateAll(trs => trs.map(tr => tr.dataset.capturado));
    assert.deepEqual([...capturas].sort((a, b) => Date.parse(a) - Date.parse(b)), capturas, 'Orden cronológico por captura, no por recepción.');
    const gps = await filas.evaluateAll(trs => trs.map(tr => tr.dataset.coordenadas));
    assert.deepEqual(gps, ['-10.7, 20.1', '-10.8, 20.2', '-10.9, 20.3'], 'Coordenadas originales en orden [longitud, latitud].');
    const intervalos = new Date(capturas[2]).getTime() - new Date(capturas[1]).getTime();
    assert.ok(intervalos > 200000, 'El fixture contiene un hueco temporal real entre muestras.');
    await page.getByText('Los intervalos sin muestras no acreditan recorrido.', { exact: false }).waitFor();
    const unir = page.getByLabel('Unir muestras con trazos inferidos');
    assert.equal(await unir.isChecked(), false, 'Por defecto no se unen muestras: no se presenta recorrido continuo.');
    await unir.check();
    await page.getByText('Los trazos grises punteados son conexiones visuales inferidas, no recorrido físico confirmado.').waitFor();
    // ---------- Fiscalizador: expediente (pestañas) ----------
    await page.getByRole('link', { name: 'Expediente municipal' }).click();
    await page.locator(`section.ct-expediente-resumen[data-jornada-id="${jornada}"]`).getByText('Ejecución registrada', { exact: true }).waitFor();
    await page.getByText('Inicio registrado', { exact: true }).waitFor();
    // Fecha y hora programadas tal como se muestran (mismo formato que la opción del historial): sirven luego para buscarla.
    const inicioVisible = (await page.locator(`section.ct-expediente-resumen[data-jornada-id="${jornada}"] .ct-expediente-cabecera p.ct-suave`).first().innerText()).split(/ [–·] /)[0].trim();
    await page.getByText('Fin registrado', { exact: true }).waitFor();
    await page.getByText('3 muestras recibidas', { exact: true }).waitFor();
    await page.getByRole('heading', { name: 'Otros antecedentes de la jornada' }).waitFor();
    assert.ok(await page.getByText('Sin acceso', { exact: true }).count() >= 3, 'Sin permiso propio no se sabe si existen incidencias, acciones o reclamos.');
    await page.getByRole('tab', { name: /^Evidencia GPS/ }).click();
    await page.getByText('GPS recibido: evidencia técnica, no dictamen').waitFor();
    // ---------- Historial CU-29 ----------
    await irInicio();
    await page.getByRole('link', { name: 'Consultar historial institucional del servicio' }).click();
    const filasHistorial = page.locator('table tbody tr');
    await page.getByRole('button', { name: 'Buscar', exact: true }).click();
    await page.waitForFunction(() => document.querySelectorAll('table tbody tr').length >= 1); // primera consulta sin filtros resuelta
    // La BD de prueba puede contener otras jornadas sintéticas: se filtra por la jornada exacta (selección buscable del historial
    // autorizado, sin escribir identificadores) y se exige UNA sola fila.
    const grupo = page.locator('details').filter({ has: page.locator('summary', { hasText: 'Filtrar por empresa' }) }).first();
    if ((await grupo.getAttribute('open')) === null) await grupo.locator('summary').first().click();
    await grupo.getByRole('status').filter({ hasText: 'Cargando referencias' }).waitFor({ state: 'detached' }).catch(() => undefined);
    // Se acota con el buscador del selector por la empresa visible del caso; la identidad elegida sigue siendo la jornada exacta.
    await seleccionarReferencia(page, 'Jornada', { value: jornada, buscar: inicioVisible });
    const filtrada = page.waitForResponse(r => r.url().includes('/api/historial-servicio/jornadas?') && r.url().includes(`jornadaId=${jornada}`));
    await page.getByRole('button', { name: 'Buscar', exact: true }).click();
    assert.equal((await filtrada).status(), 200);
    await page.waitForFunction(() => document.querySelectorAll('table tbody tr').length === 1); // desaparece el resultado anterior
    assert.equal(await filasHistorial.count(), 1, 'El filtro por jornada devuelve exactamente una fila.');
    const fila = filasHistorial.filter({ hasText: 'Empresa sintética flujo municipal' });
    assert.equal(await fila.count(), 1, 'La única fila es la jornada sintética de esta prueba.');
    await fila.getByRole('button', { name: 'Ver detalle' }).click();
    await page.locator(`section[aria-label="Detalle histórico de jornada"][data-jornada-id="${jornada}"]`).waitFor();
    assert.ok(!(await page.locator('main').innerText()).includes(jornada), 'Identidad histórica conservada sin UUID visible.');
    await page.getByText('Con registros (3)').waitFor(); // trayectoria, con su permiso propio
    const inspecciones = page.locator('li').filter({ hasText: /^Inspecciones/ });
    assert.equal(await inspecciones.count(), 1);
    await inspecciones.getByText(/^Sin registros/).waitFor(); // inspecciones: ausencia, no incumplimiento
    // Ninguna pantalla afirma cumplimiento o incumplimiento por GPS.
    const texto = await page.locator('main').innerText();
    assert.ok(!/\b(cumple|incumple|sanción|multa)\b/i.test(texto), 'No debe emitirse un veredicto automático.');
    await salir();

    // ---------- Supervisor sin concesiones municipales: denegaciones ----------
    const token = await ingresar(supervisor);
    await denegada(token, 'Registrar inspección y fiscalizar jornada', '/fiscalizacion', '/api/fiscalizacion/jornadas?desplazamiento=0');
    assert.equal(await page.getByLabel('Jornada').count(), 0, 'Sin selector de jornadas sin permiso.');
    await denegada(token, 'Consultar historial institucional del servicio', '/historial-servicio', `/api/historial-servicio/jornadas?jornadaId=${jornada}`);
    await page.getByRole('alert').filter({ hasText: 'No tiene autorización municipal' }).waitFor();
    await denegada(token, 'Consultar trayectoria GPS de jornada', '/trayectorias', '/api/trayectorias/jornadas?limite=1&desplazamiento=0');
    assert.equal(await page.locator('section[aria-label="Evidencia de la jornada"]').count(), 0);
    assert.deepEqual(errores, [], 'Sin errores de página.');
    assert.equal(await page.evaluate(() => localStorage.length + sessionStorage.length), 0);
    assert.equal((await contexto.cookies()).length, 0);
  } finally {
    await browser.close();
  }
});
