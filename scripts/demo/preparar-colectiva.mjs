// LOCAL ONLY. Crea por REST una única planificación DEMO; nunca agrupa ni sobrescribe historia.
import { execFileSync } from 'node:child_process';
import { readFile, writeFile } from 'node:fs/promises';
import { dirDemo, apiDemo, claveDemo, instancia } from '../comun/entorno.mjs';
if(!process.argv.includes('--legado')){await (await import('./territorial-datos.mjs')).seleccionarEscenario(process.env.DEMO_FECHA);process.exit(0);}
const api=apiDemo;
const clave=claveDemo();
const db=sql=>JSON.parse(execFileSync('docker',['exec',instancia.contenedor,'psql','-X','-U','postgres','-d','gamw_demo_local','-tAc',`SELECT coalesce(json_agg(x),'[]') FROM (${sql}) x`],{encoding:'utf8'}));
// Reloj de demostración, no horario oficial de recolección. Un único grupo por fecha, sin ciclos infinitos.
const proximoMinuto=Math.ceil(Date.now()/60000)*60000+120000;
const fecha=process.env.DEMO_FECHA || new Date(proximoMinuto-4*3600000).toISOString().slice(0,10);
if(!/^\d{4}-\d{2}-\d{2}$/.test(fecha))throw Error('Fecha inválida');
const desde=process.env.DEMO_FECHA?`${fecha}T06:00:00-04:00`:new Date(proximoMinuto).toISOString();
const hasta=new Date(Date.parse(desde)+3*3600000).toISOString();
const login=await fetch(api+'/autenticacion/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({nombreUsuario:'mvaca',contrasena:clave})});
if(!login.ok)throw Error('No se pudo autenticar al administrador DEMO');
const token=(await login.json()).tokenAcceso;
const codigo=`DEMO-COORD-${fecha}`;
const get=async p=>{const r=await fetch(api+p,{headers:{Authorization:'Bearer '+token}});if(!r.ok)throw Error('Consulta rechazada '+r.status);return r.json();};
let detalle;
const existentes=await get(`/jornadas-colectivas?desde=${fecha}&hasta=${fecha}&buscar=${codigo}`);
if(existentes.length)detalle=await get('/jornadas-colectivas/'+existentes[0].id);
else {
 const rutas=db(`SELECT rv.id,r.codigo,ST_AsGeoJSON(rv.geometria)::json geometria,ST_Length(rv.geometria::geography) metros FROM ruta r JOIN ruta_version rv ON rv.ruta_id=r.id AND rv.vigente_hasta IS NULL WHERE r.codigo LIKE 'WAR-%' ORDER BY metros DESC LIMIT 8`);
 const empresas=db(`SELECT e.id,p.id periodo FROM empresa_operadora e JOIN periodo_servicio p ON p.empresa_operadora_id=e.id WHERE e.razon_social IN ('Recolecta Oriente S.R.L.','Ambiental Guapay S.A.') AND p.activo AND p.fecha_inicio<='${fecha}' AND (p.fecha_fin IS NULL OR p.fecha_fin>='${fecha}') ORDER BY e.razon_social`);
 const servicios=[];
 for(const e of empresas) {
  const libres=(col,tabla)=>`NOT EXISTS(SELECT 1 FROM asignacion_jornada a JOIN jornada j ON j.id=a.jornada_id JOIN ${tabla} v ON v.id=a.${col} WHERE v.${col==='vinculo_vehiculo_empresa_id'?'vehiculo_id':'persona_id'}=z.${col==='vinculo_vehiculo_empresa_id'?'vehiculo_id':'persona_id'} AND a.vigente_hasta IS NULL AND ((j.vigente AND j.inicio_programado<'${hasta}' AND coalesce(j.fin_programado,j.inicio_programado+interval '1 microsecond')>'${desde}') OR (EXISTS(SELECT 1 FROM evento_ejecucion_jornada ev WHERE ev.jornada_id=j.id AND ev.tipo_evento='INICIO') AND NOT EXISTS(SELECT 1 FROM evento_ejecucion_jornada ev WHERE ev.jornada_id=j.id AND ev.tipo_evento='FIN'))))`;
  const vehiculos=db(`SELECT z.id,v.placa FROM vinculo_vehiculo_empresa z JOIN vehiculo v ON v.id=z.vehiculo_id WHERE z.empresa_operadora_id='${e.id}' AND z.activo AND v.activo AND z.fecha_inicio<='${fecha}' AND (z.fecha_fin IS NULL OR z.fecha_fin>='${fecha}') AND ${libres('vinculo_vehiculo_empresa_id','vinculo_vehiculo_empresa')} ORDER BY v.placa LIMIT 4`);
  const personas=db(`SELECT z.id,u.nombre_usuario FROM vinculo_persona_empresa z JOIN usuario u ON u.persona_natural_id=z.persona_id WHERE z.empresa_operadora_id='${e.id}' AND z.activo AND u.activo AND u.nombre_usuario NOT IN ('dgarcia','srocha') AND z.fecha_inicio<='${fecha}' AND (z.fecha_fin IS NULL OR z.fecha_fin>='${fecha}') AND ${libres('vinculo_persona_empresa_id','vinculo_persona_empresa')} ORDER BY u.nombre_usuario LIMIT 4`);
  if(vehiculos.length<4||personas.length<4)throw Error('No hay cuatro recursos libres por empresa; no se altera el historial');
  for(let i=0;i<4;i++)servicios.push({periodoServicioId:e.periodo,rutaVersionId:rutas[servicios.length].id,inicioProgramado:desde,finProgramado:hasta,vinculoVehiculoEmpresaId:vehiculos[i].id,vinculoPersonaEmpresaId:personas[i].id});
 }
 if(servicios.length!==8)throw Error('Se necesitan dos empresas y ocho servicios para este escenario');
 const r=await fetch(api+'/jornadas-colectivas',{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify({codigo,nombre:'Operación urbana coordinada · Demostración',fechaOperativa:fecha,inicioGeneral:desde,finGeneral:hasta,observaciones:'SYNTHETIC DEMONSTRATION DATA · CR-JOR-01. Calles de OpenStreetMap y OSRM en caché; sectores referenciales, sin límites distritales ni afirmación de cobertura municipal.',servicios})});
 if(!r.ok)throw Error(`Creación rechazada ${r.status}: ${await r.text()}`);detalle=await r.json();
}
const servicios=detalle.servicios.map(s=>({...s,...db(`SELECT u.nombre_usuario conductor,a.id asignacion,a.vigente_desde AS "asignadoEn",ST_AsGeoJSON(rv.geometria)::json geometria FROM asignacion_jornada a JOIN vinculo_persona_empresa vp ON vp.id=a.vinculo_persona_empresa_id JOIN usuario u ON u.persona_natural_id=vp.persona_id JOIN jornada j ON j.id=a.jornada_id JOIN ruta_version rv ON rv.id=j.ruta_version_id WHERE a.jornada_id='${s.jornadaId}' AND a.vigente_hasta IS NULL`)[0]}));
await writeFile(new URL('colectiva-actual.json',dirDemo),JSON.stringify({id:detalle.id,codigo,fecha,servicios},null,2));
console.log(JSON.stringify({codigo,id:detalle.id,servicios:servicios.length,vehiculos:detalle.vehiculos,rutas:servicios.map(s=>s.codigoRuta),sinSobrescribir:true}));
