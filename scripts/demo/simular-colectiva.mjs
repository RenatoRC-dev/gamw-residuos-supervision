// DEMO ONLY: una colectiva existente, siete cuentas distintas, reloj real y final finito.
import {createHash} from 'node:crypto';
import {open,readFile,writeFile,unlink} from 'node:fs/promises';
import {dirDemo,apiDemo,claveDemo} from '../comun/entorno.mjs';
// Estado de ejecución (PID, control, estado) en .local/demo: nunca se versiona.
const dir=dirDemo,control=new URL('simulador-control.json',dir),estadoUrl=new URL('simulador-estado.json',dir),lock=new URL('simulador.lock',dir);
const leer=async(url,def)=>{try{return JSON.parse(await readFile(url,'utf8'));}catch{return def;}};
const orden=process.argv.find(a=>['--estado','--pausar','--reanudar','--detener'].includes(a));
if(orden){
 if(orden==='--estado'){const e=await leer(estadoUrl,{});let pid=Number(await readFile(lock,'utf8').catch(()=>0)),activo=false;try{if(pid){process.kill(pid,0);activo=true;}}catch{}const ctl=await leer(control,{orden:'CONTINUAR'}),fases=Object.values(e.servicios??{}).map(s=>s.fase),fase=activo&&fases.length===7&&fases.every(f=>f==='PAUSADA')?'PAUSADA':activo&&fases.length===7&&fases.every(f=>f==='EN_CURSO')?'EN_CURSO':e.fase;console.log(JSON.stringify({activo,pid:activo?pid:null,...e,fase,control:ctl}));}
 else {await writeFile(control,JSON.stringify({orden:{'--pausar':'PAUSA','--reanudar':'CONTINUAR','--detener':'DETENER'}[orden],solicitadoEn:new Date().toISOString()}));console.log('Control solicitado:',orden);}
 process.exit(0);
}
const api=apiDemo,clave=claveDemo();
if(!clave)throw Error('Falta credencial local DEMO');
const plan=await leer(new URL('colectiva-actual.json',dir),null);
if(!plan?.territorial||plan.servicios.length!==7||new Set(plan.servicios.map(s=>s.conductor)).size!==7)throw Error('Prepare una colectiva territorial de siete conductores distintos.');
const hoy=new Date(Date.now()-4*3600000).toISOString().slice(0,10);
if(plan.fecha!==hoy)throw Error('El simulador solo opera la fecha actual de Bolivia; no reproduce ni reabre historia.');
let file;
try{file=await open(lock,'wx');}catch{
 const pid=Number(await readFile(lock,'utf8').catch(()=>0));let activo=false;try{if(pid){process.kill(pid,0);activo=true;}}catch{}
 if(activo){console.log('Ya existe un simulador activo');process.exit(0);}await unlink(lock);file=await open(lock,'wx');
}
await file.write(String(process.pid));await writeFile(control,JSON.stringify({orden:'CONTINUAR'}));
const previo=await leer(estadoUrl,{}),estado=previo.codigo===plan.codigo?previo:{codigo:plan.codigo,procedencia:'GPS SIMULADO, no dispositivo físico ni cumplimiento',servicios:{}};
estado.iniciadoEn=new Date().toISOString();estado.fase='INICIANDO';
let escritura=Promise.resolve();
const guardar=()=>{escritura=escritura.then(()=>writeFile(estadoUrl,JSON.stringify({...estado,actualizadoEn:new Date().toISOString()},null,1)));return escritura;};
const uuid=v=>{const h=createHash('sha256').update('demo-colectiva:'+v).digest('hex');return `${h.slice(0,8)}-${h.slice(8,12)}-5${h.slice(13,16)}-a${h.slice(17,20)}-${h.slice(20,32)}`;};
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const dist=(a,b)=>{const k=Math.PI/180;return 12742017.6*Math.asin(Math.sqrt(Math.sin((b[1]-a[1])*k/2)**2+Math.cos(a[1]*k)*Math.cos(b[1]*k)*Math.sin((b[0]-a[0])*k/2)**2));};
const login=async user=>{const r=await fetch(api+'/autenticacion/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({nombreUsuario:user,contrasena:clave})});if(!r.ok)throw Error('Ingreso rechazado '+r.status);return(await r.json()).tokenAcceso;};
async function operar(s){
 let token=await login(s.conductor);
 const st=estado.servicios[s.placa]??{conductor:s.conductor,circuito:s.codigoRuta,ultimoPaso:-1,muestrasEnviadas:0,fase:'ESPERANDO'};
 estado.servicios[s.placa]=st;await guardar();
 const req=async(path,data)=>{for(let i=0;i<20;i++){try{const r=await fetch(api+path,{method:data?'POST':'GET',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:data?JSON.stringify(data):undefined,signal:AbortSignal.timeout(15000)});if(r.status===401){token=await login(s.conductor);continue;}if(!r.ok)throw Error('Operación rechazada '+r.status+': '+await r.text());return await r.json();}catch(e){if(i===19)throw e;await sleep(5000);}}};
 const lectura=await req(`/mis-jornadas/${s.jornadaId}/ejecucion?asignacionId=${s.asignacion}`);
 if(lectura.fin||s.finRegistrado){st.fase='FINALIZADA_PREVIAMENTE';await guardar();return;}
 const base=`/jornadas/${s.jornadaId}/ejecucion`,ini=Math.max(Date.parse(s.inicioProgramado),Date.parse(s.asignadoEn)+1000),fin=Date.parse(s.finProgramado);
 const puntos=s.geometria.coordinates,longitudes=puntos.slice(1).map((p,i)=>dist(puntos[i],p)),total=longitudes.reduce((a,b)=>a+b,0),duracion=fin-ini;
 if(duracion<=0)throw Error('Intervalo no operativo');
 const ordenActual=async()=> (await leer(control,{orden:'CONTINUAR'})).orden;
 while(Date.now()<ini){const o=await ordenActual();st.fase=o==='PAUSA'?'PAUSADA':'ESPERANDO_HORARIO';await guardar();if(o==='DETENER'){st.fase='DETENIDA_SIN_INICIO';await guardar();return;}await sleep(Math.min(5000,ini-Date.now()));}
 let iniciada=!!lectura.inicio,primeraCaptura=lectura.inicio?Date.parse(lectura.inicio.capturadoEn):null,k=Math.max(0,st.ultimoPaso+1);
 while(Date.now()<=fin){
  const o=await ordenActual();
  if(o==='DETENER'){st.fase='DETENCION_SOLICITADA';break;}
  if(o==='PAUSA'){st.fase='PAUSADA';st.ultimoPaso=Math.max(st.ultimoPaso,Math.floor((Date.now()-ini)/30000));k=st.ultimoPaso+1;await guardar();await sleep(5000);continue;}
  if(!iniciada){primeraCaptura=Math.max(ini,Date.now()-1000);k=Math.max(k,Math.ceil((primeraCaptura-ini)/30000));await req(base+'/inicio',{eventoClienteId:uuid('inicio:'+s.jornadaId),asignacionJornadaId:s.asignacion,capturadoEn:new Date(primeraCaptura).toISOString()});iniciada=true;}
  st.fase='EN_CURSO';const hasta=Math.floor((Date.now()-ini)/30000),posiciones=[];
  for(;k<=hasta;k++){
   st.ultimoPaso=k;
   if(k%240>=100&&k%240<=108)continue; // intervalo sin muestras: no se interpola.
   const t=ini+k*30000;
   let restante=total*Math.max(0,Math.min(1,(t-primeraCaptura)/(fin-primeraCaptura))),j=0;while(j<longitudes.length-1&&restante>longitudes[j])restante-=longitudes[j++];
   const f=longitudes[j]?restante/longitudes[j]:0,a=puntos[j],b=puntos[j+1];
   if(t<primeraCaptura)continue;
   posiciones.push({capturaId:uuid(`gps:${s.jornadaId}:${k}`),capturadoEn:new Date(t).toISOString(),latitud:+(a[1]+(b[1]-a[1])*f).toFixed(7),longitud:+(a[0]+(b[0]-a[0])*f).toFixed(7),precisionMetros:6+k%10});
  }
  for(let i=0;i<posiciones.length;i+=80)await req(base+'/posiciones-gps',{asignacionJornadaId:s.asignacion,posiciones:posiciones.slice(i,i+80)});
  st.muestrasEnviadas+=posiciones.length;await guardar();await sleep(5000);
 }
 if(iniciada){await req(base+'/fin',{eventoClienteId:uuid('fin:'+s.jornadaId),asignacionJornadaId:s.asignacion,capturadoEn:new Date(Date.now()).toISOString()});st.fase='FINALIZADA';}
 else st.fase='DETENIDA_SIN_INICIO';
 await guardar();
}
try{
 console.log('Simulación finita',plan.codigo,'7 vehículos; horario real Bolivia, sin ciclos automáticos');
 const resultados=await Promise.allSettled(plan.servicios.map(async s=>{try{await operar(s);}catch(e){estado.servicios[s.placa]={...estado.servicios[s.placa],fase:'ERROR',error:String(e.message)};estado.fase='ERROR_PARCIAL';await guardar();throw e;}}));if(resultados.some(r=>r.status==='rejected'))throw Error('Uno o más servicios tuvieron error; revisar estado.');estado.fase='FINALIZADO';await guardar();
}catch(e){estado.fase='ERROR';estado.error=String(e.message);await guardar();throw e;}
finally{await escritura;await file.close();await unlink(lock).catch(()=>{});}
