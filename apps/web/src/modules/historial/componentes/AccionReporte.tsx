import { Link } from 'react-router-dom';
import { useCapacidades } from '../../../app/capacidades';
export function AccionReporte({tipo,servicio,inicio}:{tipo:'FISCALIZACION'|'CORRECTIVAS';servicio:string;inicio:string}){
 const {accesos}=useCapacidades();if(accesos['/reportes-servicio']!=='permitido')return null;
 const dia=new Date(Date.parse(inicio)-4*3600000).toISOString().slice(0,10);
 const q=new URLSearchParams({tipo,servicioId:servicio,desde:dia,hasta:dia});
 return <Link className="boton boton-secundario" to={`/reportes-servicio?${q}`}>Preparar reporte</Link>;
}
