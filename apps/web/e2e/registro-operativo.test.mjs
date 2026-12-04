import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { baseAislada } from './entorno-aislado.mjs';
import { chromium } from 'playwright';
import { pestana } from './interfaz.mjs';
import { irA } from './navegacion.mjs';
const base = baseAislada();

// CU-04/CU-05/CU-07 parcial. Solo datos sintéticos propios; sin informes ni capturas.
test('Slice 2A: registro operativo e historia persona-empresa desde la web', { timeout: 90000 }, async () => {
  const marca = `SINTETICA-S2A-${randomUUID()}`;
  const empresasPropias = [];
  const personasPropias = [];
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1440, height: 1100 } });
  const headers = {};
  const errores = [];
  page.on('pageerror', e => errores.push(e.message));
  const datos=JSON.parse(process.env.GAMW_WEB_TEST_DATOS);
  const ingresar=async()=>{await page.goto(`${base}/acceso`);await page.getByLabel('Nombre de usuario',{exact:true}).fill(datos.usuario);await page.getByLabel('Contraseña',{exact:true}).fill(datos.clave);const respuesta=page.waitForResponse(r=>r.url().endsWith('/api/autenticacion/login'));await page.getByRole('button',{name:'Ingresar',exact:true}).click();const r=await respuesta;assert.equal(r.status(),200,await r.text());headers.Authorization=`Bearer ${(await r.json()).tokenAcceso}`;await page.waitForURL(`${base}/`);await irA(page,'/operadores');};
  async function leer(ruta) {
    const respuesta = await page.request.get(`${base}/api${ruta}`, { headers });
    assert.equal(respuesta.status(), 200); return respuesta.json();
  }
  async function guardar(boton, ruta, metodo, estado) {
    const pendiente = page.waitForResponse(r => new URL(r.url()).pathname === `/api${ruta}` && r.request().method() === metodo);
    await page.getByRole('button', { name: boton, exact: true }).click();
    const respuesta = await pendiente;
    assert.equal(respuesta.status(), estado, await respuesta.text());
    if (metodo === 'PUT' && ruta.includes('/personal/')) {
      assert.equal(Object.hasOwn(respuesta.request().postDataJSON(), 'funcionOperativaIds'), false);
    }
    const datos = await respuesta.json();
    if(ruta.startsWith('/incorporacion')&&ruta.endsWith('/personas'))await page.getByRole('form',{name:'Datos de incorporación'}).waitFor();
    else await page.getByRole('status').filter({ hasText: /Cambios guardados|Persona incorporada|Identidad actualizada|Estado de identidad actualizado|Vínculo actualizado/ }).first().waitFor();
    return datos;
  }
  // UX-02.1: formularios bajo pedido y pestañas de la empresa seleccionada.
  const abrir = boton => page.getByRole('button', { name: boton, exact: true }).click();
  const incorporar=async(empresa,persona,periodo,inicio,funciones)=>{
    await page.getByRole('region',{name:'Personal de la empresa',exact:true}).getByRole('button',{name:'Incorporar persona',exact:true}).click();
    await page.getByRole('searchbox',{name:'Buscar persona existente',exact:true}).fill(persona.ci);await abrir('Usar persona');
    const form=page.getByRole('form',{name:'Datos de incorporación'});await form.getByLabel(/^Período de servicio/).selectOption(periodo.id);await form.getByLabel('Inicio del vínculo',{exact:true}).fill(inicio);
    for(const f of funciones)await form.getByRole('checkbox',{name:f,exact:true}).check();await form.getByLabel('Justificación',{exact:true}).fill('Prueba sintética del vínculo y sus antecedentes.');
    const r=page.waitForResponse(r=>r.url().endsWith(`/api/incorporacion/empresas/${empresa.id}/vinculos`)&&r.request().method()==='POST');await form.getByRole('button',{name:'Incorporar persona',exact:true}).click();const respuesta=await r;assert.equal(respuesta.status(),200,await respuesta.text());await page.getByRole('dialog').waitFor({state:'detached'});const detalle=await respuesta.json();const filas=await leer(`/empresas-operadoras/${empresa.id}/personal`);const resultado=filas.find(v=>v.id===detalle.vinculo.id);assert.ok(resultado);return resultado;
  };
  try {
    await ingresar();
    await abrir('Nueva empresa');
    await page.getByLabel('Razón social').fill(marca);
    const empresa = await guardar('Crear empresa', '/empresas-operadoras', 'POST', 201);
    empresasPropias.push(empresa.id);
    assert.equal(empresa.nit, null);
    const filaEmpresa = page.getByRole('row').filter({ hasText: marca });
    await filaEmpresa.getByRole('button', { name: 'Editar empresa', exact: true }).click();
    await page.getByLabel('NIT', { exact: true }).fill(`000-${marca}`);
    await page.getByLabel('Nombre comercial').fill('Prueba sintética no oficial');
    await guardar('Guardar empresa', `/empresas-operadoras/${empresa.id}`, 'PUT', 200);

    await pestana(page,'Personal');await abrir('Nueva persona');
    await page.getByLabel('Documento de identidad *', { exact: true }).fill(`${marca}-1A`);
    await page.getByLabel('Nombres *', { exact: true }).fill('Persona sintética');await page.getByLabel('Justificación del registro').fill('Identidad sintética sin cuenta automática.');
    const persona = await guardar('Crear persona', `/incorporacion/empresas/${empresa.id}/personas`, 'POST', 200);
    personasPropias.push(persona.id);
    assert.equal(persona.ci, `${marca}-1A`);
    assert.equal(persona.apellidoPaterno, null);
    assert.equal(persona.apellidoMaterno, null);
    assert.equal((await leer(`/empresas-operadoras/${empresa.id}/personal`)).length,0,'Registrar una identidad no crea una afiliación.');await abrir('Cerrar confirmación');

    await pestana(page, 'Periodos');
    await abrir('Nuevo periodo');
    await page.getByLabel('Inicio del periodo').fill('2026-01-01');
    await page.getByLabel('Fin del periodo').fill('2026-12-31');
    const periodo = await guardar('Crear periodo', `/empresas-operadoras/${empresa.id}/periodos`, 'POST', 201);
    await page.getByRole('button', { name: 'Editar periodo', exact: true }).click();
    await page.getByLabel('Fin del periodo').fill('2027-12-31');
    await guardar('Guardar periodo', `/empresas-operadoras/${empresa.id}/periodos/${periodo.id}`, 'PUT', 200);
    assert.equal((await guardar('Desactivar periodo', `/empresas-operadoras/${empresa.id}/periodos/${periodo.id}/estado`, 'PATCH', 200)).activo, false);
    assert.equal((await guardar('Activar periodo', `/empresas-operadoras/${empresa.id}/periodos/${periodo.id}/estado`, 'PATCH', 200)).activo, true);

    await pestana(page, 'Personal');
    const vinculo = await incorporar(empresa,persona,periodo,'2026-01-01',['Conductor','Supervisor de empresa']);
    assert.equal(vinculo.funcionesOperativas.length, 2);
    await abrir('Editar persona');await page.getByLabel('Teléfono',{exact:true}).fill('001-ABC');await guardar('Guardar persona',`/personas/${persona.id}`,'PUT',200);
    for(const [boton,activo]of [['Desactivar persona',false],['Activar persona',true]]){await abrir('Editar persona');await page.getByText('Cambiar estado de la identidad',{exact:true}).click();await page.getByRole('checkbox',{name:'Confirmo el cambio de estado de la identidad.'}).check();assert.equal((await guardar(boton,`/personas/${persona.id}/estado`,'PATCH',200)).activo,activo);}
    const identidad=await leer(`/personas/${persona.id}`);
    await page.getByRole('button', { name: 'Editar vínculo', exact: true }).click();
    await page.getByLabel('Fin del vínculo', { exact: true }).fill('2026-02-01');
    await page.getByRole('checkbox', { name: 'Vínculo activo', exact: true }).uncheck();
    const cerrado = await guardar('Guardar vínculo', `/empresas-operadoras/${empresa.id}/personal/${vinculo.id}`, 'PUT', 200);
    assert.equal(cerrado.fechaFin, '2026-02-01'); assert.equal(cerrado.activo, false);
    assert.deepEqual(cerrado.funcionesOperativas, vinculo.funcionesOperativas);
    assert.deepEqual(await leer(`/personas/${persona.id}`), identidad);

    const segundo = await incorporar(empresa,persona,periodo,'2026-03-01',['Conductor']);
    assert.notEqual(segundo.id, vinculo.id);
    assert.equal(segundo.funcionesOperativas.length, 1);
    const historial = await leer(`/empresas-operadoras/${empresa.id}/personal`);
    assert.deepEqual(historial.find(v => v.id === vinculo.id).funcionesOperativas, vinculo.funcionesOperativas);
    assert.equal((await leer(`/empresas-operadoras/${empresa.id}/personal`)).length, 2);

    await abrir('Nueva empresa');
    await page.getByLabel('Razón social').fill(`${marca}-SEGUNDA`);
    const otra = await guardar('Crear empresa', '/empresas-operadoras', 'POST', 201);
    empresasPropias.push(otra.id);
    await pestana(page,'Periodos');await abrir('Nuevo periodo');await page.getByLabel('Inicio del periodo').fill('2026-01-01');await page.getByLabel('Fin del periodo').fill('2027-12-31');const otroPeriodo=await guardar('Crear periodo',`/empresas-operadoras/${otra.id}/periodos`,'POST',201);
    await pestana(page, 'Personal');
    const otro=await incorporar(otra,persona,otroPeriodo,'2026-04-01',['Supervisor de empresa']);
    assert.equal(otro.personaId, persona.id);

    const periodosAntes = await leer(`/empresas-operadoras/${empresa.id}/periodos`);
    const personalAntes = await leer(`/empresas-operadoras/${empresa.id}/personal`);
    const filaPrimera = page.getByRole('row').filter({ hasText: `000-${marca}` });
    const desactivacion = page.waitForResponse(r => r.url().endsWith(`/api/empresas-operadoras/${empresa.id}/estado`) && r.request().method() === 'PATCH');
    await filaPrimera.getByRole('button', { name: 'Desactivar empresa', exact: true }).click();
    assert.equal((await (await desactivacion).json()).activo, false);
    await page.getByRole('status').filter({ hasText: 'Cambios guardados.' }).waitFor();
    assert.deepEqual(await leer(`/empresas-operadoras/${empresa.id}/periodos`), periodosAntes);
    assert.deepEqual(await leer(`/empresas-operadoras/${empresa.id}/personal`), personalAntes);
    assert.deepEqual(await leer(`/personas/${persona.id}`), identidad);
    const reactivacion = page.waitForResponse(r => r.url().endsWith(`/api/empresas-operadoras/${empresa.id}/estado`) && r.request().method() === 'PATCH');
    await filaPrimera.getByRole('button', { name: 'Activar empresa', exact: true }).click();
    assert.equal((await (await reactivacion).json()).activo, true);
    await page.getByRole('status').filter({ hasText: 'Cambios guardados.' }).waitFor();
    await page.reload();
    await ingresar();
    await page.getByRole('row').filter({ hasText: `000-${marca}` }).getByRole('button', { name: 'Seleccionar empresa', exact: true }).click();
    await pestana(page, 'Personal');
    await page.getByRole('region', { name: 'Personal de la empresa', exact: true }).getByRole('button', { name: 'Editar vínculo', exact: true }).nth(1).waitFor();
    assert.deepEqual(await leer(`/empresas-operadoras/${empresa.id}/personal`), personalAntes);
    assert.deepEqual(errores, []);
  } finally {
    await browser.close();
    // Fixtures conservados en el clúster desechable; nunca limpiar una base existente.
  }
});
