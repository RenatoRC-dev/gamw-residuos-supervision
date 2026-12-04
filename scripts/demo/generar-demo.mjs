// Dataset DEMO coherente de CiviTraza (ficticio, no pertenece al GAMW). Genera demo-seed.sql para gamw_demo_local.
// Idempotente: UUID deterministas + ON CONFLICT DO NOTHING; la primera siembra fija las fechas relativas (America/La_Paz).
// GPS SIMULADO sobre rutas por calles (rutas-warnes.json); nunca se presenta como evidencia de dispositivo físico.
import { createHash } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
if(process.argv.includes('--territorial')||process.argv.includes('--verificar-territorial')){await (await import('./territorial-datos.mjs')).prepararTerritorio({escribir:process.argv.includes('--aplicar'),soloVerificar:process.argv.includes('--verificar-territorial'),validarGeneracion:process.argv.includes('--validar-generacion'),emitirSql:process.argv.includes('--guardar-sql')});process.exit(0);}
import { dirDemo, dirDatosDemo, claveDemo, instancia } from '../comun/entorno.mjs';
// Salidas (SQL generado, accesos con la clave local) en .local/demo; geometrías cacheadas versionadas en scripts/demo/datos.
const dir = dirDemo;
const rutasFx = JSON.parse(await readFile(new URL('rutas-warnes.json', dirDatosDemo), 'utf8'));
const HASH = (await readFile(new URL('hash-demo.txt', dir), 'utf8')).trim();
const uuid = n => { const h = createHash('sha1').update('civitraza-demo:' + n).digest('hex'); return `${h.slice(0, 8)}-${h.slice(8, 12)}-5${h.slice(13, 16)}-${(8 + (parseInt(h[16], 16) & 3)).toString(16)}${h.slice(17, 20)}-${h.slice(20, 32)}`; };
let semilla = 20261202; const azar = () => { semilla = (semilla * 1103515245 + 12345) % 2147483648; return semilla / 2147483648; };
const entre = (a, b) => a + azar() * (b - a), elegir = a => a[Math.floor(azar() * a.length)];
const q = v => v === null || v === undefined ? 'NULL' : typeof v === 'number' || typeof v === 'boolean' ? String(v) : `'${String(v).replaceAll("'", "''")}'`;
const sql = [];
const ins = (tabla, fila) => sql.push(`INSERT INTO ${tabla} (${Object.keys(fila).join(',')}) VALUES (${Object.values(fila).map(v => v?.sql ?? q(v)).join(',')}) ON CONFLICT DO NOTHING;`);
const punto = (lon, lat) => ({ sql: `ST_SetSRID(ST_MakePoint(${lon.toFixed(7)},${lat.toFixed(7)}),4326)` });
const linea = c => ({ sql: `ST_GeomFromText('LINESTRING(${c.map(p => `${p[0]} ${p[1]}`).join(',')})',4326)` });
const poligono = c => ({ sql: `ST_GeomFromText('POLYGON((${c.map(p => `${p[0]} ${p[1]}`).join(',')}))',4326)` });
// Fechas locales de Bolivia (UTC−04:00 fijo, sin horario de verano).
// DEMO_FECHA_REFERENCIA (ISO, p. ej. 2026-12-04T10:00:00-04:00) fija el «ahora» para un dataset de fecha de referencia;
// sin ella, la primera siembra usa la fecha actual (las siguientes no cambian nada: idempotente).
const ahora = process.env.DEMO_FECHA_REFERENCIA ? new Date(process.env.DEMO_FECHA_REFERENCIA) : new Date();
if (Number.isNaN(ahora.getTime())) throw new Error('DEMO_FECHA_REFERENCIA inválida');
const hoyLocal = new Date(ahora.getTime() - 4 * 3600000).toISOString().slice(0, 10);
const local = (dia, hh, mm = 0) => new Date(`${dia}T${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}:00-04:00`);
const diaRel = d => new Date(Date.parse(hoyLocal + 'T12:00:00Z') + d * 86400000).toISOString().slice(0, 10);
const iso = d => d.toISOString();
const BASE = '2025-01-02T08:00:00-04:00';

// ---------- Personas, cuentas y permisos (nombres ficticios) ----------
const MUN = {
  admin: ['CORRECTIVA_CONSULTAR', 'EMPRESAS_CONSULTAR', 'EMPRESAS_GESTIONAR', 'JORNADAS_ASIGNAR', 'JORNADAS_CONSULTAR', 'JORNADAS_PROGRAMAR', 'PERIODOS_CONSULTAR', 'PERIODOS_GESTIONAR', 'PERMISOS_ADMINISTRAR', 'PERSONAS_CONSULTAR', 'PERSONAS_GESTIONAR', 'RUTAS_CONSULTAR', 'RUTAS_GESTIONAR', 'REFERENCIA_ESPACIAL_CONSULTAR', 'REFERENCIA_ESPACIAL_GESTIONAR', 'USUARIOS_CONSULTAR', 'USUARIOS_GESTIONAR', 'VEHICULOS_CONSULTAR', 'VEHICULOS_GESTIONAR', 'MONITOREO_JORNADA_CONSULTAR', 'TRAYECTORIA_JORNADA_CONSULTAR', 'FISCALIZACION_CONSULTAR', 'RECLAMO_CONSULTAR', 'PUNTO_CRITICO_CONSULTAR'],
  autoridad: ['CORRECTIVA_CONSULTAR', 'EMPRESAS_CONSULTAR', 'FISCALIZACION_CONSULTAR', 'GPS_COINCIDENCIAS_REVISAR', 'GPS_DESVIOS_REVISAR', 'GPS_INTEGRIDAD_REVISAR', 'JORNADAS_CONSULTAR', 'MONITOREO_JORNADA_CONSULTAR', 'PERIODOS_CONSULTAR', 'PERSONAS_CONSULTAR', 'PUNTO_CRITICO_CONSULTAR', 'RECLAMO_CONSULTAR', 'REFERENCIA_ESPACIAL_CONSULTAR', 'RUTAS_CONSULTAR', 'TRAYECTORIA_JORNADA_CONSULTAR', 'VEHICULOS_CONSULTAR'],
  fiscalizador: ['CORRECTIVA_CONSULTAR', 'CORRECTIVA_SOLICITAR', 'CORRECTIVA_VERIFICAR', 'EMPRESAS_CONSULTAR', 'FISCALIZACION_CONSULTAR', 'GPS_COINCIDENCIAS_REVISAR', 'GPS_DESVIOS_REVISAR', 'GPS_INTEGRIDAD_REVISAR', 'INSPECCION_REGISTRAR', 'JORNADAS_CONSULTAR', 'MONITOREO_JORNADA_CONSULTAR', 'PERIODOS_CONSULTAR', 'PERSONAS_CONSULTAR', 'PUNTO_CRITICO_CONSULTAR', 'PUNTO_CRITICO_REGISTRAR', 'RECLAMO_CONSULTAR', 'RECLAMO_REGISTRAR', 'RECLAMO_REVISAR', 'REFERENCIA_ESPACIAL_CONSULTAR', 'REFERENCIA_ESPACIAL_GESTIONAR', 'RUTAS_CONSULTAR', 'TRAYECTORIA_JORNADA_CONSULTAR', 'VEHICULOS_CONSULTAR'],
};
const PER_SUP = ['CORRECTIVA_CONSULTAR', 'CORRECTIVA_RESPONDER', 'JORNADA_ASIGNAR', 'JORNADA_PROGRAMAR', 'JORNADA_REPROGRAMAR', 'PLANIFICACION_CONSULTAR', 'PERSONAL_EMPRESA_GESTIONAR', 'GPS_EMPRESA_CONSULTAR'];
const personas = [
  ['mvaca', 'María Elena', 'Vaca', 'Suárez', 'admin', 'Jefa de la Unidad de Aseo Urbano (administración)'],
  ['jrojas', 'Jorge Luis', 'Rojas', 'Paz', 'autoridad', 'Director de Servicios Municipales'],
  ['acuellar', 'Ana Lucía', 'Cuéllar', 'Montaño', 'autoridad', 'Responsable de Medio Ambiente'],
  ['rsalvatierra', 'Roberto', 'Salvatierra', 'Égüez', 'fiscalizador', 'Fiscalizador de campo'],
  ['pmendez', 'Patricia', 'Méndez', 'Rivero', 'fiscalizador', 'Fiscalizadora de campo'],
  ['ljusiniano', 'Luis Fernando', 'Justiniano', 'Áñez', 'fiscalizador', 'Fiscalizador de campo'],
  ['cvillarroel', 'Carla', 'Villarroel', 'Gutiérrez', 'fiscalizador', 'Fiscalizadora de campo'],
  ['nmoreno', 'Nelly', 'Moreno', 'Ardaya', 'fiscalizador', 'Fiscalizadora de campo'],
  ['gsoliz', 'Gabriel', 'Soliz', 'Antezana', 'autoridad', 'Analista de servicios municipales'],
];
const EMPRESAS = [
  { clave: 'ro', razon: 'Recolecta Oriente S.R.L.', comercial: 'Recolecta Oriente', nit: '4021558016', sup: ['dgarcia', 'Daniel', 'García', 'Terrazas'],
    cond: [['Marcelo', 'Choque', 'Mamani'], ['Freddy', 'Arteaga', 'Soliz'], ['Wilson', 'Pedraza', 'Vargas'], ['Rubén', 'Ortiz', 'Cuéllar'], ['Javier', 'Saucedo', 'Roca'], ['Edwin', 'Flores', 'Quispe'], ['Hugo', 'Antelo', 'Vaca']],
    placas: ['2841-KDF', '2842-KDF', '3105-LBR', '3106-LBR', '3377-LCH', '3378-LCH'], rutas: ['WAR-C01', 'WAR-C02', 'WAR-N03', 'WAR-N04', 'WAR-E09'] },
  { clave: 'ag', razon: 'Ambiental Guapay S.A.', comercial: 'Ambiental Guapay', nit: '5017764019', sup: ['srocha', 'Silvia', 'Rocha', 'Lijerón'],
    cond: [['Álvaro', 'Gutiérrez', 'Méndez'], ['Ramiro', 'Suárez', 'Ibáñez'], ['Óscar', 'Nogales', 'Peña'], ['Germán', 'Hurtado', 'Pinto'], ['Mario', 'Céspedes', 'Rojas'], ['Néstor', 'Zabala', 'Chávez'], ['Iván', 'Paz', 'Durán']],
    placas: ['4210-KPA', '4211-KPA', '4518-LGT', '4519-LGT', '4733-LMN', '4734-LMN'], rutas: ['WAR-S05', 'WAR-S06', 'WAR-O07', 'WAR-O08', 'WAR-SO10'] },
];
const usuarios = {}; const accesos = [];
let ci = 6200100;
function persona(clave, nombres, ap, am, creado = BASE) {
  const id = uuid('persona:' + clave);
  ins('persona_natural', { id, ci: `${ci++} SC`, nombres, apellido_paterno: ap, apellido_materno: am, telefono: `7${Math.floor(1000000 + azar() * 8999999)}`, activo: true, creado_en: creado, actualizado_en: creado });
  return id;
}
function cuenta(login, personaId, perfil) {
  const id = uuid('usuario:' + login); usuarios[login] = id;
  ins('usuario', { id, persona_natural_id: personaId, nombre_usuario: login, contrasena_hash: HASH, activo: true, creado_en: BASE, actualizado_en: BASE });
  accesos.push([login, perfil]); return id;
}
for (const [login, n, ap, am, perfil, cargo] of personas) {
  const uid = cuenta(login, persona(login, n, ap, am), `${cargo} (${perfil})`);
  for (const p of MUN[perfil]) ins('concesion_permiso', { id: uuid(`cp:${login}:${p}`), usuario_id: uid, permiso: p, alcance: 'MUNICIPAL_GAMW', otorgado_en: BASE, operador_local: 'DEMO', motivo: `Entorno de demostración: perfil ${perfil}` });
}
// ---------- Empresas, períodos, personal y flota ----------
for (const e of EMPRESAS) {
  e.id = uuid('empresa:' + e.clave);
  ins('empresa_operadora', { id: e.id, nit: e.nit, razon_social: e.razon, nombre_comercial: e.comercial, activo: true, creado_en: BASE, actualizado_en: BASE });
  e.periodoHist = uuid('periodo:hist:' + e.clave); e.periodo = uuid('periodo:act:' + e.clave);
  ins('periodo_servicio', { id: e.periodoHist, empresa_operadora_id: e.id, fecha_inicio: '2025-01-01', fecha_fin: '2025-12-31', activo: true, creado_en: BASE, actualizado_en: BASE });
  ins('periodo_servicio', { id: e.periodo, empresa_operadora_id: e.id, fecha_inicio: '2026-01-01', fecha_fin: '2027-06-30', activo: true, creado_en: '2025-12-15T09:00:00-04:00', actualizado_en: '2025-12-15T09:00:00-04:00' });
  const vinc = (clave, pid, funcion) => { const id = uuid(`vpe:${e.clave}:${clave}`); ins('vinculo_persona_empresa', { id, persona_id: pid, empresa_operadora_id: e.id, fecha_inicio: '2025-01-01', activo: true, creado_en: BASE, actualizado_en: BASE });
    ins('vinculo_persona_funcion', { vinculo_persona_empresa_id: id, funcion_operativa_id: funcion }); return id; };
  const [sl, sn, sap, sam] = e.sup; const sp = persona(sl, sn, sap, sam); vinc(sl, sp, '00000000-0000-4000-8000-000000000002');
  e.supervisor = cuenta(sl, sp, `Supervisor/a de ${e.comercial}`);
  e.concesiones = {};
  for (const p of PER_SUP) { const id = uuid(`cpo:${e.clave}:${p}`); e.concesiones[p] = id;
    ins('concesion_periodo_operador', { id, usuario_id: e.supervisor, periodo_servicio_id: e.periodo, permiso: p, incluye_historico: true, otorgado_en: '2026-01-01T08:00:00-04:00', operador_local: 'DEMO',
      motivo: p === 'GPS_EMPRESA_CONSULTAR' ? 'Demostración: consulta GPS de la propia empresa (propuesta PO, D1 pendiente)' : 'Entorno de demostración: supervisor de empresa' }); }
  e.conductores = e.cond.map(([n, ap, am], i) => { const login = `${n[0]}${ap}`.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, ''); const pid = persona(login, n, ap, am);
    const vinculo = vinc(login, pid, '00000000-0000-4000-8000-000000000001'); const uid = i < 6 ? cuenta(login, pid, `Conductor/a de ${e.comercial}`) : null; return { login, pid, vinculo, uid, nombre: `${n} ${ap}` }; }).filter(c => c.uid);
  e.vehiculos = e.placas.map((placa, i) => { const id = uuid('vehiculo:' + placa); ins('vehiculo', { id, placa, anio: 2019 + (i % 5), capacidad_carga_kg: [8000, 10000, 12000][i % 3], capacidad_volumen_m3: [15, 18, 21][i % 3], activo: true, creado_en: BASE, actualizado_en: BASE });
    const vv = uuid(`vve:${e.clave}:${placa}`); ins('vinculo_vehiculo_empresa', { id: vv, vehiculo_id: id, empresa_operadora_id: e.id, fecha_inicio: '2025-01-01', activo: true, creado_en: BASE, actualizado_en: BASE }); return { id, placa, vv }; });
}
// ---------- Rutas y versiones (geometría por calles OSRM/OSM) ----------
const cambio = local(diaRel(-15), 0, 0);
const rutas = {};
for (const r of rutasFx.rutas) {
  const id = uuid('ruta:' + r.codigo); ins('ruta', { id, codigo: r.codigo, nombre: r.nombre, activo: true, creado_en: '2025-06-01T08:00:00-04:00', actualizado_en: '2025-06-01T08:00:00-04:00' });
  const vs = r.versiones.map((v, i) => { const vid = uuid(`rv:${r.codigo}:${v.numero}`); const desde = i === 0 ? '2025-06-01T08:00:00-04:00' : iso(cambio); const hasta = i < r.versiones.length - 1 ? iso(cambio) : null;
    ins('ruta_version', { id: vid, ruta_id: id, numero_version: v.numero, geometria: linea(v.geometria.coordinates), vigente_desde: desde, vigente_hasta: hasta, motivo_cambio: i === 0 ? 'Itinerario inicial digitalizado por calles' : 'Ajuste de itinerario por cambio de sentido de circulación', creado_en: desde });
    return { id: vid, numero: v.numero, coords: v.geometria.coordinates, desde: Date.parse(desde), hasta: hasta ? Date.parse(hasta) : Infinity, longitud: v.longitudMetros }; });
  rutas[r.codigo] = { id, nombre: r.nombre, versiones: vs, desvio: r.desvio && !r.desvio.errores.length ? r.desvio.geometria.coordinates : null };
}
const version = (codigo, t) => rutas[codigo].versiones.find(v => t >= v.desde && t < v.hasta) ?? rutas[codigo].versiones.at(-1);
// ---------- Referencias espaciales: 24 puntos de control y 8 geocercas ----------
const NOMBRES_PC = ['Mercado', 'Unidad educativa', 'Centro de salud', 'Plaza', 'Cancha deportiva', 'Iglesia', 'Terminal', 'Feria barrial'];
const enFraccion = (c, f) => c[Math.min(c.length - 1, Math.floor(c.length * f))];
let nPc = 0, nGc = 0;
Object.entries(rutas).forEach(([codigo, r], i) => {
  const v = r.versiones.at(-1);
  const fracciones = i < 4 ? [0.2, 0.5, 0.8] : [0.3, 0.7];
  for (const f of fracciones) { if (nPc >= 24) break; const [lon, lat] = enFraccion(v.coords, f); const rid = uuid(`ref:pc:${codigo}:${f}`);
    ins('referencia_espacial', { id: rid }); ins('referencia_espacial_version', { id: uuid(`refv:pc:${codigo}:${f}`), referencia_id: rid, numero_version: 1, ruta_version_id: v.id, nombre: `${NOMBRES_PC[nPc % 8]} · ${codigo}`, tipo: 'PUNTO', geometria: punto(lon, lat), radio_metros: 40, vigente_desde: iso(new Date(Math.max(v.desde, Date.parse('2025-06-01T08:00:00-04:00')) + 3600000)), motivo: 'Punto de control de referencia (demostración)', creado_por: usuarios.mvaca }); nPc++; }
  if (nGc < 8 && i !== 9 && i !== 7) { const [lon, lat] = enFraccion(v.coords, 0.6), d = 0.0011; const rid = uuid(`ref:gc:${codigo}`);
    ins('referencia_espacial', { id: rid }); ins('referencia_espacial_version', { id: uuid(`refv:gc:${codigo}`), referencia_id: rid, numero_version: 1, ruta_version_id: v.id, nombre: `Zona de atención ${r.nombre.split('·')[0].trim()}`, tipo: 'GEOCERCA',
      geometria: poligono([[lon - d, lat - d], [lon + d, lat - d], [lon + d, lat + d], [lon - d, lat + d], [lon - d, lat - d]].map(p => [+p[0].toFixed(6), +p[1].toFixed(6)])), radio_metros: null, vigente_desde: iso(new Date(Math.max(v.desde, Date.parse('2025-06-01T08:00:00-04:00')) + 3600000)), motivo: 'Geocerca de referencia (demostración)', creado_por: usuarios.mvaca }); nGc++; }
});
// ---------- Jornadas, asignaciones, ejecución y GPS simulado ----------
const metros = (a, b) => { const r = 6371008.8, t = Math.PI / 180, x = Math.sin((b[1] - a[1]) * t / 2) ** 2 + Math.cos(a[1] * t) * Math.cos(b[1] * t) * Math.sin((b[0] - a[0]) * t / 2) ** 2; return 2 * r * Math.asin(Math.sqrt(x)); };
function recorrer(coords, inicioMs, opciones) {
  // Avance por la polilínea a 2–4 m/s, detenciones de recolección de 20–60 s cada ~250 m, muestra cada 10 s; ruido según precisión. Sin "snap".
  const muestras = []; let t = inicioMs, seg = 0, pos = 0, hastaParada = entre(180, 320), detenido = 0;
  const tramo = coords.slice(1).map((c, i) => metros(coords[i], c));
  while (seg < tramo.length) {
    if (detenido > 0) detenido -= 10; else { let avance = entre(2, 4.2) * 10; hastaParada -= avance;
      if (hastaParada <= 0) { detenido = entre(20, 60); hastaParada = entre(180, 320); }
      while (avance > 0 && seg < tramo.length) { const resto = tramo[seg] - pos; if (avance < resto) { pos += avance; avance = 0; } else { avance -= resto; seg++; pos = 0; } } }
    if (seg >= tramo.length) break;
    const a = coords[seg], b = coords[seg + 1], f = tramo[seg] ? pos / tramo[seg] : 0;
    const precision = azar() < 0.06 ? entre(25, 60) : entre(3, 15), ruido = precision / 3 / 111320;
    muestras.push({ t, lon: a[0] + (b[0] - a[0]) * f + (azar() - 0.5) * 2 * ruido, lat: a[1] + (b[1] - a[1]) * f + (azar() - 0.5) * 2 * ruido, precision: +precision.toFixed(1) });
    t += 10000; if (opciones?.hasta && t > opciones.hasta) break;
  }
  return muestras;
}
const INCIDENCIAS = ['Contenedor desbordado; se recolectó el excedente en un segundo paso.', 'Calle cerrada por obra vial; se tomó la calle paralela.', 'Vehículo estacionado impidió el acceso a la esquina.', 'Falla menor en el sistema de compactación; se reanudó tras 20 minutos.', 'Residuos voluminosos (muebles) fuera del horario; se informó a la unidad municipal.', 'Lluvia intensa redujo la velocidad del recorrido.', 'Vecinos solicitaron recolección en un pasaje no incluido en el itinerario.'];
const LUGARES = ['Esquina de la plaza', 'Frente al mercado', 'Pasaje interior', 'Avenida principal', 'Cerca de la unidad educativa', 'Calle sin pavimento'];
const cont = { jornadas: 0, asignaciones: 0, eventos: 0, gps: 0, incidencias: 0, inspecciones: 0, reclamos: 0, correctivas: 0, respuestas: 0, revisiones: 0 };
const jornadasPasadas = [];
const turnos = [[6, 0], [14, 30]];
for (let d = -30; d <= 3; d++) {
  const dia = diaRel(d);
  for (const e of EMPRESAS) for (let k = 0; k < 2; k++) {
    if (d > 0 && k === 1) continue; // futuras: un turno por empresa
    const codigo = e.rutas[(d + 30 + k * 2) % e.rutas.length], [hh, mm] = turnos[k];
    const inicio = local(dia, hh, mm), fin = new Date(inicio.getTime() + 4 * 3600000), v = version(codigo, inicio.getTime());
    const jid = uuid(`jornada:${e.clave}:${dia}:${k}`), creada = new Date(inicio.getTime() - 2 * 86400000);
    ins('jornada', { id: jid, periodo_servicio_id: e.periodo, ruta_version_id: v.id, inicio_programado: iso(inicio), fin_programado: iso(fin), jornada_antecedente_id: null, motivo_reprogramacion: null, vigente: true, creado_en: iso(creada), actualizado_en: iso(creada) });
    cont.jornadas++;
    if (d > 1) continue; // programadas sin recursos aún
    const veh = e.vehiculos[(d + 30 + k * 3) % e.vehiculos.length], cond = e.conductores[(d + 30 + k) % e.conductores.length];
    const aid = uuid(`asig:${jid}`), asignada = new Date(inicio.getTime() - 86400000);
    ins('asignacion_jornada', { id: aid, jornada_id: jid, vinculo_vehiculo_empresa_id: veh.vv, vinculo_persona_empresa_id: cond.vinculo, vigente_desde: iso(asignada), creado_en: iso(asignada) }); cont.asignaciones++;
    const ahoraMs = ahora.getTime();
    if (inicio.getTime() > ahoraMs - 20 * 60000) {
      // Jornada de hoy en curso: si el turno ya empezó, se simula ejecución hasta hace 2 minutos (sin FIN).
      if (!(d === 0 && inicio.getTime() < ahoraMs)) continue;
    }
    const escenario = azar(); const sinInicio = d < 0 && escenario < 0.04;
    if (sinInicio) { jornadasPasadas.push({ jid, aid, e, cond, veh, inicio, codigo, sinEjecucion: true }); continue; }
    const iniReal = new Date(inicio.getTime() + entre(2, 14) * 60000);
    if (iniReal.getTime() > ahoraMs - 5 * 60000) continue; // nunca capturas futuras
    const enCurso = iniReal.getTime() + 4 * 3600000 > ahoraMs;
    const usarDesvio = rutas[codigo].desvio && escenario > 0.86;
    let muestras = recorrer(usarDesvio ? rutas[codigo].desvio : v.coords, iniReal.getTime() + 60000, { hasta: enCurso ? ahoraMs - 120000 : null });
    const hueco = escenario > 0.62 && escenario < 0.80; // intervalo sin muestras de 4–12 min
    if (hueco && muestras.length > 60) { const a = Math.floor(muestras.length * entre(0.3, 0.6)); muestras.splice(a, Math.floor(entre(24, 72))); }
    const parcial = escenario >= 0.80 && escenario < 0.86; // grabación parcial: solo la primera mitad
    if (parcial) muestras = muestras.slice(0, Math.floor(muestras.length * 0.5));
    const sincroTardia = escenario >= 0.04 && escenario < 0.14;
    const finReal = enCurso ? null : new Date((muestras.at(-1)?.t ?? iniReal.getTime() + 3600000) + entre(3, 12) * 60000);
    ins('evento_ejecucion_jornada', { id: uuid(`ev:ini:${jid}`), evento_cliente_id: uuid(`evc:ini:${jid}`), jornada_id: jid, asignacion_jornada_id: aid, tipo_evento: 'INICIO', capturado_en: iso(iniReal), recibido_en: iso(new Date(iniReal.getTime() + entre(3, 40) * 1000)), usuario_id: cond.uid }); cont.eventos++;
    if (finReal) { ins('evento_ejecucion_jornada', { id: uuid(`ev:fin:${jid}`), evento_cliente_id: uuid(`evc:fin:${jid}`), jornada_id: jid, asignacion_jornada_id: aid, tipo_evento: 'FIN', capturado_en: iso(finReal), recibido_en: iso(new Date(finReal.getTime() + (sincroTardia ? entre(1, 3) * 3600000 : entre(5, 60) * 1000))), usuario_id: cond.uid }); cont.eventos++; }
    muestras.forEach((m, i) => { const tardia = sincroTardia && i > muestras.length * 0.4;
      ins('posicion_gps', { id: uuid(`gps:${jid}:${i}`), captura_id: uuid(`cap:${jid}:${i}`), jornada_id: jid, asignacion_jornada_id: aid, usuario_id: cond.uid, capturado_en: iso(new Date(m.t)),
        recibido_en: iso(new Date(m.t + (tardia ? (finReal ? finReal.getTime() - m.t : 0) + entre(1, 2) * 3600000 : entre(4, 25) * 1000))).replace(/.*/, x => Date.parse(x) > ahoraMs ? iso(new Date(ahoraMs - 30000)) : x), geometria: punto(m.lon, m.lat), precision_metros: m.precision }); cont.gps++; });
    if (finReal) jornadasPasadas.push({ jid, aid, e, cond, veh, inicio, iniReal, finReal, muestras, codigo });
  }
}
// ---------- Incidencias, inspecciones, reclamos y actuaciones (relacionadas con jornadas reales) ----------
const fiscalizadores = ['rsalvatierra', 'pmendez', 'ljusiniano', 'cvillarroel'];
const ejecutadas = jornadasPasadas.filter(j => !j.sinEjecucion && j.muestras.length > 20);
const incid = [], insp = [];
for (let i = 0; i < 25; i++) { const j = ejecutadas[(i * 7) % ejecutadas.length], m = j.muestras[Math.floor(j.muestras.length * entre(0.2, 0.8))], id = uuid(`inc:${i}`);
  ins('incidencia_operativa', { id, solicitud_id: uuid(`inc-sol:${i}`), huella_solicitud: 'DEMO', jornada_id: j.jid, asignacion_jornada_id: j.aid, usuario_id: j.cond.uid, ocurrida_en: iso(new Date(m.t)), registrada_en: iso(new Date(Math.min(m.t + entre(1, 20) * 60000, ahora.getTime() - 60000))), descripcion: elegir(INCIDENCIAS), evidencia_declarada: 'Registro del conductor desde la aplicación móvil (demostración).', lugar_descripcion: elegir(LUGARES) });
  incid.push({ id, j, t: m.t }); cont.incidencias++; }
const OBS = ['Se verificó el paso del camión por el sector; contenedores vacíos al momento de la visita.', 'Acumulación residual en la esquina; se registra para seguimiento.', 'Vecinos indican recolección en horario habitual; sin observaciones adicionales.', 'Presencia de residuos dispersos tras el paso; se recomienda revisar barrido.', 'Punto de acopio limpio y ordenado.'];
for (let i = 0; i < 20; i++) { const j = ejecutadas[(i * 5 + 3) % ejecutadas.length], m = j.muestras[Math.floor(j.muestras.length * entre(0.3, 0.9))], id = uuid(`insp:${i}`), t = Math.min(m.t + entre(10, 90) * 60000, ahora.getTime() - 1800000);
  ins('inspeccion', { id, solicitud_id: uuid(`insp-sol:${i}`), huella_solicitud: 'DEMO', jornada_id: j.jid, inspector_usuario_id: usuarios[fiscalizadores[i % 4]], realizada_en: iso(new Date(t)), registrada_en: iso(new Date(t + 15 * 60000)), lugar_descripcion: elegir(LUGARES), geometria: punto(m.lon + 0.0001, m.lat), observaciones: elegir(OBS) });
  insp.push({ id, j, t }); cont.inspecciones++; }
const CANALES = ['Línea telefónica municipal', 'Ventanilla de atención ciudadana', 'WhatsApp institucional', 'Nota escrita'];
const RECL = ['El camión no pasó por la calle en el horario habitual.', 'Bolsas acumuladas en la esquina desde hace dos días.', 'El camión pasó antes del horario y no se alcanzó a sacar la basura.', 'Residuos derramados durante la recolección.', 'Solicitud de recolección en pasaje sin acceso vehicular.'];
for (let i = 0; i < 18; i++) { const j = ejecutadas[(i * 3 + 1) % ejecutadas.length], vinculada = i % 3 !== 2, m = j.muestras[Math.floor(j.muestras.length / 2)], t = (j.finReal?.getTime() ?? j.inicio.getTime()) + entre(2, 20) * 3600000;
  ins('reclamo_institucional', { id: uuid(`rec:${i}`), solicitud_id: uuid(`rec-sol:${i}`), huella_solicitud: 'DEMO', canal_declarado: elegir(CANALES), recibido_en: iso(new Date(Math.min(t, ahora.getTime() - 3600000))), descripcion: elegir(RECL), lugar_descripcion: elegir(LUGARES), referencias_origen: vinculada ? 'Relacionado por el operador municipal con la jornada del sector y fecha indicados.' : '', geometria: punto(m.lon, m.lat), jornada_id: vinculada ? j.jid : null, usuario_id: usuarios[fiscalizadores[i % 4]], registrado_en: iso(new Date(Math.min(t + 600000, ahora.getTime() - 1800000))) });
  cont.reclamos++;
  if (i % 4 === 0) { ins('revision_reclamo', { id: uuid(`rev:${i}`), solicitud_id: uuid(`rev-sol:${i}`), huella_solicitud: 'DEMO', reclamo_id: uuid(`rec:${i}`), usuario_id: usuarios[fiscalizadores[(i + 1) % 4]], observaciones: 'Se revisó el antecedente y la trayectoria registrada; queda en seguimiento sin valoración oficial.', registrada_en: iso(new Date(Math.min(t + 86400000, ahora.getTime() - 900000))) }); cont.revisiones++; } }
for (let i = 0; i < 12; i++) { const base = i < 7 ? incid[i * 3] : insp[(i - 7) * 3], j = base.j, t = Math.min(base.t + entre(2, 24) * 3600000, ahora.getTime() - 7200000), aid2 = uuid(`acc:${i}`);
  ins('accion_correctiva', { id: aid2, solicitud_id: uuid(`acc-sol:${i}`), huella_solicitud: 'DEMO', jornada_id: j.jid, usuario_id: usuarios[fiscalizadores[i % 4]], ...(i < 7 ? { incidencia_id: base.id } : { inspeccion_id: base.id }),
    descripcion: i < 7 ? 'Solicitar a la empresa informe de atención del hecho registrado y medidas para evitar su repetición.' : 'Solicitar a la empresa atención del punto observado en la inspección.', creada_en: iso(new Date(t)), antecedentes: { sql: `'{}'::jsonb` } });
  cont.correctivas++;
  const tr = Math.min(t + entre(4, 30) * 3600000, ahora.getTime() - 3600000);
  if (i % 2 === 0 && tr > t + 1200000) {
    ins('respuesta_correctiva', { id: uuid(`resp:${i}`), accion_id: aid2, usuario_id: j.e.supervisor, comunicada_en: iso(new Date(tr - 600000)), registrada_en: iso(new Date(tr)), descripcion: 'Se instruyó al personal reforzar el recorrido del sector y se realizó una pasada adicional.', evidencia_declarada: 'Informe interno del supervisor (demostración).', solicitud_id: uuid(`resp-sol:${i}`), huella_solicitud: 'DEMO', concesion_periodo_id: j.e.concesiones.CORRECTIVA_RESPONDER });
    cont.respuestas++; } }
// ---------- Salida ----------
const cabecera = [`-- CiviTraza DEMO (ficticio). Generado ${new Date().toISOString()} · base relativa ${hoyLocal} (America/La_Paz).`, `-- Fuente de rutas: ${rutasFx.fuente}.`,
  'BEGIN;', "SET TIME ZONE 'America/La_Paz';", "DO $$ BEGIN IF current_database()<>'gamw_demo_local' THEN RAISE EXCEPTION 'Solo la BD DEMO aislada'; END IF; END $$;",
  'SELECT pg_advisory_xact_lock(20261202,1);',
  // Fechas fijas tras la primera siembra: si ya existe el dataset, no se vuelve a insertar nada (evita mezclar fechas relativas).
  "CREATE TEMP TABLE _demo_existe AS SELECT EXISTS(SELECT 1 FROM empresa_operadora WHERE nit='4021558016') AS si;"];
const cuerpo = sql.map(s => s.replace(/;$/, '') + ' ;').map(s => `${s}`);
await writeFile(new URL('demo-seed.sql', dir), [...cabecera, 'SELECT NOT si AS demo_nuevo FROM _demo_existe \\gset',
  '\\if :demo_nuevo', ...cuerpo, '\\else', "\\echo 'Dataset DEMO ya sembrado: sin cambios (fechas de la primera siembra)'", '\\endif', 'COMMIT;'].join('\n'));
// ---------- Reconciliación RBAC (idempotente, se aplica en cada arranque) ----------
// Mismo mecanismo que QA (UX-02.3+): 5 perfiles versionados, asignaciones por ámbito y facultades del administrador.
// Los permisos explícitos ya sembrados se VINCULAN como soporte de su perfil (soporte_rol_qa): no se duplican ni se convierten
// en «adicionales»; retirar el perfil revoca de inmediato su efecto. Requiere RBAC activo (sin él, las concesiones de perfil no rigen).
const rbac = ['BEGIN;', "SET LOCAL gamw.rbac_qa='on';", "DO $$ BEGIN IF current_database()<>'gamw_demo_local' THEN RAISE EXCEPTION 'Solo la BD DEMO aislada'; END IF; END $$;", 'SELECT pg_advisory_xact_lock(20261202,2);'];
const R = (tabla, fila) => rbac.push(`INSERT INTO ${tabla} (${Object.keys(fila).join(',')}) VALUES (${Object.values(fila).map(v => v?.sql ?? q(v)).join(',')}) ON CONFLICT DO NOTHING;`);
const PERFILES = { a1: ['Administrador municipal', 'MUNICIPAL', MUN.admin, true], a2: ['Autoridad municipal', 'MUNICIPAL', MUN.autoridad, false], a3: ['Fiscalizador municipal', 'MUNICIPAL', MUN.fiscalizador, false],
  a4: ['Supervisor de empresa operadora', 'PERIODO', PER_SUP, false], a5: ['Conductor', 'ASIGNACION', [], false] };
const admin = usuarios.mvaca, motivo = 'Entorno de demostración: perfil funcional';
for (const [k, [nombre, alcance, permisos, protegido]] of Object.entries(PERFILES)) {
  R('rol_qa', { id: uuid('rol:' + k), nombre, alcance, protegido, version_actual: 1 });
  R('version_rol_qa', { rol_id: uuid('rol:' + k), numero: 1, nombre, permisos: { sql: `ARRAY[${permisos.map(q).join(',')}]::text[]` }, actor_id: admin, motivo });
}
const PERFIL_DE = { admin: 'a1', autoridad: 'a2', fiscalizador: 'a3' };
for (const [login, , , , perfil] of personas) {
  R('asignacion_rol_qa', { id: uuid(`asig-rol:${login}`), usuario_id: usuarios[login], rol_id: uuid('rol:' + PERFIL_DE[perfil]), periodo_id: null, incluye_historico: false, actor_id: admin, motivo });
  for (const p of MUN[perfil]) rbac.push(`INSERT INTO soporte_rol_qa (concesion_id,por_periodo,municipal_id,periodo_id) SELECT '${uuid(`cp:${login}:${p}`)}',false,'${uuid(`cp:${login}:${p}`)}',NULL WHERE EXISTS (SELECT 1 FROM concesion_permiso WHERE id='${uuid(`cp:${login}:${p}`)}') ON CONFLICT DO NOTHING;`);
}
// Versión 2 del perfil de supervisor (inmutable, como V26 en QA): aprovisionamiento acotado de cuentas de conductor.
const A4V2 = [...PER_SUP, 'CUENTAS_EMPRESA_APROVISIONAR'];
R('version_rol_qa', { rol_id: uuid('rol:a4'), numero: 2, nombre: PERFILES.a4[0], permisos: { sql: `ARRAY[${A4V2.map(q).join(',')}]::text[]` }, actor_id: admin, motivo: 'Paridad con QA (V26): crear cuentas de conductor del propio período' });
rbac.push(`UPDATE rol_qa SET version_actual=2 WHERE id='${uuid('rol:a4')}' AND version_actual=1;`);
for (const e of EMPRESAS) {
  const cid = uuid(`cpo:${e.clave}:CUENTAS_EMPRESA_APROVISIONAR`);
  R('concesion_periodo_operador', { id: cid, usuario_id: e.supervisor, periodo_servicio_id: e.periodo, permiso: 'CUENTAS_EMPRESA_APROVISIONAR', incluye_historico: true, otorgado_en: '2026-01-01T08:00:00-04:00', operador_local: 'DEMO', motivo: 'Perfil de supervisor (versión 2)' });
  rbac.push(`INSERT INTO soporte_rol_qa (concesion_id,por_periodo,municipal_id,periodo_id) VALUES ('${cid}',true,NULL,'${cid}') ON CONFLICT DO NOTHING;`);
  e.concesiones.CUENTAS_EMPRESA_APROVISIONAR = cid;
}
for (const e of EMPRESAS) {
  R('asignacion_rol_qa', { id: uuid(`asig-rol:${e.sup[0]}`), usuario_id: e.supervisor, rol_id: uuid('rol:a4'), periodo_id: e.periodo, incluye_historico: true, actor_id: admin, motivo });
  for (const p of PER_SUP) rbac.push(`INSERT INTO soporte_rol_qa (concesion_id,por_periodo,municipal_id,periodo_id) SELECT '${e.concesiones[p]}',true,NULL,'${e.concesiones[p]}' WHERE EXISTS (SELECT 1 FROM concesion_periodo_operador WHERE id='${e.concesiones[p]}') ON CONFLICT DO NOTHING;`);
  for (const c of e.conductores) R('asignacion_rol_qa', { id: uuid(`asig-rol:${c.login}`), usuario_id: c.uid, rol_id: uuid('rol:a5'), periodo_id: e.periodo, incluye_historico: false, actor_id: admin, motivo });
  // Facultades de delegación del administrador por período (para asignar perfiles de empresa desde la interfaz).
  // Identificador determinista + ON CONFLICT: una facultad revocada por un administrador NO se recrea al reiniciar.
  for (const p of A4V2) R('facultad_delegacion', { id: uuid(`fac:${e.clave}:${p}`), administrador_id: admin, permiso: p, periodo_servicio_id: e.periodo, permite_historico: true, motivo, operador_local: 'DEMO' });
}
// Facultades municipales del administrador: solo las delegables del catálogo (sin PERMISOS_ADMINISTRAR ni USUARIOS_*).
const DELEGABLES = ['TRAYECTORIA_JORNADA_CONSULTAR', 'MONITOREO_JORNADA_CONSULTAR', 'REFERENCIA_ESPACIAL_CONSULTAR', 'REFERENCIA_ESPACIAL_GESTIONAR', 'GPS_INTEGRIDAD_REVISAR', 'GPS_COINCIDENCIAS_REVISAR', 'GPS_DESVIOS_REVISAR', 'INSPECCION_REGISTRAR', 'FISCALIZACION_CONSULTAR', 'FISCALIZACION_EMITIR', 'CORRECTIVA_CONSULTAR', 'CORRECTIVA_SOLICITAR', 'CORRECTIVA_VERIFICAR', 'RECLAMO_CONSULTAR', 'RECLAMO_REGISTRAR', 'RECLAMO_REVISAR', 'PUNTO_CRITICO_CONSULTAR', 'PUNTO_CRITICO_REGISTRAR', 'PUNTO_CRITICO_VALIDAR', 'EMPRESAS_CONSULTAR', 'EMPRESAS_GESTIONAR', 'PERIODOS_CONSULTAR', 'PERIODOS_GESTIONAR', 'PERSONAS_CONSULTAR', 'PERSONAS_GESTIONAR', 'VEHICULOS_CONSULTAR', 'VEHICULOS_GESTIONAR', 'RUTAS_CONSULTAR', 'RUTAS_GESTIONAR', 'JORNADAS_CONSULTAR', 'JORNADAS_PROGRAMAR', 'JORNADAS_ASIGNAR'];
for (const p of DELEGABLES) R('facultad_delegacion', { id: uuid(`fac:mun:${p}`), administrador_id: admin, permiso: p, periodo_servicio_id: null, permite_historico: false, motivo, operador_local: 'DEMO' });
// Toda reconciliación invalida la caché de accesos efectivos (las sesiones vigentes ven el cambio de inmediato).
rbac.push(`INSERT INTO revision_acceso_qa (usuario_id,revision) SELECT id,1 FROM usuario ON CONFLICT (usuario_id) DO UPDATE SET revision=revision_acceso_qa.revision+1;`, 'COMMIT;');
await writeFile(new URL('demo-rbac.sql', dir), rbac.join('\n'));
await writeFile(new URL('ACCESOS_DEMO.md', dir), `# Accesos DEMO (local, no versionar)\n\nURL: http://127.0.0.1:${instancia.demoWeb}/acceso · API http://127.0.0.1:${instancia.demoApi}/api\nClave común de demostración: ${claveDemo()} (generada localmente; ficticia).\n\n| Usuario | Perfil |\n|---|---|\n${accesos.map(([l, p]) => `| ${l} | ${p} |`).join('\n')}\n`);
console.log(JSON.stringify({ ...cont, personas: personas.length + EMPRESAS.reduce((t, e) => t + 1 + e.cond.length, 0), cuentas: accesos.length, vehiculos: 12, rutas: Object.keys(rutas).length, versiones: Object.values(rutas).reduce((t, r) => t + r.versiones.length, 0), puntosControl: nPc, geocercas: nGc, sentencias: sql.length }));
