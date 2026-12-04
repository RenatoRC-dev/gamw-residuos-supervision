// Helper del único generador existente: generar-rutas.mjs --territorial.
// OSM/ODbL + OSRM driving. No certifica accesibilidad física de camión ni límites oficiales.
// Fuentes y geometrías cacheadas versionadas en scripts/demo/datos: la instalación NO vuelve a consultar OSRM.
import {readFile,writeFile} from 'node:fs/promises';
const dir=new URL('./datos/',import.meta.url);
export const distancia=(a,b)=>{const k=Math.PI/180;return 12742017.6*Math.asin(Math.sqrt(Math.sin((b[1]-a[1])*k/2)**2+Math.cos(a[1]*k)*Math.cos(b[1]*k)*Math.sin((b[0]-a[0])*k/2)**2));};
const grilla=(x,y,cols,rows,dx=.004,dy=.0035)=>Array.from({length:rows},(_,j)=>Array.from({length:cols},(_,i)=>[x+(j%2?cols-1-i:i)*dx,y+j*dy])).flat();
const circuitos=[
 {codigo:'WAR-C01',nombre:'Warnes centro y mercados',areas:['Warnes centro','Plaza principal','Calles centrales'],anclas:grilla(-63.175,-17.521,5,4,.004,.004)},
 {codigo:'WAR-C02',nombre:'Warnes norte, Las Barreras y Azuzaquí',areas:['Warnes norte','Las Barreras','Azuzaquí'],anclas:[...grilla(-63.177,-17.499,3,3),...grilla(-63.185,-17.454,3,3),...grilla(-63.164,-17.438,3,3)]},
 {codigo:'WAR-C03',nombre:'Integración del Norte y Valle Sánchez',areas:['Integración del Norte','Valle Sánchez'],anclas:[...grilla(-63.18,-17.605,4,3),...grilla(-63.171,-17.667,4,4)]},
 {codigo:'WAR-C04',nombre:'Satélite Norte y calles residenciales',areas:['Satélite Norte','Avenida principal','Sectores residenciales'],anclas:grilla(-63.143,-17.611,5,5,.0035,.003)},
 {codigo:'WAR-C05',nombre:'Pentaguazú y conexiones orientales',areas:['Pentaguazú 1','Pentaguazú 2 y 3'],anclas:[...grilla(-63.111,-17.569,3,3,.003,.003),...grilla(-63.1,-17.593,3,3,.003,.003),...grilla(-63.060,-17.610,3,3,.003,.003)]},
 {codigo:'WAR-C06',nombre:'Juan Pablo II y Buena Fe',areas:['Juan Pablo II, referencia aproximada','Buena Fe'],anclas:[...grilla(-63.158,-17.594,4,4,.003,.003),...grilla(-63.144,-17.622,4,3,.003,.003)]},
 {codigo:'WAR-C07',nombre:'Clara Chuchío y accesos residenciales',areas:['Clara Chuchío','Camino a Clara Chuchío','Calles residenciales adyacentes'],anclas:grilla(-63.118,-17.628,5,5,.004,.004)},
];
export async function prepararGeografia(){
 const red=JSON.parse(await readFile(new URL('fuentes/red-vial-osm.json',dir),'utf8'));
 const vias=red.elements.filter(w=>w.type==='way'&&['residential','unclassified','tertiary','living_street'].includes(w.tags?.highway)&&!['no','private'].includes(w.tags?.access)&&!['no','private'].includes(w.tags?.motor_vehicle)&&!['no','private'].includes(w.tags?.motorcar));
 const nodos=[...new Map(vias.flatMap(w=>(w.geometry??[]).map((g,i)=>[w.nodes[i],{p:[g.lon,g.lat],via:w.id,tipo:w.tags.highway,nombre:w.tags.name??'Calle sin nombre OSM'}]))).values()];
 let cache;try{cache=JSON.parse(await readFile(new URL('rutas-territoriales.json',dir),'utf8'));}catch{cache={version:1,fuenteOSM:red.osm3s?.timestamp_osm_base,atribucion:'© OpenStreetMap contributors, ODbL; OSRM driving, consulta puntual cacheada',rutas:[]};}
 for(const c of circuitos){
  if(cache.rutas.some(r=>r.codigo===c.codigo)){console.log(c.codigo,'caché conservada');continue;}
  const seleccion=[];
  for(const a of c.anclas){
   let mejor=null,d=Infinity;for(const n of nodos){const dd=distancia(a,n.p);if(dd<d){mejor=n;d=dd;}}
   // No inventar calles en zonas sin red; registrar ancla descartada.
   if(d<=420&&(!seleccion.length||distancia(seleccion.at(-1).p,mejor.p)>90))seleccion.push({...mejor,desajusteAncla:Math.round(d)});
  }
  if(seleccion.length<12)throw Error(c.codigo+': red residencial insuficiente ('+seleccion.length+')');
  const w=seleccion.map(n=>n.p);w.push(w[0]);
  const url=`https://router.project-osrm.org/route/v1/driving/${w.map(p=>p.join(',')).join(';')}?overview=full&geometries=geojson&steps=true&continue_straight=true`;
  const resp=await fetch(url,{headers:{'User-Agent':'CiviTraza-local-demo-territorial/1.0'},signal:AbortSignal.timeout(60000)});if(!resp.ok)throw Error('OSRM '+resp.status);
  const j=await resp.json();if(j.code!=='Ok')throw Error(c.codigo+': '+j.code);
  const r=j.routes[0],coords=r.geometry.coordinates,maxSnapping=Math.max(...j.waypoints.map(p=>p.distance));
  const longitud=coords.slice(1).reduce((s,p,i)=>s+distancia(coords[i],p),0);
  const pasos=r.legs.flatMap(l=>l.steps);const autopista=pasos.filter(s=>s.name?.includes('RN4')||s.ref?.includes('4')).reduce((s,p)=>s+p.distance,0);
  if(maxSnapping>80||coords.length<100||longitud<8000||longitud>65000)throw Error(c.codigo+': revisar geometría '+JSON.stringify({maxSnapping,longitud,vertices:coords.length}));
  const salida={...c,codigoRuta:c.codigo+'-TER',anclas:undefined,waypoints:w,seleccionOSM:seleccion,geometria:r.geometry,longitudMetros:Math.round(longitud),duracionConduccionOSRMSegundos:r.duration,horasProgramadas:4,maxSnappingMetros:maxSnapping,proporcionRN4:autopista/r.distance,velocidadMediaTurnoKmh:+(longitud/4000).toFixed(1),trazadoEn:new Date().toISOString(),nota:'Sector operativo ilustrativo; OSM no acredita límites distritales, transitabilidad pesada ni cobertura contractual.'};
  cache.rutas.push(salida);await writeFile(new URL('rutas-territoriales.json',dir),JSON.stringify(cache,null,1));
  console.log(c.codigo,JSON.stringify({metros:salida.longitudMetros,waypoints:w.length,vertices:coords.length,snap:Math.round(maxSnapping),kmhTurno:salida.velocidadMediaTurnoKmh,proporcionRN4:salida.proporcionRN4}));
  await new Promise(r=>setTimeout(r,1500));
 }
 // Tres variantes cortas por calles para evidencia sintética; no cambian la ruta planificada.
 for(const r of cache.rutas.filter(r=>['WAR-C01','WAR-C04','WAR-C06'].includes(r.codigo)&&!r.desvio)){
  const w=r.waypoints.map(p=>[...p]),a=w[5];
  const n=nodos.filter(n=>distancia(a,n.p)>220&&distancia(a,n.p)<400).sort((a,b)=>a.via-b.via)[0];
  if(!n)throw Error('Sin alternativa vial verificable '+r.codigo);
  w.splice(6,0,n.p);
  const resp=await fetch(`https://router.project-osrm.org/route/v1/driving/${w.map(p=>p.join(',')).join(';')}?overview=full&geometries=geojson&continue_straight=true`,{signal:AbortSignal.timeout(60000)});
  const j=await resp.json();if(j.code!=='Ok'||Math.max(...j.waypoints.map(p=>p.distance))>80)throw Error('Variante no validada');
  r.desvio={geometria:j.routes[0].geometry,metros:Math.round(j.routes[0].distance),waypointAdicional:n.p,viaOSM:n.via,nota:'Desvío sintético por calles; no cumplimiento ni recorrido real.'};
  await writeFile(new URL('rutas-territoriales.json',dir),JSON.stringify(cache,null,1));
  console.log(r.codigo,'variante vial cacheada',r.desvio.metros);await new Promise(r=>setTimeout(r,1500));
 }
 const aSegmento=(p,a,b)=>{const vx=b[0]-a[0],vy=b[1]-a[1],t=Math.max(0,Math.min(1,((p[0]-a[0])*vx+(p[1]-a[1])*vy)/(vx*vx+vy*vy||1)));return distancia(p,[a[0]+t*vx,a[1]+t*vy]);};
 for(const r of cache.rutas.filter(r=>['WAR-C04','WAR-C06'].includes(r.codigo)&&!r.desvioTerritorial2)){
  const w=r.waypoints.map(p=>[...p]),a=w[5],coords=r.geometria.coordinates;
  const candidatos=nodos.filter(n=>distancia(a,n.p)>150&&distancia(a,n.p)<700).map(n=>({...n,separacion:Math.min(...coords.slice(1).map((b,i)=>aSegmento(n.p,coords[i],b)))})).filter(n=>n.separacion>100).sort((a,b)=>a.separacion-b.separacion);
  if(!candidatos.length)throw Error('No hay desvío independiente verificable '+r.codigo);
  const n=candidatos[0];w.splice(6,0,n.p);
  const j=await(await fetch(`https://router.project-osrm.org/route/v1/driving/${w.map(p=>p.join(',')).join(';')}?overview=full&geometries=geojson&continue_straight=true`,{signal:AbortSignal.timeout(60000)})).json();if(j.code!=='Ok')throw Error('Variante vial rechazada');
  r.desvioTerritorial2={geometria:j.routes[0].geometry,metros:Math.round(j.routes[0].distance),separacionMinimaWaypoint:Math.round(n.separacion),viaOSM:n.via,nota:'Variante sintética de una calle paralela para dos servicios nuevos del escenario; no cambia la planificación.'};
  await writeFile(new URL('rutas-territoriales.json',dir),JSON.stringify(cache,null,1));console.log(r.codigo,'variante independiente',r.desvioTerritorial2.metros,n.separacion);await new Promise(r=>setTimeout(r,1500));
 }
 return cache;
}
