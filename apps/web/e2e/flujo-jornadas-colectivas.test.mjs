import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { seleccionarReferencia } from './interfaz.mjs';
const d=JSON.parse(process.env.GAMW_WEB_TEST_DATOS||'{}'),base=process.env.GAMW_WEB_TEST_BASE;
test('Jornada colectiva: ocho servicios, detalle inmediato, selección GIS y denegación empresarial', {skip:process.env.GAMW_WEB_INTEGRACION!=='true'},async()=>{
 const browser=await chromium.launch({headless:true,args:['--use-gl=swiftshader','--enable-unsafe-swiftshader']});
 try{
  const page=await browser.newPage();
  await page.goto(base+'/acceso');await page.getByLabel('Nombre de usuario',{exact:true}).fill(d.usuario);await page.getByLabel('Contraseña',{exact:true}).fill(d.clave);await page.getByRole('button',{name:'Ingresar',exact:true}).click();await page.waitForURL(base+'/');
  await page.locator(`a[href="/jornadas"]`).first().evaluate(el=>el.click());
  // La vista se monta tras verificar el acceso y cargar el módulo: se espera el directorio antes de escribir el rango.
  await page.getByRole('heading',{name:'Planificación de jornadas',level:1}).waitFor();
  await page.getByRole('search',{name:'Filtros de jornadas colectivas'}).waitFor();
  const fijar=async(etiqueta,parametro,valor)=>{for(let i=0;i<5;i++){await page.getByRole('search',{name:'Filtros de jornadas colectivas'}).getByLabel(etiqueta,{exact:true}).fill(valor);
    if(await page.waitForURL(u=>u.searchParams.get(parametro)===valor,{timeout:3000}).then(()=>true,()=>false))return;}
    assert.fail(`El filtro ${etiqueta} no se aplicó a la URL.`);};
  await fijar('Desde','desde','2026-06-01');
  await fijar('Hasta','hasta','2026-06-30');
  assert.equal(new URL(page.url()).searchParams.get('desde'),'2026-06-01','Cambiar el fin conserva el inicio del rango');
  await page.getByRole('button',{name:d.codigo,exact:true}).click();
  const detalle=page.getByRole('region',{name:'Detalle de jornada colectiva'});
  await detalle.locator('[data-servicio]').first().waitFor();assert.equal(await detalle.locator('[data-servicio]').count(),8);
  await page.getByRole('button',{name:'Nueva jornada colectiva',exact:true}).click();
  await page.getByLabel('Código operativo',{exact:true}).fill(d.codigo+'-NUEVA');await page.getByLabel('Nombre',{exact:true}).fill('Operación coordinada');
  await page.getByLabel('Fecha operativa',{exact:true}).fill('2026-06-11');
  await page.getByRole('button',{name:'Continuar con los servicios'}).click();
  await page.getByRole('button',{name:'Agregar servicio',exact:true}).click();assert.equal(await page.locator('.ct-servicio-editor').count(),2);
  await page.getByRole('button',{name:'Quitar servicio 2'}).click();assert.equal(await page.locator('.ct-servicio-editor').count(),1);
  const elegir=(etiqueta,id)=>seleccionarReferencia(page,etiqueta,id);
  for(let i=0;i<2;i++){
   if(i)await page.getByRole('button',{name:'Agregar servicio',exact:true}).click();
   const editor=page.locator('.ct-servicio-editor').nth(i);
   if(!await editor.evaluate(e=>e.open))await editor.locator(':scope > summary').click();
   const servicio=editor.locator('fieldset.ct-servicio-borrador');
   await servicio.getByLabel(/^Periodo de servicio/).selectOption(d.periodo);
   await elegir(`Ruta del servicio ${i+1}`,d.ruta);
   await servicio.getByLabel(/^Versión histórica/).selectOption(d.version);
   await elegir(`Vehículo del servicio ${i+1}`,d.vehiculos[i]);await elegir(`Responsable del servicio ${i+1}`,d.personas[i]);
  }
  await page.getByRole('button',{name:'Revisar jornada',exact:true}).click();
  const confirmacion=page.waitForResponse(r=>r.url().endsWith('/api/jornadas-colectivas')&&r.request().method()==='POST');
  await page.getByRole('button',{name:'Confirmar jornada colectiva',exact:true}).click();
  const respuesta=await confirmacion;assert.equal(respuesta.status(),201);const creada=await respuesta.json();assert.equal(creada.servicios.length,2);assert.equal(creada.vehiculos,2);
  // La espera se registra ANTES del clic: con respuestas rápidas, registrarla después pierde el evento (carrera).
  const detalleOriginal=page.waitForResponse(r=>r.url().endsWith('/api/jornadas-colectivas/'+d.id)&&r.status()===200);
  await page.getByRole('button',{name:d.codigo,exact:true}).click();
  await detalleOriginal;
  const mapaColectivo=page.waitForResponse(r=>r.url().includes('mapa-dia?')&&r.status()===200);
  await detalle.getByRole('link',{name:'Ver en el mapa del día'}).click();
  await mapaColectivo;
  await page.locator('[data-jornada]').first().waitFor();assert.equal(await page.locator('[data-jornada]').count(),8);
  assert.equal(new URL(page.url()).searchParams.get('colectiva'),d.id);
  for(const width of [1440,1024,390]){await page.setViewportSize({width,height:900});await page.waitForTimeout(150);const layout=await page.evaluate(()=>({ok:document.documentElement.scrollWidth<=innerWidth+1,fuera:[...document.querySelectorAll('main *')].filter(e=>e.getBoundingClientRect().right>innerWidth+1 && getComputedStyle(e).position!=='absolute').slice(0,6).map(e=>({tag:e.tagName,clase:e.className,ancho:e.getBoundingClientRect().width}))}));assert.equal(layout.ok,true,`${width}px: ${JSON.stringify(layout.fuera)}`);}
  // La denegación es del servidor, no solo un menú oculto.
  const ingreso=await page.request.post(base+'/api/autenticacion/login',{data:{nombreUsuario:d.operador,contrasena:d.clave}});const token=(await ingreso.json()).tokenAcceso;
  assert.equal((await page.request.get(base+'/api/jornadas-colectivas/'+d.id,{headers:{Authorization:'Bearer '+token}})).status(),403);
 }finally{await browser.close();}
});
