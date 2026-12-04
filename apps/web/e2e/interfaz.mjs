// UX-02.1: formularios bajo pedido, pestañas de la empresa seleccionada y secciones plegables.
// Estos ayudantes solo abren la interfaz; no alteran datos ni sustituyen aserciones de autorización.

/** Compatible con select nativo y selección buscable; mantiene la identidad exacta elegida por el caso. */
export async function seleccionarReferencia(page, etiqueta, valor) {
  const raiz=typeof page.page==='function'?page.page():page;
  // Solo un <select> real: el fieldset de la selección buscable también se etiqueta con su legend.
  const nativo=page.getByLabel(etiqueta,{exact:true}).and(page.locator('select'));
  if(await nativo.count()) { await nativo.selectOption(valor); return; }
  const selector=page.locator('details.ct-seleccion-unica').filter({has:raiz.locator('summary').filter({hasText:`${etiqueta}:`})});
  if((await selector.getAttribute('open'))===null) await selector.locator('summary').click();
  await selector.locator('fieldset').waitFor();
  const anterior=selector.getByRole('button',{name:'Anterior',exact:true});
  while(await anterior.count() && !(await anterior.isDisabled()))await anterior.click();
  if(typeof valor==='object'&&'index'in valor) {
    const radios=selector.locator('input[type=radio][value]');
    await radios.nth(Math.max(0,valor.index-1)).check();return;
  }
  const id=typeof valor==='string'?valor:valor.value;
  // Con muchas opciones se usa el buscador del propio selector (texto visible conocido por el caso), como la persona usuaria.
  if(typeof valor==='object'&&valor.buscar) await selector.locator('input[type=search]').fill(valor.buscar);
  // Con muchos registros (regresión completa), las referencias del historial llegan por bloques: se recorre cada página y, si la
  // opción aún no está, se pulsa «Cargar más referencias del historial» como lo haría la persona usuaria.
  const cargarMas=page.getByRole('button',{name:'Cargar más referencias del historial',exact:true});
  for(let bloque=0;bloque<40;bloque++) {
    await raiz.getByRole('status').filter({hasText:'Cargando referencias'}).first().waitFor({state:'detached',timeout:15000}).catch(()=>undefined);
    while(await anterior.count() && !(await anterior.isDisabled()))await anterior.click();
    for(let pagina=0;pagina<64;pagina++) {
      const opcion=selector.locator(`input[type=radio][value="${id}"]`);
      if(await opcion.count()){await opcion.check();return;}
      const siguiente=selector.getByRole('button',{name:'Siguiente',exact:true});
      if(!(await siguiente.count()) || await siguiente.isDisabled())break;
      await siguiente.click();
    }
    // Deshabilitado = carga en curso (no fin de la lista): se espera hasta 15 s a que termine antes de decidir.
    for(let espera=0;espera<75 && await cargarMas.count() && await cargarMas.isDisabled();espera++) await raiz.waitForTimeout(200);
    if(!(await cargarMas.count()) || await cargarMas.isDisabled())break;
    // El panel abierto es un popover que cubre el resumen: se cierra con Escape (como el teclado), no con un clic.
    if((await selector.getAttribute('open'))!==null) await selector.locator('input[type=search]').press('Escape');
    await selector.locator('fieldset').waitFor({state:'hidden'}).catch(()=>undefined);
    const resumenCarga=raiz.getByText(/^Opciones de \d+ jornadas consultadas\./).first();
    const cantidadAnterior=await resumenCarga.innerText();
    const respuestaCarga=raiz.waitForResponse(r=>r.request().method()==='GET'&&r.url().includes('/api/historial-servicio/jornadas?'));
    await cargarMas.click();
    if((await respuestaCarga).status()!==200)throw new Error('No se pudieron cargar las referencias autorizadas del historial.');
    // La respuesta puede llegar antes del render de React. Esperar solo a que desaparezca un estado
    // todavía no montado permitía inspeccionar la página vieja y terminar antes de la última carga.
    await raiz.waitForFunction(anterior=>[...document.querySelectorAll('p')].some(p=>/^Opciones de \d+ jornadas consultadas\./.test(p.textContent??'')&&p.textContent!==anterior),cantidadAnterior);
    await page.getByRole('status').filter({hasText:'Cargando referencias'}).waitFor({state:'detached'}).catch(()=>undefined);
    if((await selector.getAttribute('open'))===null) await selector.locator('summary').click();
    // details.open precede al toggle que abre el popover. Los roles aún ocultos no son «fin de lista».
    await selector.locator('fieldset').waitFor({state:'visible'});
    if(typeof valor==='object'&&valor.buscar) await selector.locator('input[type=search]').fill(valor.buscar);
    while(await anterior.count() && !(await anterior.isDisabled()))await anterior.click();
  }
  const estado=await selector.locator('fieldset [role=status]').allInnerTexts().catch(()=>[]);
  throw new Error(`Referencia no encontrada en «${etiqueta}» (${estado.join(' | ')}; abierto=${(await selector.getAttribute('open'))!==null}; cargar más=${await cargarMas.count()}).`);
}

/** Abre un formulario contextual con su botón si todavía no está visible. */
export async function abrirFormulario(page, formulario, boton) {
  if (!(await formulario.isVisible().catch(() => false))) await page.getByRole('button', { name: boton, exact: true }).click();
  await formulario.waitFor();
}

/** Activa una pestaña del detalle de la empresa (General, Periodos, Personal, Vehículos). */
export async function pestana(page, nombre) {
  const tab = page.getByRole('tab', { name: new RegExp(`^${nombre}`) });
  if (await tab.getAttribute('aria-selected') !== 'true') await tab.click();
}

/** Despliega una sección plegable (p. ej. «Permisos revocados», «Historial administrativo») si está cerrada. */
export async function desplegar(page, titulo) {
  const boton = page.getByRole('button', { name: new RegExp(`^${titulo}`) });
  if (await boton.getAttribute('aria-expanded') === 'false') await boton.click();
}
