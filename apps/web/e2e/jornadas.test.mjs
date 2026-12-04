import { seleccionarReferencia } from './interfaz.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { baseAislada } from './entorno-aislado.mjs';
import { chromium } from 'playwright';
import { irA } from './navegacion.mjs';
const base = baseAislada();

// CU-11/CU-12, RF-07/RF-08; RF-20 parcial. Solo datos sintéticos, sin informes ni capturas.
test('Slice 3A: programar, reasignar y reprogramar preservando historia', { timeout: 120000 }, async () => {
  const d=JSON.parse(process.env.GAMW_WEB_TEST_DATOS);const marca=d.marca;
  const empresas = [], personas = [], vehiculos = [], rutas = [], periodos = [];
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1600, height: 1100 } });
  const headers = {};
  const errores = [];
  page.on('pageerror', e => errores.push(e.message));
  const ingresar=async usuario=>{await page.goto(`${base}/acceso`);await page.getByLabel('Nombre de usuario',{exact:true}).fill(usuario);await page.getByLabel('Contraseña',{exact:true}).fill(d.clave);const respuesta=page.waitForResponse(r=>r.url().endsWith('/api/autenticacion/login'));await page.getByRole('button',{name:'Ingresar',exact:true}).click();const login=await(await respuesta).json();await page.waitForURL(`${base}/`);return login.tokenAcceso;};
  async function solicitud(ruta, datos, esperado = datos === undefined ? 200 : 201, token) {
    const autorizacion=token?{Authorization:`Bearer ${token}`}:headers;
    const respuesta = datos === undefined
      ? await page.request.get(`${base}/api${ruta}`, { headers:autorizacion })
      : await page.request.post(`${base}/api${ruta}`, { headers:autorizacion, data: datos });
    assert.equal(respuesta.status(), esperado, await respuesta.text());
    return respuesta.json();
  }
  async function guardar(boton, ruta) {
    const pendiente = page.waitForResponse(r => new URL(r.url()).pathname === `/api${ruta}` && r.request().method() === 'POST');
    await page.getByRole('button', { name: boton, exact: true }).click();
    const respuesta = await pendiente;
    assert.equal(respuesta.status(), 201, await respuesta.text());
    const datos = await respuesta.json();
    await page.getByRole('status').filter({ hasText: 'Planificación guardada y recuperada del servidor.' }).waitFor();
    return datos;
  }
  try {
    const jwt=await ingresar(d.usuario);headers.Authorization=`Bearer ${jwt}`;
    const empresa = await solicitud(`/empresas-operadoras/${d.empresaId}`);
    empresas.push(empresa.id);
    const periodo = (await solicitud(`/empresas-operadoras/${empresa.id}/periodos`)).find(p=>p.id===d.periodoId);
    periodos.push(periodo.id);
    const funcion = (await solicitud('/empresas-operadoras/funciones-operativas')).find(f => f.codigo === 'CONDUCTOR');
    assert.ok(funcion);
    const vinculosPersonas = [];
    const tokensConductores=[];
    for (let i = 0; i < 2; i++) {
      const p = await solicitud(`/personas/${d.conductores[i].personaId}`);
      personas.push(p.id);
      const vinculo = (await solicitud(`/empresas-operadoras/${empresa.id}/personal`)).find(v=>v.id===d.conductores[i].vinculoId);
      vinculosPersonas.push(vinculo);
      const login=await page.request.post(`${base}/api/autenticacion/login`,{data:{nombreUsuario:d.conductores[i].usuario,contrasena:d.clave}});assert.equal(login.status(),200);tokensConductores.push((await login.json()).tokenAcceso);
    }
    const vinculosVehiculos = [];
    for (let i = 0; i < 2; i++) {
      const v = await solicitud('/vehiculos', { placa: `${marca}-${i}` });
      vehiculos.push(v.id);
      vinculosVehiculos.push(await solicitud(`/empresas-operadoras/${empresa.id}/vehiculos`, {
        vehiculoId: v.id, fechaInicio: '2026-01-01', fechaFin: null, activo: true,
      }));
    }
    const ruta = await solicitud('/rutas', { codigo: marca, nombre: 'Ruta sintética no oficial para planificación',
      geometria: { type: 'LineString', coordinates: [[-10,20],[-11,21]] }, vigenteDesde: '2025-01-01T00:00:00Z' });
    rutas.push(ruta.ruta.id);

    await irA(page,'/jornadas?vista=servicios');
    await page.getByRole('button', { name: 'Nuevo servicio individual', exact: true }).click();
    await page.getByLabel('Periodo de servicio', { exact: true }).selectOption(periodo.id);
    assert.equal(await page.getByLabel('Empresa del periodo', { exact: true }).innerText(), marca);
    await seleccionarReferencia(page, 'Ruta de referencia', ruta.ruta.id);
    await page.getByLabel('Inicio programado', { exact: true }).fill('2026-05-10T20:00:00');
    await page.getByLabel('Fin programado', { exact: true }).fill('2026-05-11T01:00:00');
    await seleccionarReferencia(page, 'Versión de ruta', ruta.version.id);
    const j1 = await guardar('Programar jornada', '/jornadas');
    const id1 = j1.jornada.id;
    assert.equal(j1.empresaOperadora.id, empresa.id);
    assert.equal(j1.jornada.rutaVersionId, ruta.version.id);
    assert.equal(j1.jornada.jornadaAntecedenteId, null);
    assert.equal(j1.asignacionActual, null);
    const original = j1.jornada;

    await page.getByLabel('Vínculo de vehículo', { exact: true }).selectOption(vinculosVehiculos[0].id);
    await seleccionarReferencia(page, 'Responsable de la jornada', vinculosPersonas[0].id);
    const a1 = await guardar('Asignar recursos', `/jornadas/${id1}/asignaciones`);
    assert.equal(a1.motivoCambio, null);
    const inicioLocal = { eventoClienteId: randomUUID(), asignacionJornadaId: a1.id, capturadoEn: new Date().toISOString() };
    const inicioRegistrado = await solicitud(`/jornadas/${id1}/ejecucion/inicio`, inicioLocal,201,tokensConductores[0]);
    assert.deepEqual(await solicitud(`/jornadas/${id1}/ejecucion/inicio`, inicioLocal, 200,tokensConductores[0]), inicioRegistrado);
    await page.getByRole('button', { name: 'Reasignar recursos', exact: true }).click();
    await page.getByLabel('Vínculo de vehículo', { exact: true }).selectOption(vinculosVehiculos[0].id);
    await seleccionarReferencia(page, 'Responsable de la jornada', vinculosPersonas[1].id);
    await page.getByLabel('Motivo de reasignación').fill('Cambio sintético de responsable');
    const a2 = await guardar('Confirmar reasignación', `/jornadas/${id1}/reasignaciones`);
    const finLocal = { eventoClienteId: randomUUID(), asignacionJornadaId: a2.id, capturadoEn: new Date().toISOString() };
    const finRegistrado = await solicitud(`/jornadas/${id1}/ejecucion/fin`, finLocal,201,tokensConductores[1]);
    assert.deepEqual(await solicitud(`/jornadas/${id1}/ejecucion/fin`, finLocal, 200,tokensConductores[1]), finRegistrado);
    const evidencia = await solicitud(`/mis-jornadas/${id1}/ejecucion?asignacionId=${a2.id}`,undefined,200,tokensConductores[1]);
    assert.equal(evidencia.inicio.asignacionJornadaId, a1.id);
    assert.equal(evidencia.fin.asignacionJornadaId, a2.id);
    assert.equal(evidencia.inicio.capturadoEn, inicioRegistrado.capturadoEn);
    await irA(page,'/monitoreo/mapa-dia?fecha=2026-05-10');await page.locator(`li[data-jornada="${id1}"] .ct-sig-elegir`).click();await page.getByRole('region',{name:'Vehículo y jornada seleccionados'}).getByText('Finalizada',{exact:true}).waitFor();
    assert.equal(await page.getByRole('button', { name: 'Iniciar jornada', exact: true }).count(), 0);
    assert.equal(await page.getByRole('button', { name: 'Finalizar jornada', exact: true }).count(), 0);
    await irA(page,'/jornadas?vista=servicios');
    // El directorio pagina (25 por página): se busca la empresa del caso como lo haría la persona usuaria.
    await page.getByRole('search',{name:'Filtros de jornadas'}).getByLabel('Buscar').fill(marca);
    await page.getByRole('row').filter({hasText:marca}).first().getByRole('button',{name:'Consultar jornada',exact:true}).click();
    await page.getByRole('button', { name: 'Reasignar recursos', exact: true }).click();
    await page.getByLabel('Vínculo de vehículo', { exact: true }).selectOption(vinculosVehiculos[1].id);
    await seleccionarReferencia(page, 'Responsable de la jornada', vinculosPersonas[1].id);
    await page.getByLabel('Motivo de reasignación').fill('Cambio sintético de vehículo');
    const a3 = await guardar('Confirmar reasignación', `/jornadas/${id1}/reasignaciones`);
    const historia = await solicitud(`/jornadas/${id1}/asignaciones`);
    assert.equal(historia.length, 3);
    assert.equal(historia[0].id, a1.id); assert.equal(historia[1].id, a2.id); assert.equal(historia[2].id, a3.id);
    assert.equal(historia[0].vinculoPersonaEmpresaId, vinculosPersonas[0].id);
    assert.equal(historia[0].vigenteHasta, a2.vigenteDesde);
    assert.equal(historia[1].vigenteHasta, a3.vigenteDesde);
    assert.equal(historia[2].vigenteHasta, null);

    assert.equal(await page.getByRole('button',{name:'Reprogramar jornada',exact:true}).count(),0);
    assert.equal((await page.request.post(`${base}/api/jornadas/${id1}/reprogramaciones`,{headers:{Authorization:`Bearer ${jwt}`},data:{}})).status(),403,'La cuenta municipal no elude la delegación empresarial.');
    const tokenOperador=await ingresar(d.operador);
    await irA(page,'/empresa/jornadas');await page.getByLabel(/^Jornada/).and(page.locator('select')).selectOption(id1);
    await page.getByText('Reprogramación no habilitada para este antecedente. No se altera ni se reasigna su evidencia.',{exact:true}).waitFor();
    await solicitud(`/empresa/jornadas/${id1}/reprogramaciones`,{solicitudId:randomUUID(),inicioProgramado:'2026-05-13T00:00:00Z',motivoReprogramacion:'Intento sobre evidencia conservada'},409,tokenOperador);
    assert.deepEqual((await solicitud(`/jornadas/${id1}`)).jornada,original);
    const planInicial=await solicitud('/jornadas',{periodoServicioId:periodo.id,rutaVersionId:ruta.version.id,inicioProgramado:'2026-05-12T00:00:00Z',finProgramado:'2026-05-12T05:00:00Z'});
    const idPlan=planInicial.jornada.id;
    await solicitud(`/jornadas/${idPlan}/asignaciones`,{vinculoVehiculoEmpresaId:vinculosVehiculos[0].id,vinculoPersonaEmpresaId:vinculosPersonas[0].id});
    const historiaPlan=await solicitud(`/jornadas/${idPlan}/asignaciones`);
    await irA(page,'/');await irA(page,'/empresa/jornadas');await page.getByLabel(/^Jornada/).and(page.locator('select')).selectOption(idPlan);
    const f=page.locator('form').filter({has:page.getByRole('heading',{name:'Crear jornada sucesora'})});await f.getByLabel('Nuevo inicio',{exact:true}).fill('2026-05-12T20:00:00');await f.getByLabel('Nuevo fin (opcional)',{exact:true}).fill('2026-05-13T01:00:00');await f.getByLabel('Motivo obligatorio',{exact:true}).fill('Reprogramación sintética');await f.getByLabel('Confirmo nueva programación sin trasladar evidencia ni recursos históricos.').check();
    const creada=page.waitForResponse(r=>r.url().endsWith(`/api/empresa/jornadas/${idPlan}/reprogramaciones`)&&r.request().method()==='POST');await f.getByRole('button',{name:'Crear sucesora',exact:true}).click();const rr=await creada;assert.equal(rr.status(),200,await rr.text());const sucesora=await rr.json();const j2=await solicitud(`/jornadas/${sucesora.id}`);
    assert.notEqual(j2.jornada.id, id1);
    assert.equal(j2.jornada.jornadaAntecedenteId, idPlan);
    assert.equal(j2.asignacionActual, null);
    assert.deepEqual(await solicitud(`/jornadas/${j2.jornada.id}/asignaciones`), []);
    const anterior = await solicitud(`/jornadas/${idPlan}`);
    assert.equal(anterior.jornada.vigente, false);
    assert.deepEqual(await solicitud(`/jornadas/${idPlan}/asignaciones`),historiaPlan);
    for (const campo of ['periodoServicioId','rutaVersionId','inicioProgramado','finProgramado','creadoEn']) assert.equal(anterior.jornada[campo], planInicial.jornada[campo]);
    assert.deepEqual(await solicitud(`/jornadas/${id1}/asignaciones`), historia);
    assert.deepEqual(await solicitud(`/mis-jornadas/${id1}/ejecucion?asignacionId=${a3.id}`,undefined,200,tokensConductores[1]), evidencia);
    assert.deepEqual(await solicitud(`/jornadas/${id1}/ejecucion/inicio`, inicioLocal, 200,tokensConductores[0]), inicioRegistrado);
    await ingresar(d.usuario);await irA(page,'/jornadas?vista=servicios');
    await page.getByRole('search',{name:'Filtros de jornadas'}).getByLabel('Buscar').fill(marca);
    await page.getByRole('row').filter({hasText:marca}).first().getByRole('button',{name:'Consultar jornada',exact:true}).click();
    await page.getByRole('button', { name: 'Consultar antecedente', exact: true }).click();
    await page.getByText('Programación histórica sustituida', { exact: true }).waitFor();
    assert.equal(await page.getByRole('button', { name: 'Reprogramar jornada', exact: true }).count(), 0);
    await page.getByRole('button', { name: 'Consultar sucesora', exact: true }).click();
    await page.getByText('Sin asignación de recursos', { exact: true }).waitFor();
    await page.reload();
    await ingresar(d.usuario);await irA(page,'/jornadas?vista=servicios');
    await page.getByRole('search',{name:'Filtros de jornadas'}).getByLabel('Buscar').fill(marca);
    const filas = page.getByRole('row').filter({ hasText: marca });
    await filas.first().getByRole('button', { name: 'Consultar jornada', exact: true }).click();
    await page.getByRole('button', { name: 'Consultar antecedente', exact: true }).waitFor();
    assert.deepEqual(await solicitud(`/jornadas/${id1}/asignaciones`), historia);
    assert.deepEqual(errores, []);
  } finally {
    await browser.close();
    // Fixtures conservados en el clúster desechable; nunca limpiar una base existente.
  }
});
