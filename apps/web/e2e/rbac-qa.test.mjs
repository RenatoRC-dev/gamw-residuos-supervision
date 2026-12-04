import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { irA } from './navegacion.mjs';

test('UX-02.4: roles, lote múltiple, exclusiones, impacto compartido y JWT vigente', {timeout:190000}, async()=>{
  assert.equal(process.env.GAMW_WEB_INTEGRACION,'true','Ejecute RbacQaNavegadorIT: solo BD efímera.');
  const base=new URL(process.env.GAMW_WEB_TEST_BASE);assert.equal(base.hostname,'127.0.0.1');
  const d=JSON.parse(process.env.GAMW_WEB_TEST_DATOS);assert.ok(d.admin.startsWith('qa-')&&d.objetivo.startsWith('qa-'));
  const browser=await chromium.launch();const ctx=await browser.newContext();const userCtx=await browser.newContext();const page=await ctx.newPage(), otra=await userCtx.newPage();
  page.setDefaultTimeout(12000);otra.setDefaultTimeout(12000);
  const errores=[];page.on('pageerror',e=>errores.push(e.message));otra.on('pageerror',e=>errores.push(e.message));
  async function login(p,n){await p.goto(new URL('/acceso',base).href);await p.getByLabel('Nombre de usuario',{exact:true}).fill(n);await p.getByLabel('Contraseña',{exact:true}).fill(d.clave);await p.getByRole('button',{name:'Ingresar',exact:true}).click();await p.getByRole('heading',{name:/^(Usuario autenticado|Panel principal)$/}).first().waitFor();}
  async function abrirCuenta(){
    await irA(page,'/administracion/usuarios');await page.getByRole('tab',{name:'Usuarios',exact:true}).click();if(await page.getByRole('button',{name:'Volver al directorio'}).isVisible())await page.getByRole('button',{name:'Volver al directorio'}).click();await page.getByLabel('Buscar usuarios',{exact:true}).fill(d.objetivo);
    await page.getByRole('row').filter({hasText:d.objetivo}).locator('.ct-enlace-cuenta').click();await page.getByRole('heading',{name:'Perfil de acceso',exact:true}).waitFor();

  }
  async function marcar(p,label){await p.getByLabel('Buscar permisos',{exact:true}).fill(label);await p.getByRole('checkbox',{name:new RegExp('^'+label)}).check();}
  async function confirmarLote(){await page.getByRole('button',{name:'Revisar cambios',exact:true}).click();const dlg=page.getByRole('dialog');await dlg.getByLabel('Justificación del cambio').fill('SYNTHETIC QA DATA lote browser');const r=page.waitForResponse(r=>r.url().endsWith('/lotes')&&r.request().method()==='POST');await dlg.getByRole('button',{name:'Confirmar cambios',exact:true}).click();assert.equal((await r).status(),200);await page.getByRole('button',{name:'Seleccionar permisos adicionales'}).waitFor();}
  try {
    await login(page,d.admin);await login(otra,d.objetivo);
    await irA(otra,'/jornadas');await otra.getByRole('heading',{name:'Sin autorización para esta vista',exact:true}).waitFor();
    await irA(page,'/administracion/usuarios');await page.getByRole('tab',{name:'Perfiles de acceso',exact:true}).click();const cat=page.locator('.ct-catalogo');await cat.getByRole('button',{name:'Crear perfil'}).click();
    const editor=cat.locator('.editor-rol');await editor.getByLabel('Nombre del perfil').fill('SYNTHETIC QA DATA rol navegador');await marcar(editor,'Consultar jornadas e historial');await editor.getByLabel('Justificación del cambio').fill('SYNTHETIC QA DATA creación');await editor.getByRole('button',{name:'Revisar impacto'}).click();await page.getByRole('dialog').getByRole('button',{name:'Confirmar perfil',exact:true}).click();await cat.getByText('SYNTHETIC QA DATA rol navegador',{exact:true}).waitFor();
    await abrirCuenta();await page.getByRole('button',{name:'Gestionar perfiles',exact:true}).click();await page.getByLabel('Asignar perfil').selectOption({label:'SYNTHETIC QA DATA rol navegador'});await page.getByRole('button',{name:'Preparar asignación'}).click();
    const acceso=page.locator('.rbac-qa');await page.getByRole('button',{name:'Seleccionar permisos adicionales'}).click();await marcar(page.getByRole('dialog'),'Consultar reclamos institucionales');await marcar(page.getByRole('dialog'),'Consultar empresas operadoras');await page.getByRole('button',{name:'Preparar selección'}).click();await confirmarLote();
    await irA(otra,'/');await irA(otra,'/jornadas');await otra.getByRole('heading',{name:'Planificación de jornadas'}).waitFor();
    await page.getByRole('button',{name:'Restringir acceso individual',exact:true}).click();await marcar(page.getByRole('dialog'),'Consultar jornadas e historial');await marcar(page.getByRole('dialog'),'Consultar reclamos institucionales');await page.getByRole('button',{name:'Preparar selección'}).click();await confirmarLote();
    await irA(otra,'/');await irA(otra,'/jornadas');await otra.getByRole('heading',{name:'Sin autorización para esta vista',exact:true}).waitFor();
    // Recarga y nuevo login: roles, adicionales y exclusiones se conservaron en PostgreSQL.
    await page.reload();await login(page,d.admin);await abrirCuenta();assert.equal(await acceso.locator('.ct-perfil-asignado').count(),1);
    await page.getByRole('button',{name:'Restablecer acceso',exact:true}).click();await marcar(page.getByRole('dialog'),'Consultar jornadas e historial');await marcar(page.getByRole('dialog'),'Consultar reclamos institucionales');await page.getByRole('button',{name:'Preparar selección'}).click();await confirmarLote();
    await irA(otra,'/');await irA(otra,'/jornadas');await otra.getByRole('heading',{name:'Planificación de jornadas'}).waitFor();
    await page.getByRole('button',{name:'Retirar adicionales',exact:true}).click();await marcar(page.getByRole('dialog'),'Consultar reclamos institucionales');await marcar(page.getByRole('dialog'),'Consultar empresas operadoras');await page.getByRole('button',{name:'Preparar selección'}).click();await confirmarLote();await page.getByText('Sin permisos adicionales al perfil',{exact:true}).waitFor();
    await page.getByRole('tab',{name:'Perfiles de acceso',exact:true}).click();const fila=cat.locator('.ct-perfil').filter({hasText:'SYNTHETIC QA DATA rol navegador'});await fila.getByRole('button',{name:'Editar perfil'}).click();
    await editor.getByLabel('Buscar permisos',{exact:true}).fill('Consultar jornadas e historial');await editor.getByRole('checkbox',{name:/^Consultar jornadas e historial/}).uncheck();await marcar(editor,'Consultar reclamos institucionales');await editor.getByLabel('Justificación del cambio').fill('SYNTHETIC QA DATA edición compartida');await editor.getByRole('button',{name:'Revisar impacto'}).click();await page.getByRole('dialog').getByText(d.objetivo,{exact:false}).waitFor();const edicionConfirmada=page.waitForResponse(r=>r.url().includes('/rbac-qa/roles/')&&r.request().method()==='PUT');await page.getByRole('dialog').getByRole('button',{name:'Confirmar perfil',exact:true}).click();assert.equal((await edicionConfirmada).status(),200);await page.getByRole('dialog').waitFor({state:'detached'});
    await irA(otra,'/');await irA(otra,'/jornadas');await otra.getByRole('heading',{name:'Sin autorización para esta vista',exact:true}).waitFor();
    await irA(otra,'/administracion/usuarios');await otra.getByRole('heading',{name:'Sin autorización para esta vista',exact:true}).waitFor();
    assert.deepEqual(errores,[]);
  } finally {await browser.close();}
});
