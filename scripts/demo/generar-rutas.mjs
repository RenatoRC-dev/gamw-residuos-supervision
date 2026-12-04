// Itinerarios de recolección DEMO siguiendo la red vial OSM de Warnes mediante OSRM (servidor público de demostración,
// uso puntual y cacheado: NO es infraestructura de producción). Digitalización por calles entre waypoints ordenados;
// no es optimización de rutas. Resultado validado en rutas-warnes.json (reutilizable sin nuevas solicitudes).
import { writeFile, readFile } from 'node:fs/promises';
if(process.argv.includes('--territorial')) {await (await import('./territorial-geografia.mjs')).prepararGeografia();process.exit(0);}
const SALIDA = new URL('./datos/rutas-warnes.json', import.meta.url);
const OSRM = process.env.OSRM_URL || 'https://router.project-osrm.org';
const C = [-63.1662, -17.5108]; // centro aproximado de Warnes
const p = (dx, dy) => [+(C[0] + dx * 0.001).toFixed(6), +(C[1] + dy * 0.001).toFixed(6)];
// Itinerarios: secuencias de puntos que recorren varias calles de un sector y vuelven cerca del inicio (no un tramo A→B).
const RUTAS = [
  { codigo: 'WAR-C01', nombre: 'Casco viejo · Plaza principal', w: [p(0, 0), p(4, 1), p(5, -3), p(1, -4), p(-3, -2), p(-2, 2), p(0, 0)] },
  { codigo: 'WAR-C02', nombre: 'Mercado central y alrededores', w: [p(3, -2), p(7, -1), p(8, -5), p(4, -6), p(2, -4), p(3, -2)] },
  { codigo: 'WAR-N03', nombre: 'Barrio norte · Avenida principal', w: [p(-1, 3), p(2, 5), p(1, 8), p(-2, 7), p(-3, 4), p(-1, 3)] },
  { codigo: 'WAR-N04', nombre: 'Zona norte este', w: [p(4, 4), p(9, 5), p(10, 9), p(6, 11), p(3, 8), p(4, 4)] },
  { codigo: 'WAR-S05', nombre: 'Barrio sur · Estadio', w: [p(-1, -5), p(3, -8), p(1, -12), p(-4, -10), p(-4, -6), p(-1, -5)] },
  { codigo: 'WAR-S06', nombre: 'Zona sur este', w: [p(5, -7), p(10, -8), p(9, -12), p(5, -13), p(3, -10), p(5, -7)] },
  { codigo: 'WAR-O07', nombre: 'Sector oeste · Carretera al norte', w: [p(-5, 0), p(-9, 2), p(-11, -2), p(-8, -5), p(-5, -3), p(-5, 0)] },
  { codigo: 'WAR-O08', nombre: 'Sector oeste · Calles interiores', w: [p(-3, -4), p(-6, -5), p(-7, -8), p(-4, -9), p(-2, -7), p(-3, -4)] },
  { codigo: 'WAR-E09', nombre: 'Sector este · Avenida de ingreso', w: [p(7, 1), p(12, 2), p(13, -2), p(9, -3), p(7, 1)] },
  { codigo: 'WAR-SO10', nombre: 'Sector suroeste', w: [p(-6, -7), p(-10, -8), p(-11, -12), p(-6, -13), p(-5, -9), p(-6, -7)] },
];
// Versiones históricas: tres itinerarios cambian un tramo (nueva versión vigente; la anterior se conserva cerrada).
const CAMBIOS = { 'WAR-C01': i => i.map((q, k) => k === 2 ? p(6, -2) : q), 'WAR-N03': i => i.map((q, k) => k === 2 ? p(2, 8) : q), 'WAR-S05': i => i.map((q, k) => k === 3 ? p(-5, -11) : q) };
const haversine = (a, b) => { const r = 6371008.8, t = Math.PI / 180; const x = Math.sin((b[1] - a[1]) * t / 2) ** 2 + Math.cos(a[1] * t) * Math.cos(b[1] * t) * Math.sin((b[0] - a[0]) * t / 2) ** 2; return 2 * r * Math.asin(Math.sqrt(x)); };
async function trazar(w) {
  const url = `${OSRM}/route/v1/driving/${w.map(q => q.join(',')).join(';')}?overview=full&geometries=geojson&continue_straight=true`;
  const r = await fetch(url, { headers: { 'User-Agent': 'CiviTraza-demo-local/1.0 (tesis, uso puntual)' } });
  const j = await r.json();
  if (j.code !== 'Ok') throw new Error(`OSRM ${j.code} ${j.message ?? ''}`);
  const ruta = j.routes[0], coords = ruta.geometry.coordinates.map(c => [+c[0].toFixed(6), +c[1].toFixed(6)]);
  const saltoMax = Math.max(...coords.slice(1).map((c, i) => haversine(coords[i], c)));
  const desajuste = Math.max(...j.waypoints.map(x => x.distance));
  // Validación: geometría por calles, sin rectas largas sustitutas, waypoints cerca de vías y longitud razonable.
  const errores = [];
  if (coords.length < 20) errores.push('pocos vértices');
  if (saltoMax > 400) errores.push(`tramo recto de ${Math.round(saltoMax)} m`);
  if (desajuste > 150) errores.push(`waypoint a ${Math.round(desajuste)} m de la vía`);
  if (ruta.distance < 1500 || ruta.distance > 20000) errores.push(`longitud ${Math.round(ruta.distance)} m`);
  if (coords.some(c => c[0] < -63.3 || c[0] > -63.0 || c[1] < -17.7 || c[1] > -17.35)) errores.push('fuera del área de Warnes');
  return { geometria: { type: 'LineString', coordinates: coords }, longitudMetros: Math.round(ruta.distance), duracionSegundos: Math.round(ruta.duration),
    vertices: coords.length, tramoMaximoMetros: Math.round(saltoMax), desajusteWaypointMetros: Math.round(desajuste), calles: [...new Set(ruta.legs.flatMap(l => (l.summary || '').split(', ').filter(Boolean)))], errores };
}
let previo = null; try { previo = JSON.parse(await readFile(SALIDA, 'utf8')); } catch { /* primera vez */ }
const salida = { fuente: 'OpenStreetMap (© colaboradores de OpenStreetMap, ODbL 1.0) enrutado con OSRM', servidor: OSRM, generadoEn: new Date().toISOString(), rutas: [] };
for (const r of RUTAS) {
  const existente = previo?.rutas.find(x => x.codigo === r.codigo && JSON.stringify(x.waypoints) === JSON.stringify(r.w));
  if (existente && !existente.versiones.some(v => v.errores.length)) { salida.rutas.push(existente); console.log(r.codigo, 'en caché'); continue; }
  const versiones = [{ numero: 1, waypoints: r.w, ...(await trazar(r.w)) }];
  await new Promise(s => setTimeout(s, 1100)); // ≤1 solicitud/s al servidor público
  if (CAMBIOS[r.codigo]) { const w2 = CAMBIOS[r.codigo](r.w); versiones.push({ numero: 2, waypoints: w2, ...(await trazar(w2)) }); await new Promise(s => setTimeout(s, 1100)); }
  salida.rutas.push({ codigo: r.codigo, nombre: r.nombre, waypoints: r.w, versiones });
  for (const v of versiones) console.log(r.codigo, 'v' + v.numero, v.longitudMetros + ' m', v.vertices + ' vért.', 'tramo máx ' + v.tramoMaximoMetros + ' m', 'ajuste ' + v.desajusteWaypointMetros + ' m', v.calles.slice(0, 3).join(' / '), v.errores.join('; ') || 'OK');
}
// Recorridos alternativos POR CALLES (solo para simular desvíos GPS): un waypoint intermedio desplazado ~150–250 m.
for (const codigo of ['WAR-C01', 'WAR-N04', 'WAR-S06', 'WAR-E09']) {
  const r = salida.rutas.find(x => x.codigo === codigo), v = r.versiones.at(-1);
  if (r.desvio && !r.desvio.errores.length) continue;
  const w = [...v.waypoints]; const [a, b] = [w[1], w[2]];
  w.splice(2, 0, [+((a[0] + b[0]) / 2 + 0.0018).toFixed(6), +((a[1] + b[1]) / 2 + 0.0012).toFixed(6)]);
  r.desvio = { waypoints: w, ...(await trazar(w)) }; await new Promise(s => setTimeout(s, 1100));
  console.log(codigo, 'desvío', r.desvio.longitudMetros + ' m', r.desvio.errores.join('; ') || 'OK');
}
await writeFile(SALIDA, JSON.stringify(salida, null, 1));
const fallos = salida.rutas.flatMap(r => r.versiones.filter(v => v.errores.length).map(v => `${r.codigo} v${v.numero}: ${v.errores.join('; ')}`));
console.log(fallos.length ? 'RECHAZADAS:\n' + fallos.join('\n') : 'Todas las geometrías validadas.');
