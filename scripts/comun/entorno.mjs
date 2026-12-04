// Configuración común de los entornos LOCALES QA/DEMO de CiviTraza (nunca producción).
// Fuentes versionadas: scripts/. Estado de ejecución (secretos generados, SQL generado, PID, logs): <raíz>/.local (ignorado).
// La instancia (contenedor, puertos) se fija en .local/qa/instancia.json al preparar el entorno y puede ajustarse por variables
// GAMW_* antes de la primera preparación; así un clon limpio puede convivir con otra instalación sin tocarla.
import { mkdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const raiz = path.resolve(fileURLToPath(new URL('../..', import.meta.url)));
export const dirLocal = process.env.GAMW_LOCAL_DIR ? path.resolve(process.env.GAMW_LOCAL_DIR) : path.join(raiz, '.local');
const leerJson = (archivo, defecto) => { try { return JSON.parse(readFileSync(archivo, 'utf8').replace(/^﻿/, '')); } catch { return defecto; } };

export const instancia = {
  contenedor: 'gamw-qa-local-db', puertoBd: 55433, qaApi: 18080, qaWeb: 15173, demoApi: 18081, demoWeb: 15174,
  ...leerJson(path.join(dirLocal, 'qa', 'instancia.json'), {}),
};
/** Directorio de ejecución DEMO como URL con barra final (compatible con `new URL(nombre, dir)`). */
export const dirDemo = (() => { const d = path.join(dirLocal, 'demo'); mkdirSync(d, { recursive: true }); return pathToFileURL(d + path.sep); })();
/** Datos fuente versionados (geometrías cacheadas OSM/OSRM, extractos OSM). */
export const dirDatosDemo = new URL('../demo/datos/', import.meta.url);
export const apiDemo = process.env.DEMO_API || `http://127.0.0.1:${instancia.demoApi}/api`;
export const webDemo = `http://127.0.0.1:${instancia.demoWeb}`;
export const BD_DEMO = 'gamw_demo_local';
/** Ruta de sistema de archivos de una URL file: (admite espacios). */
export const rutaArchivo = url => fileURLToPath(url);
/** Clave DEMO generada localmente por la preparación (nunca versionada). */
export function claveDemo() {
  if (process.env.DEMO_CLAVE) return process.env.DEMO_CLAVE;
  const texto = readFileSync(new URL('ACCESOS_DEMO.md', dirDemo), 'utf8');
  const clave = texto.match(/demostraci.n: (\S+)/)?.[1];
  if (!clave) throw new Error('Sin clave DEMO local: ejecute scripts/Configurar.ps1 -Entorno DEMO');
  return clave;
}
