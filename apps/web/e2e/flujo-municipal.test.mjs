import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { irA, esperarSinAutorizacion, estadoApi, sinEnlaceEnInicio } from './navegacion.mjs';
import { elegirJornadaPaginada } from './paginacion.mjs';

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
    await page.getByRole('heading', { name: 'Usuario autenticado', exact: true }).waitFor();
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
    await page.getByRole('link', { name: 'Autenticarse en GAMW' }).click();
    await page.getByRole('button', { name: 'Cerrar sesión' }).click();
    await page.getByRole('button', { name: 'Ingresar', exact: true }).waitFor();
  };
  try {
    // ---------- Fiscalizador: trayectoria ----------
    await ingresar(fiscal);
    await irInicio();
    await page.getByRole('link', { name: 'Consultar trayectoria GPS de jornada' }).click();
    await elegirJornadaPaginada(page, 'Jornada autorizada', 'Más jornadas', jornada);
    await page.getByRole('region', { name: 'Evidencia de la jornada' }).waitFor();
    const filas = page.locator('section[aria-label="Evidencia de la jornada"] table tbody tr');
    await filas.nth(2).waitFor();
    assert.equal(await filas.count(), 3, 'Tres muestras recibidas (el reintento duplicado no se duplica).');
    const capturas = await filas.evaluateAll(trs => trs.map(tr => tr.children[1].textContent));
    assert.deepEqual([...capturas].sort(), capturas, 'Orden cronológico por captura, no por recepción.');
    const gps = await filas.evaluateAll(trs => trs.map(tr => tr.children[3].textContent));
    assert.deepEqual(gps, ['-10.7, 20.1', '-10.8, 20.2', '-10.9, 20.3'], 'Coordenadas originales en orden [longitud, latitud].');
    const intervalos = new Date(capturas[2]).getTime() - new Date(capturas[1]).getTime();
    assert.ok(intervalos > 200000, 'El fixture contiene un hueco temporal real entre muestras.');
    await page.getByText('Los intervalos sin muestras no acreditan recorrido.').waitFor();
    const unir = page.getByLabel('Unir muestras de esta página con trazos inferidos');
    assert.equal(await unir.isChecked(), false, 'Por defecto no se unen muestras: no se presenta recorrido continuo.');
    await unir.check();
    await page.getByText('Los segmentos discontinuos son conexiones visuales inferidas, no recorrido físico confirmado.').waitFor();
    // ---------- Fiscalizador: expediente ----------
    await page.getByRole('link', { name: 'Consultar expediente de inspección y fiscalización' }).click();
    await page.getByRole('heading', { name: 'Ejecución registrada' }).waitFor();
    await page.getByText(/^INICIO · captura/).waitFor();
    await page.getByText(/^FIN · captura/).waitFor();
    await page.getByText('GPS recibidos: 3.', { exact: false }).waitFor();
    await page.getByText('GPS recibido: evidencia técnica, no dictamen').waitFor();
    await page.getByRole('heading', { name: /Otras referencias de la jornada/ }).waitFor();
    assert.ok(await page.getByText('Acceso no permitido (se desconoce si existen)').count() >= 3, 'Sin permiso propio no se sabe si existen incidencias, acciones o reclamos.');
    // ---------- Historial CU-29 ----------
    await irInicio();
    await page.getByRole('link', { name: 'Consultar historial institucional del servicio' }).click();
    const filasHistorial = page.locator('table tbody tr');
    await page.getByRole('button', { name: 'Buscar', exact: true }).click();
    await page.waitForFunction(() => document.querySelectorAll('table tbody tr').length >= 1); // primera consulta sin filtros resuelta
    // La BD de prueba puede contener otras jornadas sintéticas: se filtra por el identificador exacto y se exige UNA sola fila.
    await page.getByLabel('Jornada (ID)').fill(jornada);
    const filtrada = page.waitForResponse(r => r.url().includes('/api/historial-servicio/jornadas?') && r.url().includes(`jornadaId=${jornada}`));
    await page.getByRole('button', { name: 'Buscar', exact: true }).click();
    assert.equal((await filtrada).status(), 200);
    await page.waitForFunction(() => document.querySelectorAll('table tbody tr').length === 1); // desaparece el resultado anterior
    assert.equal(await filasHistorial.count(), 1, 'El filtro por jornada devuelve exactamente una fila.');
    const fila = filasHistorial.filter({ hasText: 'Empresa sintética flujo municipal' });
    assert.equal(await fila.count(), 1, 'La única fila es la jornada sintética de esta prueba.');
    await fila.getByRole('button', { name: 'Ver detalle' }).click();
    await page.getByText(/identidad histórica \(ID\)/).waitFor();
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
