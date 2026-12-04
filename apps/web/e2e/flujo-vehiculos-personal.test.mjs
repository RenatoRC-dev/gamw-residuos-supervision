import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { abrirFormulario, pestana } from './interfaz.mjs';

// Únicamente vía VehiculosPersonalNavegadorIT. CU-06 (vehículos) y CU-07 (responsables operativos) por la interfaz real con JWT y
// permisos municipales explícitos (A1). Sin catálogos, políticas de solapamiento ni cuentas móviles inventadas; D1 pendiente.
test('CU-06/CU-07: A1 gestiona vehículos, personas y vínculos históricos; el lector no modifica', { timeout: 170000 }, async () => {
  assert.equal(process.env.GAMW_WEB_INTEGRACION, 'true', 'Use el aprovisionador aislado de Maven.');
  const base = new URL(process.env.GAMW_WEB_TEST_BASE);
  assert.equal(base.hostname, '127.0.0.1');
  const d = JSON.parse(process.env.GAMW_WEB_TEST_DATOS);
  assert.ok(d.admin?.startsWith('vp-adm-') && d.lector?.startsWith('vp-lec-') && d.clave);
  const browser = await chromium.launch();
  const contexto = await browser.newContext();
  const page = await contexto.newPage();
  const errores = [];
  page.on('pageerror', x => errores.push(x.name));
  const escrituras = [];
  page.on('request', r => { if (r.method() !== 'GET' && r.url().includes('/api/') && !r.url().includes('/autenticacion/')) escrituras.push(`${r.method()} ${new URL(r.url()).pathname}`); });
  const ingresar = async nombre => {
    await page.getByLabel('Nombre de usuario', { exact: true }).fill(nombre);
    await page.getByLabel('Contraseña', { exact: true }).fill(d.clave);
    const login = page.waitForResponse(r => r.url().endsWith('/api/autenticacion/login'));
    await page.getByRole('button', { name: 'Ingresar', exact: true }).click();
    assert.equal((await login).status(), 200);
    await page.getByRole('heading', { name: /^(Usuario autenticado|Panel principal)$/ }).first().waitFor();
    return (await (await login).json()).tokenAcceso;
  };
  const abrir = async () => {
    await page.getByRole('link', { name: 'Inicio', exact: true }).click();
    await page.getByRole('link', { name: 'Gestionar empresas, periodos y personal' }).click();
    await page.getByRole('heading', { name: 'Registro de operadores' }).waitFor();
    await page.getByRole('status').filter({ hasText: 'Cargando…' }).waitFor({ state: 'detached' });
  };
  const salir = async () => {
    await page.getByRole('link', { name: 'Inicio', exact: true }).click();
    await page.locator('.menu-sesion-boton').click(); // Con sesión, el cierre está en el menú de cuenta.
    await page.getByRole('button', { name: 'Cerrar sesión' }).click();
    await page.getByRole('button', { name: 'Ingresar', exact: true }).waitFor();
  };
  const fila = razon => page.locator('section[aria-labelledby="empresas-titulo"] tbody tr').filter({ has: page.getByRole('cell', { name: razon, exact: true }) });
  const seleccionar = async razon => {
    await fila(razon).getByRole('button', { name: 'Seleccionar empresa' }).click();
    await page.getByRole('heading', { name: `Empresa seleccionada: ${razon}` }).waitFor();
    await page.getByRole('status').filter({ hasText: 'Consultando registro vehicular…' }).waitFor({ state: 'detached' });
  };
  const alerta = () => page.locator('main > p[role="alert"]');
  // Personal (UI vigente): directorio por empresa; alta de identidad e incorporación orientada por período en diálogos.
  const formPersona = () => page.getByRole('form', { name: 'Datos de persona' });
  const formIncorporacion = () => page.getByRole('form', { name: 'Datos de incorporación' });
  const dialogo = () => page.locator('dialog[open]');
  const cerrarDialogo = async () => { await dialogo().getByRole('button', { name: 'Cerrar confirmación' }).click(); await dialogo().waitFor({ state: 'detached' }); };
  const personal = () => page.getByRole('table', { name: 'Directorio de personal' }).locator('tbody tr');
  const segmento = (nombre, inicio, fin) => personal().filter({ hasText: nombre }).filter({ hasText: `${inicio} — ${fin}` });
  const incorporar = async (inicio, funcion, justificacion) => {
    const f = formIncorporacion();
    await f.waitFor();
    await f.getByLabel('Período de servicio').selectOption({ index: 1 }); // propone las fechas del período
    await f.getByLabel('Inicio del vínculo').fill(inicio);
    await f.getByLabel('Justificación').fill(justificacion);
    if (funcion) await f.getByLabel(funcion, { exact: true }).check();
    await f.getByRole('button', { name: 'Incorporar persona' }).click();
  };
  const usarPersonaExistente = async nombre => {
    await page.getByRole('button', { name: 'Incorporar persona', exact: true }).click();
    await dialogo().getByLabel('Buscar persona existente').fill(nombre);
    await dialogo().locator('li').filter({ hasText: nombre }).getByRole('button', { name: 'Usar persona' }).click();
  };
  const seccionVehiculos = () => page.locator('section[aria-labelledby="vehiculos-titulo"]');
  const alertaVehicular = () => seccionVehiculos().locator('p[role="alert"]');
  const formVehiculo = () => page.getByRole('form', { name: 'Datos de vehículo' });
  const formVinculoVehicular = () => page.getByRole('form', { name: 'Vínculo vehicular' });
  const vinculosVehiculares = () => seccionVehiculos().locator('li');
  const listo = () => page.getByRole('status').filter({ hasText: 'Guardando…' }).waitFor({ state: 'detached' });
  // UX-02.1: formularios bajo pedido y pestañas de la empresa seleccionada (Personal, Vehículos).
  const abrirVehiculo = async () => { await pestana(page, 'Vehículos'); await abrirFormulario(page, formVehiculo(), 'Registrar vehículo'); };
  const abrirVinculoVehicular = async () => { await pestana(page, 'Vehículos'); await abrirFormulario(page, formVinculoVehicular(), 'Vincular un vehículo'); };
  const listoVehicular = () => page.getByRole('status').filter({ hasText: 'Consultando registro vehicular…' }).waitFor({ state: 'detached' });
  try {
    // ================= A1 con PERSONAS_*, VEHICULOS_* y EMPRESAS_CONSULTAR =================
    await page.goto(new URL('/acceso', base).href);
    await ingresar(d.admin);
    await abrir();
    await fila(d.empresaA).waitFor();

    // ---- CU-07: identidad registrada sin cuenta de acceso (CA-07-01; comprobado también en BD) y CI único (E1) ----
    await seleccionar(d.empresaA);
    await pestana(page, 'Personal');
    await page.getByRole('button', { name: 'Nueva persona', exact: true }).click();
    await formPersona().getByLabel(/^Documento de identidad/).fill(d.ci);
    await formPersona().getByLabel(/^Nombres/).fill(d.nombres);
    await formPersona().getByLabel('Justificación del registro').fill('Alta sintética de identidad');
    await formPersona().getByRole('button', { name: 'Crear persona' }).click();
    // Tras registrar la identidad, el mismo diálogo continúa con el vínculo y la función (CA-07-02/03).
    await formIncorporacion().waitFor();
    const antesSinFuncion = escrituras.length;
    await incorporar('2026-01-01', null, 'Incorporación sintética');
    await dialogo().getByText('Seleccione al menos una función operativa.').waitFor();
    assert.equal(escrituras.length, antesSinFuncion, 'Sin funciones: no se envía la petición.');
    await formIncorporacion().getByLabel('Conductor', { exact: true }).check();
    await formIncorporacion().getByRole('button', { name: 'Incorporar persona' }).click();
    await segmento(d.nombres, '2026-01-01', '2026-12-31').filter({ hasText: 'Conductor' }).filter({ hasText: 'Activo' }).waitFor();
    // E1: CI repetido → rechazo, sin segunda identidad.
    await page.getByRole('button', { name: 'Nueva persona', exact: true }).click();
    await formPersona().getByLabel(/^Documento de identidad/).fill(d.ci);
    await formPersona().getByLabel(/^Nombres/).fill('Duplicado sintético');
    await formPersona().getByLabel('Justificación del registro').fill('Intento duplicado');
    await formPersona().getByRole('button', { name: 'Crear persona' }).click();
    await dialogo().getByText('El registro ya existe o cambió. Revise los datos antes de reintentar.').waitFor();
    await cerrarDialogo();
    assert.equal(await personal().filter({ hasText: 'Duplicado sintético' }).count(), 0, 'CI repetido: sin segunda identidad.');

    // ---- CU-07 FA-01 / CA-07-05: cambio de función = cerrar el segmento y crear otro ----
    await segmento(d.nombres, '2026-01-01', '2026-12-31').getByRole('button', { name: 'Editar vínculo' }).click();
    await dialogo().getByText(`${d.nombres} · Conductor`).waitFor();
    await dialogo().getByLabel('Fin del vínculo').fill('2026-03-31');
    await dialogo().getByLabel('Vínculo activo').uncheck();
    await dialogo().getByRole('button', { name: 'Guardar vínculo' }).click();
    await segmento(d.nombres, '2026-01-01', '2026-03-31').filter({ hasText: 'Inactivo' }).filter({ hasText: 'Conductor' }).waitFor();
    await usarPersonaExistente(d.nombres);
    await incorporar('2026-04-01', 'Supervisor de empresa', 'Nuevo segmento con otra función');
    await segmento(d.nombres, '2026-04-01', '2026-12-31').filter({ hasText: 'Supervisor de empresa' }).filter({ hasText: 'Activo' }).waitFor();
    assert.equal(await personal().filter({ hasText: d.nombres }).count(), 2, 'Se conserva el segmento anterior.');

    // ---- CU-07 E5 / CA-07-08: el cierre no deja fuera una jornada ya asignada con el vínculo ----
    const asignado = personal().filter({ hasText: d.nombreAsignado });
    await asignado.getByRole('button', { name: 'Editar vínculo' }).click();
    await dialogo().getByLabel('Fin del vínculo').fill('2026-03-31');
    await dialogo().getByRole('button', { name: 'Guardar vínculo' }).click();
    await dialogo().getByRole('alert').filter({ hasText: /\S/ }).first().waitFor(); // rechazo del servidor, sin cierre
    await cerrarDialogo();
    await asignado.filter({ hasText: '2026-01-01 — Sin cierre' }).filter({ hasText: 'Activo' }).waitFor();

    // ---- CU-06: vehículo independiente con placa única (CA-06-01, E1) y vínculo histórico (CA-06-03) ----
    await abrirVehiculo();
    await formVehiculo().getByLabel('Placa').fill(d.placa);
    await formVehiculo().getByRole('button', { name: 'Crear vehículo' }).click();
    await listoVehicular();
    await seccionVehiculos().getByRole('status').filter({ hasText: 'Cambios vehiculares guardados.' }).waitFor();
    // Tras registrar el vehículo se ofrece directamente su vínculo con la empresa.
    await formVinculoVehicular().waitFor();
    await abrirVehiculo();
    await formVehiculo().getByLabel('Placa').fill(d.placa);
    await formVehiculo().getByRole('button', { name: 'Crear vehículo' }).click();
    await alertaVehicular().filter({ hasText: 'ya existe' }).waitFor();
    await formVinculoVehicular().getByLabel('Vehículo del vínculo').selectOption({ label: d.placa });
    await formVinculoVehicular().getByLabel('Inicio del vínculo vehicular').fill('2026-01-01');
    await formVinculoVehicular().getByRole('button', { name: 'Vincular vehículo' }).click();
    await vinculosVehiculares().filter({ hasText: `${d.placa} · 2026-01-01 — Sin cierre · Activo` }).waitFor();
    // FA-02 / CA-06-04: cierre del vínculo.
    await vinculosVehiculares().filter({ hasText: `${d.placa} · 2026-01-01` }).getByRole('button', { name: 'Editar cierre vehicular' }).click();
    await formVinculoVehicular().getByLabel('Fin del vínculo vehicular').fill('2026-03-31');
    await formVinculoVehicular().getByLabel('Vínculo vehicular activo').uncheck();
    await formVinculoVehicular().getByRole('button', { name: 'Guardar cierre vehicular' }).click();
    await vinculosVehiculares().filter({ hasText: `${d.placa} · 2026-01-01 — 2026-03-31 · Inactivo` }).waitFor();
    // E4: cierre incompatible con una jornada ya asignada con el vínculo.
    await vinculosVehiculares().filter({ hasText: `${d.placaAsignada} · ` }).getByRole('button', { name: 'Editar cierre vehicular' }).click();
    await formVinculoVehicular().getByLabel('Fin del vínculo vehicular').fill('2026-03-31');
    await formVinculoVehicular().getByRole('button', { name: 'Guardar cierre vehicular' }).click();
    await alertaVehicular().filter({ hasText: 'fuera del vínculo vehicular' }).waitFor();
    await vinculosVehiculares().filter({ hasText: `${d.placaAsignada} · 2026-01-01 — Sin cierre · Activo` }).waitFor();
    await formVinculoVehicular().getByRole('button', { name: 'Nuevo vínculo vehicular' }).click();

    // ---- CA-06-07 y CA-07-06: el mismo vehículo y la misma persona operan para otra empresa y regresan ----
    await seleccionar(d.empresaB);
    await abrirVinculoVehicular();
    await formVinculoVehicular().getByLabel('Vehículo del vínculo').selectOption({ label: d.placa });
    await formVinculoVehicular().getByLabel('Inicio del vínculo vehicular').fill('2026-04-01');
    await formVinculoVehicular().getByLabel('Fin del vínculo vehicular').fill('2026-06-30');
    await formVinculoVehicular().getByRole('button', { name: 'Vincular vehículo' }).click();
    await vinculosVehiculares().filter({ hasText: `${d.placa} · 2026-04-01 — 2026-06-30 · Activo` }).waitFor();
    await pestana(page, 'Personal');
    await usarPersonaExistente(d.nombres);
    await incorporar('2026-05-01', 'Conductor', 'La misma persona opera para otra empresa');
    await segmento(d.nombres, '2026-05-01', '2026-12-31').filter({ hasText: 'Activo' }).waitFor();
    await seleccionar(d.empresaA);
    await abrirVinculoVehicular();
    await formVinculoVehicular().getByLabel('Vehículo del vínculo').selectOption({ label: d.placa });
    await formVinculoVehicular().getByLabel('Inicio del vínculo vehicular').fill('2026-07-01');
    await formVinculoVehicular().getByRole('button', { name: 'Vincular vehículo' }).click();
    await vinculosVehiculares().filter({ hasText: `${d.placa} · 2026-07-01 — Sin cierre · Activo` }).waitFor();
    assert.equal(await vinculosVehiculares().filter({ hasText: `${d.placa} · ` }).count(), 2, 'El regreso crea un vínculo nuevo y conserva el anterior.');
    await pestana(page, 'Personal');
    await segmento(d.nombres, '2026-04-01', '2026-12-31').waitFor();
    assert.equal(await personal().filter({ hasText: d.nombres }).count(), 2, 'Los segmentos de la empresa A siguen visibles.');

    // ================= Lector (solo *_CONSULTAR): consulta, no modifica =================
    await salir();
    const jwtLector = await ingresar(d.lector);
    await abrir();
    await seleccionar(d.empresaA);
    await pestana(page, 'Personal');
    await segmento(d.nombres, '2026-04-01', '2026-12-31').waitFor();
    await pestana(page, 'Vehículos');
    await vinculosVehiculares().filter({ hasText: `${d.placa} · 2026-07-01` }).waitFor();
    const antes = escrituras.length;
    // UX-02.3: sin gestión visible; se mantienen ambos rechazos 403 mediante API directa.
    for (const name of ['Nueva persona','Incorporar persona','Editar vínculo','Registrar vehículo','Editar vehículo','Vincular un vehículo','Crear marca'])
      assert.equal(await page.getByRole('button',{name,exact:true}).count(),0);
    for (const [ruta,datos] of [['/api/personas',{ci:`${d.ci}-LECTOR`,nombres:'Intento lector'}],['/api/vehiculos',{placa:`${d.placa}L`}]]) {
      const estado=await page.evaluate(async ({token,ruta,datos})=>(await fetch(ruta,{method:'POST',headers:{Authorization:`Bearer ${token}`,'Content-Type':'application/json'},body:JSON.stringify(datos)})).status,{token:jwtLector,ruta,datos});
      assert.equal(estado,403,`El servidor rechaza escritura directa: ${ruta}`);
    }
    assert.equal(escrituras.length, antes + 2, 'El lector intenta dos escrituras y ambas son rechazadas por el servidor.');
    assert.deepEqual(errores, [], 'Sin errores de página.');
    assert.equal(await page.evaluate(() => localStorage.length + sessionStorage.length), 0);
    assert.equal((await contexto.cookies()).length, 0);
  } catch (fallo) {
    console.log(`DIAG fallo: ${String(fallo?.message ?? fallo).split('\n')[0].slice(0, 300)}`);
    console.log(`DIAG url: ${page.url()}`);
    console.log(`DIAG escrituras: ${escrituras.slice(-6).join(' | ')}`);
    console.log(`DIAG texto: ${(await page.locator('main').innerText().catch(() => 'sin main')).replace(/\s+/g, ' ').slice(0, 900)}`);
    console.log(`DIAG personal: ${JSON.stringify(await personal().allInnerTexts().catch(() => []))}`);
    throw fallo;
  } finally {
    await browser.close();
  }
});
