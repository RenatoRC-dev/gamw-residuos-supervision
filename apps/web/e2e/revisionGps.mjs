// Revisión GPS (UX vigente): los umbrales provisionales y el diagnóstico del cálculo están en secciones plegables.
// Estos ayudantes solo abren la interfaz; las aserciones de cada recorrido se mantienen.

async function desplegarResumen(raiz, texto) {
  const pagina = typeof raiz.page === 'function' ? raiz.page() : raiz;
  const d = raiz.locator('details').filter({ has: pagina.locator('summary', { hasText: texto }) }).first();
  if ((await d.getAttribute('open')) === null) await d.locator('summary').first().click();
  return d;
}
/** Abre «Parámetros técnicos avanzados (provisionales, no contractuales)». */
export const abrirParametros = page => desplegarResumen(page, 'Parámetros técnicos avanzados');
/** Abre «Diagnóstico técnico del cálculo» del resultado visible (parámetros efectivos, política y metadatos). */
export const abrirDiagnostico = page => desplegarResumen(page.locator('section[aria-label="Resultado técnico de revisión"]'), 'Diagnóstico técnico del cálculo');
/** Escribe la referencia de jornada en el diagnóstico del selector (mismo valor que la selección buscable). */
export async function referenciaJornada(page, jornada) {
  const d = page.locator('form.ct-formulario-revision details').filter({ has: page.locator('summary', { hasText: 'Diagnóstico de la referencia' }) }).first();
  if ((await d.getAttribute('open')) === null) await d.locator('summary').first().click();
  await d.getByLabel('Referencia de jornada').fill(jornada);
}
/** Muestras del resultado: «N analizadas de M recibidas». */
export const muestras = (page, analizadas, recibidas) =>
  page.locator('section[aria-label="Resultado técnico de revisión"] dd').filter({ hasText: `${analizadas} analizadas de ${recibidas} recibidas` }).waitFor();
/** Valor de un parámetro efectivamente usado (diagnóstico del cálculo). */
export async function parametroUsado(page, etiqueta) {
  const d = await abrirDiagnostico(page);
  return d.locator('dt', { hasText: etiqueta }).locator('xpath=following-sibling::dd[1]').innerText();
}
