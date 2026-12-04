// Verificación de SOLO LECTURA del servicio QA reservado para la QA física Android (protocolo Redmi 15C, CU-13/CU-14):
// cuenta qa_a5b, vehículo SYNTHETIC-QA-B, jornada determinista «jornada-b-sucesora» del seed QA, sin eventos ni GPS.
// Falla (sin modificar nada) si el servicio ya se ejecutó: elegir otra operación elegible mediante la planificación existente.
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { dirLocal, instancia } from '../comun/entorno.mjs';

const qa = path.join(dirLocal, 'qa');
const clave = readFileSync(path.join(qa, 'ACCESOS_QA_LOCAL.md'), 'utf8').match(/Clave EXACTA[^`]+`([^`]+)`/)[1];
const api = `http://127.0.0.1:${instancia.qaApi}/api`;
const id = '6915d8ec-59c7-56bd-bc8f-b50d408a0d4c'; // uuid5(URL, 'gamw-synthetic-qa-v1/jornada-b-sucesora')
const r = await fetch(api + '/autenticacion/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ nombreUsuario: 'qa_a5b', contrasena: clave }) });
assert.equal(r.status, 200, 'Ingreso qa_a5b');
const sesion = await r.json();
for (const k of ['tokenAcceso', 'expiraEn', 'usuarioId', 'personaNaturalId', 'nombreUsuario']) assert.equal(typeof sesion[k], 'string', k);
assert.notEqual(sesion.cambioContrasenaRequerido, true);
const get = async p => { const x = await fetch(api + p, { headers: { Authorization: 'Bearer ' + sesion.tokenAcceso } }); assert.equal(x.status, 200, p); return x.json(); };
const j = (await get('/mis-jornadas')).find(j => j.jornadaId === id);
assert.ok(j, 'Servicio QA aislado accesible');
assert.equal(j.vigenteHasta, null);
assert.equal(j.contextoOperativo.vehiculo.placa, 'SYNTHETIC-QA-B');
const ejecucion = await get(`/mis-jornadas/${id}/ejecucion?asignacionId=${j.asignacionJornadaId}`);
assert.equal(ejecucion.inicio, null, 'El servicio ya tiene INICIO: elegir otra operación elegible');
assert.equal(ejecucion.fin, null);
const estado = { cuenta: 'qa_a5b', servicio: id, asignacion: j.asignacionJornadaId, placa: j.contextoOperativo.vehiculo.placa, inicioProgramado: j.inicioProgramado, finProgramado: j.finProgramado, verificadoEn: new Date().toISOString() };
writeFileSync(path.join(qa, 'servicio-movil.json'), JSON.stringify(estado, null, 1));
console.log(JSON.stringify({ cuenta: estado.cuenta, placa: estado.placa, servicio: id, eventos: 0 }));
