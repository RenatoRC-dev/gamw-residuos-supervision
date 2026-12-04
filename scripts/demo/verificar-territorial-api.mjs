// Verificación por la API autorizada del escenario territorial DEMO (colectivas, mapa, aislamiento, PDF/DOCX). Solo lectura.
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import assert from 'node:assert/strict';
import {dirDemo,apiDemo,claveDemo,instancia} from '../comun/entorno.mjs';
const dir=new URL('verificacion/territorial/',dirDemo);await mkdir(dir,{recursive:true});
const m=JSON.parse(await readFile(new URL('territorial-manifiesto.json',dirDemo),'utf8'));
const dia=d=>new Date(Date.parse(m.fechaBase+'T12:00:00Z')+d*86400000).toISOString().slice(0,10);
// Colectiva histórica de referencia: tres días antes de la fecha base (2026-12-01 en el dataset de referencia).
const c=m.colectivas.find(c=>c.fecha===dia(-3)),servicio=c.servicios[4];
const clave=claveDemo(),api=apiDemo;
// Servicio territorial con acción correctiva (para los documentos de fiscalización y correctivas), leído de la BD DEMO local.
const conCorrectiva=JSON.parse(execFileSync('docker',['exec',instancia.contenedor,'psql','-X','-U','postgres','-d','gamw_demo_local','-tAc',
 "SELECT coalesce(json_agg(x),'[]') FROM (SELECT a.jornada_id FROM accion_correctiva a JOIN jornada j ON j.id=a.jornada_id JOIN jornada_colectiva c ON c.id=j.jornada_colectiva_id WHERE c.codigo LIKE 'DEMO-MUN-%' ORDER BY a.creada_en,a.id LIMIT 1) x"],{encoding:'utf8'}))[0]?.jornada_id;
assert.ok(conCorrectiva,'Sin servicio territorial con acción correctiva');
const resultados=[];
async function login(nombreUsuario){const r=await fetch(api+'/autenticacion/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({nombreUsuario,contrasena:clave})});assert.equal(r.status,200,nombreUsuario);return(await r.json()).tokenAcceso;}
async function get(token,path,esperado=200){const t=performance.now(),r=await fetch(api+path,{headers:{Authorization:'Bearer '+token},signal:AbortSignal.timeout(90000)});assert.equal(r.status,esperado,path+' '+await(r.status===esperado?Promise.resolve(''):r.text()));const b=Buffer.from(await r.arrayBuffer());resultados.push({path,status:r.status,ms:Math.round(performance.now()-t),bytes:b.length});return{r,b,json:()=>JSON.parse(b)};}
const admin=await login('mvaca');
const detalle=(await get(admin,'/jornadas-colectivas/'+c.id)).json();assert.equal(detalle.servicios.length,7);
for(const buscar of [c.codigo,'2841-KDF','Flores']){const x=(await get(admin,'/jornadas-colectivas/busqueda?'+new URLSearchParams({desde:c.fecha,hasta:c.fecha,buscar}))).json();assert.ok(x.registros.some(x=>x.id===c.id));assert.ok(x.registros.length<=25);}
const mapa=(await get(admin,`/monitoreo/mapa-dia?fecha=${c.fecha}&jornadaColectivaId=${c.id}`)).json();assert.equal(mapa.jornadas.length,7);await writeFile(new URL('mapa.json',dir),JSON.stringify(mapa));
const hoy=m.colectivas.find(c=>c.clase==='actual');const actual=(await get(admin,`/monitoreo/mapa-dia?fecha=${hoy.fecha}&jornadaColectivaId=${hoy.id}`)).json();assert.equal(actual.jornadas.length,7);
// La colectiva actual no tiene GPS sembrado: sus posiciones las produce el simulador finito. Solo se exigen siete vehículos con
// posición si el simulador ya operó esa colectiva; en una instalación recién sembrada se informa el valor sin exigirlo.
const conPosicion=new Set(actual.jornadas.filter(j=>j.gps.ultimaPosicion).map(j=>j.vehiculoId)).size;
const simulada=JSON.parse(await readFile(new URL('simulador-estado.json',dirDemo),'utf8').catch(()=>'{}')).codigo===hoy.codigo;
if(simulada)assert.equal(conPosicion,7);
console.log(JSON.stringify({colectivaActual:hoy.codigo,vehiculos:actual.jornadas.length,conPosicionGps:conPosicion,simulada}));
const tablero=(await get(admin,`/reportes-servicio/resumen?desde=${c.fecha}&hasta=${c.fecha}`)).json();assert.ok(tablero.recuentos.length>5);await writeFile(new URL('tablero.json',dir),JSON.stringify(tablero,null,1));
for(const user of ['eflores','farteaga','jsaucedo','rortiz','ghurtado','mcespedes','nzabala']){const t=await login(user),asignadas=(await get(t,'/mis-jornadas')).json();assert.ok(JSON.stringify(asignadas).includes(m.colectivas.find(c=>c.clase==='futura').servicios.find(s=>s.conductor===user).jornadaId));}
for(const [user,empresa] of [['dgarcia',m.flota[0].empresa],['srocha',m.flota[4].empresa]]){const t=await login(user),f=m.flota.find(f=>f.empresa===empresa),otra=c.servicios.find(s=>m.flota.find(f=>f.placa===s.placa).empresa!==empresa);
 let desplazamiento=0,propias=[];do{const lista=(await get(t,`/empresa/periodos/${f.periodo}/trayectorias?limite=50&desplazamiento=${desplazamiento}`)).json();assert.ok(lista.jornadas.every(j=>j.periodoServicioId===f.periodo));propias.push(...lista.jornadas);desplazamiento=lista.siguiente;assert.ok(propias.length<=1000);}while(desplazamiento!=null);assert.equal(propias.filter(j=>c.servicios.some(s=>s.jornadaId===j.jornadaId)).length,user==='dgarcia'?4:3);
 await get(t,`/empresa/jornadas/${otra.jornadaId}/trayectoria`,403);
 for(const ext of ['', '/pdf','/docx'])await get(t,'/reportes-servicio/documento'+ext+'?tipo=COLECTIVA&colectivaId='+c.id,403);
}
for(const tipo of ['COLECTIVA','SERVICIO','FISCALIZACION','CORRECTIVAS','CONSOLIDADO']){
 const filtros=tipo==='COLECTIVA'?{colectivaId:c.id}:tipo==='CONSOLIDADO'?{desde:dia(-30),hasta:dia(-1)}:{servicioId:['FISCALIZACION','CORRECTIVAS'].includes(tipo)?conCorrectiva:servicio.jornadaId};
 const q=new URLSearchParams({tipo,...filtros}),d=(await get(admin,'/reportes-servicio/documento?'+q)).json();assert.equal(d.demo,true);assert.equal(d.zona,'America/La_Paz');
 if(tipo==='COLECTIVA')for(const s of c.servicios)assert.ok(JSON.stringify(d).includes(s.placa),s.placa);
 await writeFile(new URL(tipo.toLowerCase()+'.json',dir),JSON.stringify(d,null,1));
 for(const ext of ['pdf','docx']){const {r,b}=await get(admin,'/reportes-servicio/documento/'+ext+'?'+q);assert.ok(r.headers.get('content-disposition').includes('attachment'));assert.ok(r.headers.get('content-type').includes(ext==='pdf'?'application/pdf':'wordprocessingml'));assert.ok(b.subarray(0,4).toString().startsWith(ext==='pdf'?'%PDF':'PK'));await writeFile(new URL(tipo.toLowerCase()+'.'+ext,dir),b);}
}
await writeFile(new URL('api-resultados.json',dir),JSON.stringify(resultados,null,1));console.log(JSON.stringify({comprobaciones:resultados.length,exportaciones:10,tiempoMaximoMs:Math.max(...resultados.map(r=>r.ms))}));

