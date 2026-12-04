// Verificación de solo lectura del dataset DEMO a través de la API autorizada (no SQL).
import { apiDemo, claveDemo } from '../comun/entorno.mjs';
const api = apiDemo, clave = claveDemo();
const login = async u => { const r = await fetch(api + '/autenticacion/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ nombreUsuario: u, contrasena: clave }) }); return r.ok ? (await r.json()).tokenAcceso : `ERROR ${r.status}`; };
const get = async (t, ruta) => { const r = await fetch(api + ruta, { headers: { Authorization: 'Bearer ' + t } }); return { s: r.status, j: r.ok ? await r.json() : null }; };
const hoy = new Date(Date.now() - 4 * 3600000).toISOString().slice(0, 10), hace = new Date(Date.now() - 4 * 3600000 - 31 * 86400000).toISOString().slice(0, 10);
const fut = new Date(Date.now() - 4 * 3600000 + 4 * 86400000).toISOString().slice(0, 10);
const r = {};
const admin = await login('mvaca'), aut = await login('jrojas'), fis = await login('rsalvatierra'), sup = await login('dgarcia'), sup2 = await login('srocha');
const resumen = await get(aut, `/reportes-servicio/resumen?desde=${hace}&hasta=${fut}`);
r.recuentos = Object.fromEntries(resumen.j.recuentos.map(x => [x.clave, x.cantidad]));
const tabla = (await get(fis, `/reportes-servicio/jornadas?desde=${hace}&hasta=${fut}`)).j;
r.tabla = { jornadas: tabla.jornadas.length, finalizadas: tabla.jornadas.filter(j => j.ejecucion === 'FIN_REGISTRADO').length, iniciadas: tabla.jornadas.filter(j => j.ejecucion === 'INICIO_REGISTRADO').length,
  sinInicio: tabla.jornadas.filter(j => j.ejecucion === 'SIN_INICIO_REGISTRADO').length, gps: tabla.jornadas.reduce((t, j) => t + (j.muestrasGps ?? 0), 0), correctivas: tabla.jornadas.reduce((t, j) => t + (j.correctivas ?? 0), 0), respondidas: tabla.jornadas.reduce((t, j) => t + (j.correctivasRespondidas ?? 0), 0) };
r.empresas = (await get(admin, '/empresas-operadoras')).j.map(e => e.razonSocial);
r.rutas = (await get(admin, '/rutas')).j.map(x => x.codigo).sort();
r.personas = (await get(admin, '/incorporacion/personal?buscar=&acceso=&desplazamiento=0')).j?.total;
r.monitoreo = (await get(fis, '/monitoreo/jornadas?limite=50&desplazamiento=0')).j.jornadas.map(j => `${j.placa} ${j.ultimaPosicion ? 'con GPS' : 'sin GPS'}`);
const referencias = (await get(fis, '/referencias-espaciales?desplazamiento=0')).j.referencias;
r.referencias = { puntos: referencias.filter(x => x.tipo === 'PUNTO').length, geocercas: referencias.filter(x => x.tipo === 'GEOCERCA').length };
// Coherencia GPS ↔ ruta: distancia media de muestras de una jornada finalizada a su ruta planificada (lectura municipal).
const una = tabla.jornadas.find(j => j.ejecucion === 'FIN_REGISTRADO' && j.muestrasGps > 100);
const tr = (await get(fis, `/trayectorias/jornadas/${una.id}?limite=1000`)).j;
const m = (a, b) => { const k = Math.PI / 180, x = Math.sin((b[1] - a[1]) * k / 2) ** 2 + Math.cos(a[1] * k) * Math.cos(b[1] * k) * Math.sin((b[0] - a[0]) * k / 2) ** 2; return 12742017.6 * Math.asin(Math.sqrt(x)); };
const dSeg = (p, a, b) => { const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * (b[0] - a[0]) + (p[1] - a[1]) * (b[1] - a[1])) / (((b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2) || 1))); return m(p, [a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])]); };
const ruta = tr.rutaReferencia.coordinates, muestras = tr.seguimiento.trayectoria.features.map(f => f.geometry.coordinates);
const dist = muestras.map(p => Math.min(...ruta.slice(1).map((b, i) => dSeg(p, ruta[i], b))));
const vel = muestras.slice(1).map((p, i) => m(muestras[i], p) / ((Date.parse(tr.seguimiento.trayectoria.features[i + 1].properties.capturadoEn) - Date.parse(tr.seguimiento.trayectoria.features[i].properties.capturadoEn)) / 1000) * 3.6);
r.coherenciaGps = { jornada: `${una.nombreRuta} ${una.inicioProgramado}`, muestras: muestras.length, distanciaMediaRutaM: +(dist.reduce((a, b) => a + b, 0) / dist.length).toFixed(1), percentil95M: +dist.sort((a, b) => a - b)[Math.floor(dist.length * 0.95)].toFixed(1), velocidadMaxKmh: +Math.max(...vel).toFixed(1) };
// Aislamiento por actor.
r.aislamiento = {
  supervisorRO_jornadasPropias: (await get(sup, '/empresa/jornadas?desplazamiento=0')).j.jornadas.every(j => j.empresa.includes('Recolecta')),
  supervisorRO_monitoreoMunicipal: (await get(sup, '/monitoreo/jornadas')).s,
  supervisorRO_reportesMunicipales: (await get(sup, `/reportes-servicio/resumen?desde=${hace}&hasta=${hoy}`)).s,
  supervisorAG_periodoAjeno: (await get(sup2, `/empresa/periodos/${(await get(sup, '/empresa/mi-contexto')).j[0].id}/monitoreo`)).s,
  supervisorRO_gpsPropio: (await get(sup, `/empresa/periodos/${(await get(sup, '/empresa/mi-contexto')).j[0].id}/monitoreo`)).s,
  autoridad_gestionUsuarios: (await get(aut, '/administracion/identidad/usuarios')).s,
  conductor_reportes: (await get(await login('mchoque'), `/reportes-servicio/resumen?desde=${hace}&hasta=${hoy}`)).s,
};
console.log(JSON.stringify(r, null, 1));
