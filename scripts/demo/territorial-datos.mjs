// Helper DEMO del generador existente. Fixtures retroactivos explícitos; jamás QA/producción.
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {readFile,writeFile,stat} from 'node:fs/promises';
import {distancia} from './territorial-geografia.mjs';
import {dirDemo,dirDatosDemo,apiDemo,claveDemo,instancia,rutaArchivo} from '../comun/entorno.mjs';
// Estado generado (manifiesto, SQL, metadatos) en .local/demo; geometrías cacheadas versionadas en scripts/demo/datos.
const dir=dirDemo,api=apiDemo;
const leer=async n=>JSON.parse(await readFile(new URL(n,dir),'utf8'));
const leerDatos=async n=>JSON.parse(await readFile(new URL(n,dirDatosDemo),'utf8'));
const uuid=n=>{const h=createHash('sha256').update('civitraza-territorial-2026:'+n).digest('hex');return `${h.slice(0,8)}-${h.slice(8,12)}-5${h.slice(13,16)}-a${h.slice(17,20)}-${h.slice(20,32)}`;};
const consulta=sql=>JSON.parse(execFileSync('docker',['exec',instancia.contenedor,'psql','-X','-U','postgres','-d','gamw_demo_local','-v','ON_ERROR_STOP=1','-tAc',`SELECT coalesce(json_agg(x),'[]') FROM (${sql}) x`],{encoding:'utf8'}));
const q=v=>v==null?'NULL':typeof v==='number'||typeof v==='boolean'?String(v):`'${String(v).replaceAll("'","''")}'`;
const instante=(fecha,hora)=>new Date(`${fecha}T${hora}:00-04:00`).toISOString();
const iso=t=>new Date(t).toISOString();
const dia=(base,d)=>new Date(Date.parse(base+'T12:00:00Z')+d*86400000).toISOString().slice(0,10);
const prefijo='SYNTHETIC DEMO TERRITORIAL · ';
async function completarTipoFlota(placas){
 const clave=claveDemo();
 const sesion=await fetch(api+'/autenticacion/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({nombreUsuario:'mvaca',contrasena:clave})});if(!sesion.ok)throw Error('Ingreso DEMO rechazado');
 const token=(await sesion.json()).tokenAcceso;
 const req=async(p,metodo='GET',datos)=>{const r=await fetch(api+p,{method:metodo,headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:datos?JSON.stringify(datos):undefined});if(!r.ok)throw Error('Catálogo/flota rechazado '+r.status);return r.json();};
 let tipos=await req('/vehiculos/tipos'),tipo=tipos.find(t=>t.codigo==='RECOLECTOR_DEMO');
 if(!tipo)tipo=await req('/vehiculos/tipos','POST',{codigo:'RECOLECTOR_DEMO',nombre:'Recolector compactador · clasificación ficticia DEMO'});
 if(!tipo.activo)throw Error('Tipo DEMO desactivado; no se reactiva automáticamente');
 const baseSeed=await readFile(new URL('demo-seed.sql',dir),'utf8'),vehiculos=await req('/vehiculos');
 let cambios;try{cambios=await leer('territorial-metadata-flota.json');}catch{cambios=[];}
 for(const placa of placas){const v=vehiculos.find(v=>v.placa===placa);if(!v||!baseSeed.includes(v.id))throw Error('Se prohíbe alterar un vehículo ajeno al fixture inicial');
  if(v.tipoVehiculoId===tipo.id)continue;if(v.tipoVehiculoId)throw Error('No se sobrescribe una clasificación previa');
  if(!cambios.some(c=>c.id===v.id)){cambios.push({...v});await writeFile(new URL('territorial-metadata-flota.json',dir),JSON.stringify(cambios,null,1));}
  await req('/vehiculos/'+v.id,'PUT',{...v,tipoVehiculoId:tipo.id});
 }
}
async function comprobarDestino(soloLectura=false){
 const c=JSON.parse(execFileSync('docker',['inspect',instancia.contenedor],{encoding:'utf8'}))[0];
 if(c.Config.Labels['bo.gob.warnes.gamw.environment']!=='synthetic-qa-local'||!c.NetworkSettings.Ports['5432/tcp'].some(p=>p.HostIp==='127.0.0.1'&&p.HostPort===String(instancia.puertoBd)))throw Error('Destino o puerto no autorizado');
 const d=consulta("SELECT current_database() nombre,(SELECT version FROM flyway_schema_history WHERE success ORDER BY installed_rank DESC LIMIT 1) version")[0];
 if(d.nombre!=='gamw_demo_local'||!['29','30'].includes(d.version))throw Error('Se exige gamw_demo_local / V29 o V30');
 const health=await fetch(api+'/technical/health');if(!health.ok||(await health.json()).status!=='UP')throw Error('Backend DEMO no disponible');
 // Una base DEMO que ya contiene escenario territorial solo se modifica con su respaldo protegido previo (reparación autorizada).
 // Una base recién creada por la instalación (sin colectivas territoriales) no tiene historia que preservar.
 const previas=consulta("SELECT count(*) n FROM jornada_colectiva WHERE codigo LIKE 'DEMO-MUN-%'")[0].n;
 if(previas>0&&!soloLectura){await stat(new URL('territorial-antes.dump',dir));await stat(new URL('territorial-antes.json',dir));}
}
const punto=p=>({sql:`ST_SetSRID(ST_MakePoint(${p[0]},${p[1]}),4326)`});
const geo=g=>({sql:`ST_SetSRID(ST_GeomFromGeoJSON(${q(JSON.stringify(g))}),4326)`});
function interpolador(coords){
 const acc=[0];for(let i=1;i<coords.length;i++)acc.push(acc.at(-1)+distancia(coords[i-1],coords[i]));
 return f=>{const d=acc.at(-1)*Math.max(0,Math.min(1,f));let lo=0,hi=acc.length-1;while(lo+1<hi){const m=(lo+hi)>>1;if(acc[m]<=d)lo=m;else hi=m;}const t=(d-acc[lo])/(acc[hi]-acc[lo]||1);return[coords[lo][0]+t*(coords[hi][0]-coords[lo][0]),coords[lo][1]+t*(coords[hi][1]-coords[lo][1])];};
}
export async function prepararTerritorio({escribir=false,soloVerificar=false,validarGeneracion=false,emitirSql=false}={}){
 // Un escenario ya completo (manifiesto revisión 3 con 38 colectivas) solo se verifica: no escribe y no exige respaldo.
 let previo=null;try{previo=await leer('territorial-manifiesto.json');}catch{}
 const completo=!validarGeneracion&&previo?.revisionDatos===3&&previo?.colectivas?.length===38;
 await comprobarDestino(soloVerificar||completo);if(soloVerificar)return verificarTerritorio();
 const rutas=(await leerDatos('rutas-territoriales.json')).rutas.sort((a,b)=>a.codigo.localeCompare(b.codigo));if(rutas.length!==7)throw Error('Faltan siete geometrías validadas');
 let manifiesto;try{manifiesto=await leer('territorial-manifiesto.json');}catch{manifiesto={version:1,fechaBase:process.env.DEMO_FECHA_BASE||new Date(Date.now()-4*3600000).toISOString().slice(0,10),procedencia:prefijo+'OSM/OSRM cacheado, captura sintética, no evidencia municipal real.',flota:[],colectivas:[]};}
 const calidadActual=consulta(`SELECT count(*) errores FROM (SELECT g.geometria,g.capturado_en,lag(g.geometria) OVER w anterior,lag(g.capturado_en) OVER w tiempo FROM posicion_gps g JOIN jornada j ON j.id=g.jornada_id JOIN jornada_colectiva c ON c.id=j.jornada_colectiva_id WHERE c.codigo LIKE 'DEMO-MUN-%' WINDOW w AS(PARTITION BY g.jornada_id ORDER BY g.capturado_en)) p WHERE ST_Distance(geometria::geography,anterior::geography)*3.6/nullif(extract(epoch FROM capturado_en-tiempo),0)>55`)[0].errores;
 if(escribir&&calidadActual>0)throw Error('Lote territorial rechazado. No se sobrescribe GPS ni se atribuye idempotencia de calidad: requiere reparación autorizada desde respaldo.');
 if(!validarGeneracion&&manifiesto.revisionDatos===3&&manifiesto.colectivas.length===38){console.log('Escenario territorial existente: no se regeneran fechas, permisos ni registros.');return verificarTerritorio();}
 const fechaBase=manifiesto.fechaBase;
 const cuentas=consulta("SELECT u.id,u.nombre_usuario,u.persona_natural_id FROM usuario u WHERE u.activo");const cuenta=n=>{const u=cuentas.find(u=>u.nombre_usuario===n);if(!u)throw Error('Cuenta inexistente/inactiva '+n);return u;};
 const recursos=consulta(`SELECT e.id empresa,e.razon_social,ps.id periodo,ps.fecha_inicio,ps.fecha_fin,z.id vinculo,v.id vehiculo,v.placa FROM empresa_operadora e JOIN periodo_servicio ps ON ps.empresa_operadora_id=e.id JOIN vinculo_vehiculo_empresa z ON z.empresa_operadora_id=e.id JOIN vehiculo v ON v.id=z.vehiculo_id WHERE e.activo AND ps.activo AND z.activo AND v.activo AND z.fecha_inicio<=${q(dia(fechaBase,-30))} AND coalesce(z.fecha_fin,'infinity')>=${q(dia(fechaBase,7))} AND ps.fecha_inicio<=${q(dia(fechaBase,-30))} AND coalesce(ps.fecha_fin,'infinity')>=${q(dia(fechaBase,7))}`);
 const personal=consulta(`SELECT p.id vinculo,p.persona_id,p.empresa_operadora_id empresa,u.id usuario,u.nombre_usuario FROM vinculo_persona_empresa p JOIN persona_natural n ON n.id=p.persona_id JOIN usuario u ON u.persona_natural_id=n.id WHERE p.activo AND n.activo AND u.activo AND p.fecha_inicio<=${q(dia(fechaBase,-30))} AND coalesce(p.fecha_fin,'infinity')>=${q(dia(fechaBase,7))} AND EXISTS(SELECT 1 FROM vinculo_persona_funcion f JOIN funcion_operativa fo ON fo.id=f.funcion_operativa_id WHERE f.vinculo_persona_empresa_id=p.id AND fo.codigo='CONDUCTOR' AND fo.activo)`);
 const placas=['2841-KDF','2842-KDF','3105-LBR','3106-LBR','4210-KPA','4211-KPA','4518-LGT'];
 const conductores=['eflores','farteaga','jsaucedo','rortiz','ghurtado','mcespedes','nzabala'];
 const flota=placas.map((p,i)=>{const r=recursos.find(x=>x.placa===p),chofer=personal.find(x=>x.nombre_usuario===conductores[i]);if(!r||!chofer||r.empresa!==chofer.empresa)throw Error('Recurso no elegible '+p);return{...r,conductor:chofer,codigoFlota:`DEMO-R${String(i+1).padStart(2,'0')}`,circuito:rutas[i].codigo};});
 // Nunca introducir solapamientos con registros anteriores ni restaurar una concesión revocada.
 const todos=consulta(`SELECT j.id,j.inicio_programado ini,j.fin_programado fin,j.jornada_colectiva_id colectiva,v.vehiculo_id vehiculo,p.persona_id persona,
 EXISTS(SELECT 1 FROM evento_ejecucion_jornada ev WHERE ev.jornada_id=j.id AND ev.tipo_evento='INICIO') AND NOT EXISTS(SELECT 1 FROM evento_ejecucion_jornada ev WHERE ev.jornada_id=j.id AND ev.tipo_evento='FIN') abierto
 FROM jornada j JOIN asignacion_jornada a ON a.jornada_id=j.id AND a.vigente_hasta IS NULL JOIN vinculo_vehiculo_empresa v ON v.id=a.vinculo_vehiculo_empresa_id JOIN vinculo_persona_empresa p ON p.id=a.vinculo_persona_empresa_id WHERE j.vigente`);
 const lineas=['BEGIN;',"SET LOCAL statement_timeout='180s';","SELECT pg_advisory_xact_lock(hashtext('civitraza-demo-territorial-v1'));",`DO $$ BEGIN IF current_database()<>'gamw_demo_local' THEN RAISE EXCEPTION 'Destino prohibido'; END IF; END $$;`];
 const insertar=(t,o)=>lineas.push(`INSERT INTO ${t} (${Object.keys(o).join(',')}) VALUES (${Object.values(o).map(v=>v?.sql??q(v)).join(',')}) ON CONFLICT (id) DO NOTHING;`);
 const base=instante(dia(fechaBase,-31),'08:00'),admin=cuenta('mvaca').id;
 for(const r of rutas){r.id=uuid('ruta:'+r.codigo);r.versionId=uuid('version:'+r.codigo);insertar('ruta',{id:r.id,codigo:r.codigoRuta,nombre:r.nombre+' · DEMO territorial',activo:true,creado_en:base,actualizado_en:base});insertar('ruta_version',{id:r.versionId,ruta_id:r.id,numero_version:1,geometria:geo(r.geometria),vigente_desde:base,motivo_cambio:prefijo+'Nueva referencia por calles OSM; no sobrescribe versiones anteriores. '+r.nota,creado_en:base});}
 const historicas=[],colectivas=[],gps=[];let numeroServicio=0,velocidadMaxima=0;
 for(let rel=-30;rel<=7;rel++){
  const fecha=dia(fechaBase,rel),inicio=instante(fecha,'10:15'),fin=instante(fecha,'14:15'),cid=uuid('colectiva:'+fecha),codigo=`DEMO-MUN-${fecha}`;
  for(const f of flota){if(todos.some(j=>j.colectiva!==cid&&(j.vehiculo===f.vehiculo||j.persona===f.conductor.persona_id)&&(j.abierto||(Date.parse(j.ini)<Date.parse(fin)&&Date.parse(j.fin??j.ini)>Date.parse(inicio)))))throw Error('Conflicto previo de programación o ejecución: '+fecha+' '+f.placa);}
  insertar('jornada_colectiva',{id:cid,codigo,nombre:'Operación territorial coordinada · Siete circuitos DEMO',fecha_operativa:fecha,inicio_general:inicio,fin_general:fin,observaciones:prefijo+'Siete servicios (4 Oriente / 3 Guapay), horario ilustrativo 10:15–14:15 Bolivia. Sectores operativos, no distritos oficiales ni cobertura total. '+(rel<0?'Fixture retrospectivo con variación determinista y recepción diferenciada.':rel===0?'Escenario actual; ejecución solo por simulador autenticado.':'Programación futura sin ejecución ni GPS.'),creado_por:admin,creado_en:rel<0?iso(Date.parse(inicio)-86400000):new Date().toISOString()});
  const grupo={id:cid,codigo,fecha,clase:rel<0?'historica':rel===0?'actual':'futura',inicio,fin,servicios:[]};
  for(let i=0;i<7;i++){
   const f=flota[i],r=rutas[i],jid=uuid('servicio:'+fecha+':'+i),aid=uuid('asignacion:'+fecha+':'+i),asignado=rel<0?iso(Date.parse(inicio)-1800000):new Date().toISOString();
   insertar('jornada',{id:jid,periodo_servicio_id:f.periodo,ruta_version_id:r.versionId,inicio_programado:inicio,fin_programado:fin,vigente:true,creado_en:rel<0?iso(Date.parse(inicio)-86400000):new Date().toISOString(),actualizado_en:rel<0?asignado:new Date().toISOString(),jornada_colectiva_id:cid});
   const reasignar=rel<0&&numeroServicio%37===8;
   const suplente=reasignar?personal.find(p=>p.nombre_usuario===(i<4?'wpedraza':'onogales')):null;
   if(reasignar&&!suplente)throw Error('Sustituto no elegible');
   const corte=Date.parse(inicio)+2*3600000,aid2=uuid('suplente:'+fecha+':'+i);
   insertar('asignacion_jornada',{id:aid,jornada_id:jid,vinculo_vehiculo_empresa_id:f.vinculo,vinculo_persona_empresa_id:f.conductor.vinculo,vigente_desde:asignado,vigente_hasta:reasignar?iso(corte):null,motivo_cambio:null,creado_en:asignado});
   if(reasignar)insertar('asignacion_jornada',{id:aid2,jornada_id:jid,vinculo_vehiculo_empresa_id:f.vinculo,vinculo_persona_empresa_id:suplente.vinculo,vigente_desde:iso(corte),motivo_cambio:prefijo+'Sustitución de responsable durante el servicio; evidencia anterior conservada.',creado_en:iso(corte)});
   const s={jornadaId:jid,asignacion:aid,asignadoEn:asignado,conductor:f.conductor.nombre_usuario,placa:f.placa,codigoFlota:f.codigoFlota,codigoRuta:r.codigoRuta,nombreRuta:r.nombre,inicioProgramado:inicio,finProgramado:fin,geometria:r.geometria,empresa:f.razon_social,periodo:f.periodo,rutaVersionId:r.versionId};grupo.servicios.push(s);
   if(rel<0){
    const n=numeroServicio,ini=Date.parse(inicio)+(n%9===0?12+n%14:1+n%4)*60000,finReal=Date.parse(fin)-(5+n%12)*60000;
    const evento=(tipo,t,asig,user)=>insertar('evento_ejecucion_jornada',{id:uuid('evento:'+jid+tipo),evento_cliente_id:uuid('cliente:'+jid+tipo),jornada_id:jid,asignacion_jornada_id:asig,tipo_evento:tipo,capturado_en:iso(t),recibido_en:iso(t+15000+n%30000),usuario_id:user});
    evento('INICIO',ini,aid,f.conductor.usuario);evento('FIN',finReal,reasignar?aid2:aid,reasignar?suplente.usuario:f.conductor.usuario);
    const observada=([52,138].includes(n)&&r.desvioTerritorial2?r.desvioTerritorial2.geometria:n%8===3&&r.desvio?r.desvio.geometria:r.geometria),posicion=interpolador(observada.coordinates),intervalo=13000+(n%5)*1000,duracion=finReal-ini;
    let muestras=0,previoGps=null;
    if(n%43!==9||[52,138].includes(n))for(let k=0,t=ini;t<=finReal;k++,t=ini+k*intervalo){
     const fr=(t-ini)/duracion;
     if(n%7===2&&fr>.43&&fr<.49||n%11===4&&fr>.79)continue; // huecos reales de la fixture: no fabricar muestras.
     const pausa=(fr-Math.max(0,Math.min(.02,fr-.29))-Math.max(0,Math.min(.02,fr-.68)))/.96;
     const p=posicion(pausa),jitter=Math.sin(k*.37+n)*.000012;p[0]+=jitter;p[1]+=Math.cos(k*.23+n)*.000009;
     if(previoGps){const velocidad=distancia(previoGps.p,p)*3600/(t-previoGps.t);velocidadMaxima=Math.max(velocidadMaxima,velocidad);if(velocidad>55)throw Error('Generaci?n rechazada: velocidad no plausible '+velocidad.toFixed(1)+' km/h');}previoGps={p,t};
     const asig=reasignar&&t>=corte?aid2:aid,user=reasignar&&t>=corte?suplente.usuario:f.conductor.usuario;
     const retraso=fr>.55&&fr<.59?Math.max(15000,Math.round((.60-fr)*duracion)):4000+(k*193+n)%24000;
     gps.push([uuid('gps:'+jid+':'+k),uuid('captura:'+jid+':'+k),jid,asig,user,iso(t),iso(t+retraso),`SRID=4326;POINT(${p[0].toFixed(7)} ${p[1].toFixed(7)})`,5+(k+n)%14].join('\t'));muestras++;
    }
    historicas.push({...s,f,r,ini,finReal,aid2,suplente,corte,reasignar,muestras,numero:n});
   }
   numeroServicio++;
  }
  colectivas.push(grupo);
 }
 // 42 referencias puntuales y 14 geocercas ilustrativas, ligadas a versiones específicas.
 for(const r of rutas){
  for(let i=0;i<6;i++){const n=r.seleccionOSM[Math.floor(i*(r.seleccionOSM.length-1)/5)],ref=uuid('ref:'+r.codigo+':'+i);insertar('referencia_espacial',{id:ref});insertar('referencia_espacial_version',{id:uuid('ref-version:'+ref),referencia_id:ref,numero_version:1,ruta_version_id:r.versionId,nombre:`${r.codigo} · referencia vial ${i+1} · ${n.nombre}`,tipo:'PUNTO',geometria:punto(n.p),radio_metros:45,vigente_desde:base,motivo:prefijo+`Nodo de vía OSM ${n.via}; referencia operativa, sin certificación de servicio.`,creado_por:admin});}
  for(let i=0;i<2;i++){const p=r.seleccionOSM[Math.floor((i+.5)*r.seleccionOSM.length/2)].p,d=.0015,ref=uuid('geocerca:'+r.codigo+':'+i),anillo=[[p[0]-d,p[1]-d],[p[0]+d,p[1]-d],[p[0]+d,p[1]+d],[p[0]-d,p[1]+d],[p[0]-d,p[1]-d]];insertar('referencia_espacial',{id:ref});insertar('referencia_espacial_version',{id:uuid('ref-version:'+ref),referencia_id:ref,numero_version:1,ruta_version_id:r.versionId,nombre:`${r.codigo} · sector ilustrativo ${i+1} (no límite oficial)`,tipo:'GEOCERCA',geometria:geo({type:'Polygon',coordinates:[anillo]}),vigente_desde:base,motivo:prefijo+'Ventana de referencia alrededor de una vía; no representa límite barrial, distrito ni obligación.',creado_por:admin});}
 }
 const inspector=cuenta('rsalvatierra').id,incidentes=[];
 const textosInc=['Obstrucción temporal de calle por descarga de materiales; se comunica al supervisor.','Dificultad de acceso en calle residencial; se solicita coordinación de ingreso.','Interrupción mecánica reportada durante el recorrido; pendiente revisión municipal.','Pérdida temporal de señal GPS reportada; la ausencia de muestras no confirma recorrido.','Congestión en conexión arterial; inicio registrado con demora respecto de la programación.'];
 for(let i=0;i<35;i++){const j=historicas[(i*13)%historicas.length],t=j.ini+45*60000,id=uuid('incidencia:'+i);insertar('incidencia_operativa',{id,solicitud_id:uuid('inc-sol:'+i),huella_solicitud:'DEMO-TERRITORIAL-V1',jornada_id:j.jornadaId,asignacion_jornada_id:j.asignacion,usuario_id:j.f.conductor.usuario,ocurrida_en:iso(t),registrada_en:iso(t+12*60000),descripcion:prefijo+textosInc[i%textosInc.length],evidencia_declarada:'Descripción ficticia del conductor; sin archivo físico ni decisión de cumplimiento.',lugar_descripcion:j.r.nombre});incidentes.push({id,j,t});}
 for(let i=0;i<40;i++){const j=historicas[(i*17+3)%historicas.length],t=j.ini+70*60000;insertar('inspeccion',{id:uuid('inspeccion:'+i),solicitud_id:uuid('insp-sol:'+i),huella_solicitud:'DEMO-TERRITORIAL-V1',jornada_id:j.jornadaId,inspector_usuario_id:inspector,realizada_en:iso(t),registrada_en:iso(t+20*60000),lugar_descripcion:j.r.nombre,geometria:null,observaciones:prefijo+'Observación de campo ficticia: '+['se solicita contrastar el reporte operativo con sus antecedentes conservados.','se observa acumulación referencial y se solicita información adicional, sin calificar cumplimiento.','se registra dificultad de acceso; corresponde evaluación humana municipal.','se deja constancia de una entrevista ficticia al responsable, sin certificado ni sanción.'][i%4]});}
 for(let i=0;i<40;i++){const j=historicas[(i*19+2)%historicas.length],t=j.finReal+45*60000,p=j.r.seleccionOSM[i%j.r.seleccionOSM.length].p,id=uuid('reclamo:'+i);insertar('reclamo_institucional',{id,solicitud_id:uuid('rec-sol:'+i),huella_solicitud:'DEMO-TERRITORIAL-V1',canal_declarado:'Comunicación institucional ficticia DEMO',recibido_en:iso(t),descripcion:prefijo+['Se comunica acumulación de residuos en acceso residencial; requiere investigación.','Se solicita aclarar el paso programado del servicio en el sector.','Se comunica una obstrucción vial que podría afectar el acceso del vehículo.','Se solicita verificar un reporte operativo previo; no se presume incumplimiento.'][i%4],lugar_descripcion:j.r.nombre,referencias_origen:'Caso ficticio territorial, sin datos personales de ciudadanos ni canal público habilitado.',geometria:punto(p),jornada_id:i%5===0?null:j.jornadaId,usuario_id:inspector,registrado_en:iso(t+600000)});
  if(i%3===0)insertar('revision_reclamo',{id:uuid('revision:'+i),solicitud_id:uuid('rev-sol:'+i),huella_solicitud:'DEMO-TERRITORIAL-V1',reclamo_id:id,usuario_id:inspector,resultado_id:null,observaciones:prefijo+'Antecedente revisado; falta información para valoración institucional. No implica validación.',registrada_en:iso(t+3600000)});
  if(i<10){const inc=incidentes[i];insertar('relacion_reclamo',{id:uuid('relacion:'+i),reclamo_id:id,incidencia_id:inc.id,fundamento:prefijo+'Relación documental ficticia para investigación, sin causalidad probada.',usuario_id:inspector,registrada_en:iso(Math.max(t,inc.t)+2*3600000)});}
  if(i<15)insertar('punto_critico',{id:uuid('candidato:'+i),solicitud_id:uuid('pc-sol:'+i),huella_solicitud:'DEMO-TERRITORIAL-V1',denominacion:`Candidato territorial ${i+1} · ${j.r.codigo}`,descripcion:prefijo+'Ubicación candidata para investigación de recurrencia; no punto crítico validado.',geometria:punto(p),sustento_municipal:'Fixture de candidato: requiere revisión y política institucional; no validación automática.',reclamo_id:id,usuario_id:inspector,registrado_en:iso(t+2*3600000)});
 }
 for(let i=0;i<20;i++){const inc=incidentes[i],j=inc.j,t=inc.t+90*60000,id=uuid('accion:'+i);insertar('accion_correctiva',{id,solicitud_id:uuid('acc-sol:'+i),huella_solicitud:'DEMO-TERRITORIAL-V1',jornada_id:j.jornadaId,usuario_id:inspector,incidencia_id:inc.id,descripcion:prefijo+'Solicitar a la empresa explicación del hecho comunicado y antecedentes de atención. Sin plazo contractual ni sanción inventados.',creada_en:iso(t),antecedentes:{sql:`${q(JSON.stringify({procedencia:'DEMO territorial',naturaleza:'Solicitud ficticia, no determinación de cumplimiento',circuito:j.r.codigo}))}::jsonb`}});
  if(i%5!==0&&i%4!==0){const supervisor=cuenta(j.f.razon_social.startsWith('Recolecta')?'dgarcia':'srocha'),concesion=consulta(`SELECT id FROM concesion_periodo_operador WHERE usuario_id=${q(supervisor.id)} AND periodo_servicio_id=${q(j.f.periodo)} AND permiso='CORRECTIVA_RESPONDER' AND revocado_en IS NULL`)[0];if(!concesion)throw Error('Concesión de respuesta no vigente; no se restaura');insertar('respuesta_correctiva',{id:uuid('respuesta:'+i),accion_id:id,usuario_id:supervisor.id,comunicada_en:iso(t+3*3600000),registrada_en:iso(t+3*3600000+600000),descripcion:prefijo+'El supervisor comunica revisión del acceso y coordinación con el responsable. Pendiente contrastar los antecedentes; no acredita recolección.',evidencia_declarada:'Descripción sintética, sin anexos físicos ni verificación municipal emitida.',solicitud_id:uuid('resp-sol:'+i),huella_solicitud:'DEMO-TERRITORIAL-V1',concesion_periodo_id:concesion.id});}
 }
 lineas.push('CREATE TEMP TABLE _gps_territorial (LIKE posicion_gps INCLUDING DEFAULTS) ON COMMIT DROP;','COPY _gps_territorial (id,captura_id,jornada_id,asignacion_jornada_id,usuario_id,capturado_en,recibido_en,geometria,precision_metros) FROM STDIN;');for(const fila of gps)lineas.push(fila);lineas.push('\\.',
 `DO $$ BEGIN IF EXISTS(SELECT 1 FROM (SELECT geometria,capturado_en,lag(geometria) OVER w anterior,lag(capturado_en) OVER w tiempo FROM _gps_territorial WINDOW w AS(PARTITION BY jornada_id ORDER BY capturado_en)) p WHERE ST_Distance(geometria::geography,anterior::geography)*3.6/nullif(extract(epoch FROM capturado_en-tiempo),0)>55) THEN RAISE EXCEPTION 'Velocidad sintética no plausible; lote rechazado'; END IF; END $$;`,
 'INSERT INTO posicion_gps SELECT * FROM _gps_territorial ON CONFLICT (id) DO NOTHING;','COMMIT;');
 const resumen={velocidadMaximaKmh:+velocidadMaxima.toFixed(2),fechaBase,colectivasHistoricas:30,serviciosHistoricos:210,colectivasFuturas:7,serviciosFuturos:49,colectivaActual:1,serviciosActuales:7,gpsNuevos:gps.length,incidencias:35,inspecciones:40,reclamos:40,candidatos:15,acciones:20,respuestas:12,puntos:42,geocercas:14,validaciones:0};
 if(emitirSql)await writeFile(new URL('territorial-seed-validado.sql',dir),lineas.join('\n'),'utf8');
 if(!escribir){console.log(JSON.stringify({modo:'dry-run',...resumen,rutas:rutas.map(r=>({codigo:r.codigo,metros:r.longitudMetros})),conflictosPrevios:0}));return resumen;}
 await writeFile(new URL('territorial-seed.sql',dir),lineas.join('\n'),'utf8');
 execFileSync('docker',['cp',rutaArchivo(new URL('territorial-seed.sql',dir)),instancia.contenedor+':/tmp/civitraza-territorial.sql']);
 execFileSync('docker',['exec',instancia.contenedor,'psql','-X','-q','-U','postgres','-d','gamw_demo_local','-v','ON_ERROR_STOP=1','-f','/tmp/civitraza-territorial.sql'],{stdio:['ignore','pipe','pipe'],maxBuffer:4*1024*1024});
 manifiesto={...manifiesto,revisionDatos:3,resumen,flota:flota.map(f=>({...f,geometria:undefined})),reservas:['3377-LCH','4519-LGT'],rutas:rutas.map(r=>({codigo:r.codigo,codigoRuta:r.codigoRuta,id:r.id,versionId:r.versionId,metros:r.longitudMetros,horas:4,fuente:'OSM/OSRM',areas:r.areas})),colectivas};
 await writeFile(new URL('territorial-manifiesto.json',dir),JSON.stringify(manifiesto,null,1));
 await completarTipoFlota([...placas,'3377-LCH','4519-LGT']);
 const actual=colectivas.find(c=>c.clase==='actual');await writeFile(new URL('colectiva-actual.json',dir),JSON.stringify({...actual,territorial:true},null,1));console.log(JSON.stringify({modo:'escrito',...resumen}));return verificarTerritorio();
}
export async function verificarTerritorio(){
 const m=await leer('territorial-manifiesto.json'),ids=m.colectivas.map(c=>q(c.id)).join(',');
 const filas=consulta(`SELECT jc.codigo,count(DISTINCT j.id) servicios,count(DISTINCT vv.vehiculo_id) vehiculos,count(DISTINCT vp.persona_id) responsables, count(DISTINCT e.id) eventos FROM jornada_colectiva jc JOIN jornada j ON j.jornada_colectiva_id=jc.id JOIN asignacion_jornada a ON a.jornada_id=j.id AND a.vigente_hasta IS NULL JOIN vinculo_vehiculo_empresa vv ON vv.id=a.vinculo_vehiculo_empresa_id JOIN vinculo_persona_empresa vp ON vp.id=a.vinculo_persona_empresa_id LEFT JOIN evento_ejecucion_jornada e ON e.jornada_id=j.id WHERE jc.id IN (${ids}) GROUP BY jc.codigo ORDER BY jc.codigo`);
 if(filas.length!==38||filas.some(f=>f.servicios!==7||f.vehiculos!==7||f.responsables!==7))throw Error('Membresía o recursos inconsistentes');
 const integridad=consulta(`SELECT count(*) FILTER(WHERE g.recibido_en<g.capturado_en OR g.capturado_en<a.vigente_desde OR a.vigente_hasta IS NOT NULL AND g.capturado_en>=a.vigente_hasta OR g.usuario_id<>u.id) invalidos,count(*) gps FROM posicion_gps g JOIN jornada j ON j.id=g.jornada_id JOIN asignacion_jornada a ON a.id=g.asignacion_jornada_id JOIN vinculo_persona_empresa vp ON vp.id=a.vinculo_persona_empresa_id JOIN usuario u ON u.persona_natural_id=vp.persona_id WHERE j.jornada_colectiva_id IN (${ids})`)[0];if(integridad.invalidos!==0)throw Error('GPS o responsabilidad inválidos');
 const futuro=consulta(`SELECT count(*) FROM evento_ejecucion_jornada e JOIN jornada j ON j.id=e.jornada_id JOIN jornada_colectiva c ON c.id=j.jornada_colectiva_id WHERE c.id IN (${ids}) AND c.fecha_operativa>${q(m.fechaBase)}`)[0].count;if(futuro!==0)throw Error('Evidencia futura prohibida');
 const gpsFuturo=consulta(`SELECT count(*) FROM posicion_gps e JOIN jornada j ON j.id=e.jornada_id JOIN jornada_colectiva c ON c.id=j.jornada_colectiva_id WHERE c.id IN (${ids}) AND c.fecha_operativa>${q(m.fechaBase)}`)[0].count;if(gpsFuturo!==0)throw Error('GPS futuro prohibido');
 const velocidad=consulta(`WITH p AS(SELECT g.geometria,g.capturado_en,lag(g.geometria) OVER w anterior,lag(g.capturado_en) OVER w tiempo FROM posicion_gps g JOIN jornada j ON j.id=g.jornada_id WHERE j.jornada_colectiva_id IN (${ids}) WINDOW w AS(PARTITION BY g.jornada_id ORDER BY g.capturado_en)),v AS(SELECT ST_Distance(geometria::geography,anterior::geography)*3.6/nullif(extract(epoch FROM capturado_en-tiempo),0) kmh FROM p WHERE tiempo IS NOT NULL) SELECT count(*) FILTER(WHERE kmh>55) errores,round(max(kmh)::numeric,2) maxima FROM v`)[0];
 const elegibilidad=consulta(`SELECT count(*) errores FROM jornada j JOIN periodo_servicio p ON p.id=j.periodo_servicio_id JOIN asignacion_jornada a ON a.jornada_id=j.id JOIN vinculo_vehiculo_empresa v ON v.id=a.vinculo_vehiculo_empresa_id JOIN vinculo_persona_empresa n ON n.id=a.vinculo_persona_empresa_id WHERE j.jornada_colectiva_id IN (${ids}) AND (v.empresa_operadora_id<>p.empresa_operadora_id OR n.empresa_operadora_id<>p.empresa_operadora_id OR (j.inicio_programado AT TIME ZONE 'America/La_Paz')::date<p.fecha_inicio OR (j.fin_programado AT TIME ZONE 'America/La_Paz')::date>p.fecha_fin)`)[0].errores;if(elegibilidad)throw Error('Empresa/período no elegible');
 const geometrias=consulta(`SELECT r.codigo,round(ST_Length(rv.geometria::geography)) metros,ST_IsValid(rv.geometria) valida,ST_SRID(rv.geometria) srid,ST_NPoints(rv.geometria) vertices FROM ruta r JOIN ruta_version rv ON rv.ruta_id=r.id WHERE r.id IN (${m.rutas.map(r=>q(r.id)).join(',')}) ORDER BY r.codigo`);if(geometrias.some(g=>!g.valida||g.srid!==4326))throw Error('Geometría inválida');
 const salida={apto:velocidad.errores===0,grupos:filas.length,servicios:filas.length*7,porGrupo:filas,gps:integridad.gps,gpsInvalidos:integridad.invalidos,eventosFuturos:futuro,gpsFuturo,velocidad,elegibilidad,geometrias};console.log(JSON.stringify(salida));if(velocidad.errores)throw Error('Lote rechazado por calidad de velocidad; no se declara completado.');return salida;
}
export async function seleccionarEscenario(fecha){
 await comprobarDestino(true);const m=await leer('territorial-manifiesto.json'); // solo lectura de la BD
 fecha=fecha||new Date(Date.now()-4*3600000).toISOString().slice(0,10);
 const grupo=m.colectivas.find(c=>c.fecha===fecha);if(!grupo)throw Error('Fecha no preparada. No se crea automáticamente otro mes de datos.');
 const servicios=grupo.servicios.map(s=>{const actual=consulta(`SELECT a.id,u.nombre_usuario conductor,EXISTS(SELECT 1 FROM evento_ejecucion_jornada e WHERE e.jornada_id=j.id AND e.tipo_evento='FIN') terminado FROM jornada j JOIN asignacion_jornada a ON a.jornada_id=j.id AND a.vigente_hasta IS NULL JOIN vinculo_persona_empresa vp ON vp.id=a.vinculo_persona_empresa_id JOIN usuario u ON u.persona_natural_id=vp.persona_id WHERE j.id=${q(s.jornadaId)}`)[0];if(!actual||actual.id!==s.asignacion||actual.conductor!==s.conductor)throw Error('Asignación cambiada: revise el servicio antes de simular.');return{...s,finRegistrado:actual.terminado};});
 if(servicios.length!==7||new Set(servicios.map(s=>s.conductor)).size!==7)throw Error('Se requieren siete responsables distintos');
 const salida={...grupo,servicios,territorial:true};await writeFile(new URL('colectiva-actual.json',dir),JSON.stringify(salida,null,1));console.log(JSON.stringify({codigo:grupo.codigo,fecha,servicios:7,terminados:servicios.filter(s=>s.finRegistrado).length,inicio:grupo.inicio,fin:grupo.fin}));return salida;
}
