// Evidencia de la campaña de pruebas (capítulo 9): captura pantallas REALES durante los E2E aislados existentes, sin modificar
// sus pasos ni aserciones. Solo actúa si GAMW_CAPTURAS_DIR está definido (se carga con NODE_OPTIONS=--import).
// Captura: cada navegación de la página principal (tras cargar) y el estado final antes de cerrar el navegador.
import { mkdirSync } from 'node:fs';
import { basename, join } from 'node:path';
import { chromium } from 'playwright';

const directorio = process.env.GAMW_CAPTURAS_DIR;
if (directorio) {
  const prueba = basename(process.argv.find(a => a.endsWith('.test.mjs')) ?? 'prueba').replace('.test.mjs', '');
  const fase = process.env.GAMW_WEB_TEST_FASE ? `-${process.env.GAMW_WEB_TEST_FASE}` : '';
  const destino = join(directorio, prueba + fase);
  mkdirSync(destino, { recursive: true });
  let secuencia = 0;
  const nombre = (pagina, momento) => {
    let ruta = 'pagina';
    try { ruta = new URL(pagina.url()).pathname.replace(/^\//, '').replace(/[^\w-]+/g, '_') || 'inicio'; } catch { /* sin URL */ }
    return join(destino, `${String(++secuencia).padStart(3, '0')}_${momento}_${ruta}.png`);
  };
  const capturar = async (pagina, momento) => {
    try { if (!pagina.isClosed()) await pagina.screenshot({ path: nombre(pagina, momento), timeout: 5000 }); } catch { /* la captura nunca altera la prueba */ }
  };
  const vigilar = pagina => {
    // framenavigated incluye navegaciones SPA (history API); se espera a que la vista se pinte.
    pagina.on('framenavigated', marco => { if (marco === pagina.mainFrame()) setTimeout(() => void capturar(pagina, 'navegacion'), 900); });
  };
  const envolverContexto = contexto => {
    contexto.on('page', vigilar);
    return contexto;
  };
  const lanzar = chromium.launch.bind(chromium);
  chromium.launch = async (...args) => {
    const navegador = await lanzar(...args);
    const nuevoContexto = navegador.newContext.bind(navegador), nuevaPagina = navegador.newPage.bind(navegador), cerrar = navegador.close.bind(navegador);
    navegador.newContext = async (...a) => envolverContexto(await nuevoContexto(...a));
    navegador.newPage = async (...a) => { const p = await nuevaPagina(...a); vigilar(p); return p; };
    navegador.close = async (...a) => {
      for (const c of navegador.contexts()) for (const p of c.pages()) await capturar(p, 'final');
      return cerrar(...a);
    };
    return navegador;
  };
}
