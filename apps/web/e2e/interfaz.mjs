// UX-02.1: formularios bajo pedido, pestañas de la empresa seleccionada y secciones plegables.
// Estos ayudantes solo abren la interfaz; no alteran datos ni sustituyen aserciones de autorización.

/** Compatible con select nativo y selección buscable; mantiene la identidad exacta elegida por el caso. */
export async function seleccionarReferencia(page, etiqueta, valor) {
  const nativo=page.getByLabel(etiqueta,{exact:true});
  if(await nativo.count()) { await nativo.selectOption(valor); return; }
  const selector=page.locator('details.ct-seleccion-unica').filter({has:page.locator('summary').filter({hasText:`${etiqueta}:`})});
  if((await selector.getAttribute('open'))===null) await selector.locator('summary').click();
  await selector.locator('fieldset').waitFor();
  const anterior=selector.getByRole('button',{name:'Anterior',exact:true});
  while(!(await anterior.isDisabled()))await anterior.click();
  if(typeof valor==='object'&&'index'in valor) {
    const radios=selector.locator('input[type=radio][value]');
    await radios.nth(Math.max(0,valor.index-1)).check();return;
  }
  const id=typeof valor==='string'?valor:valor.value;
  for(let pagina=0;pagina<64;pagina++) {
    const opcion=selector.locator(`input[type=radio][value="${id}"]`);
    if(await opcion.count()){await opcion.check();return;}
    const siguiente=selector.getByRole('button',{name:'Siguiente',exact:true});
    if(await siguiente.isDisabled())break;
    await siguiente.click();
  }
  throw new Error(`Referencia no encontrada en «${etiqueta}».`);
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
