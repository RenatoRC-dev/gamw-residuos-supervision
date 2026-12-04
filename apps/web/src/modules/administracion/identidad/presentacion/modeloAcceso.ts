import { claveQa, mismoPermiso, type AccesoQa, type Clave, type RolQa } from '../api/rbacQa';
import { describirPermiso } from './permisos';

const propuestas:Record<string,{nombre:string;descripcion:string}>={
 'A1 · Administrador municipal · QA':{nombre:'Administrador municipal',descripcion:'Administra cuentas, recursos y la planificación municipal dentro de sus facultades.'},
 'A2 · Autoridad municipal · QA':{nombre:'Autoridad municipal',descripcion:'Consulta la planificación, el seguimiento y los antecedentes del servicio.'},
 'A3 · Inspector municipal · QA':{nombre:'Fiscalizador municipal',descripcion:'Registra inspecciones y da seguimiento a expedientes y acciones correctivas.'},
 'A4 · Supervisor de empresa · QA':{nombre:'Supervisor de empresa operadora',descripcion:'Organiza jornadas y atiende acciones correctivas del período autorizado.'},
 'A5 · Conductor · QA':{nombre:'Conductor',descripcion:'Trabaja desde la aplicación móvil con las jornadas que tiene asignadas.'},
};
// Alias de presentación sobre los nombres de plantillas existentes; nunca se usa para autorizar o inferir roles de cuentas.
export const nombrePerfil=(r:Pick<RolQa,'nombre'>)=>propuestas[r.nombre]?.nombre??r.nombre;
export const descripcionPerfil=(r:RolQa)=>propuestas[r.nombre]?.descripcion??(r.permisos.length?`Acceso configurado para ${[...new Set(r.permisos.map(areaPermiso))].join(', ').toLowerCase()}.`:(r.alcance==='ASIGNACION'?'Acceso operativo móvil: ve sus jornadas asignadas, el vehículo y la ruta de cada jornada, registra inicio y fin, envía GPS e incidencias. No incluye funciones administrativas web.':'Sin permisos adicionales; el acceso depende de las asignaciones operativas.'));
export function areaPermiso(p:string) {
 if(p==='JORNADAS_CONSULTAR')return 'Historial, reportes e indicadores';
 if(p.startsWith('USUARIOS_')||p==='PERMISOS_ADMINISTRAR'||/^(EMPRESAS|PERSONAS|VEHICULOS|PERIODOS)_/.test(p))return 'Administración institucional';
 if(/^(RUTAS|REFERENCIA_ESPACIAL|JORNADA|JORNADAS|PLANIFICACION)_/.test(p))return 'Planificación y programación';
 if(/^(GPS|MONITOREO|TRAYECTORIA)_/.test(p))return 'Monitoreo GPS y trazabilidad';
 if(/^(INSPECCION|FISCALIZACION)_/.test(p))return 'Fiscalización';
 if(p.startsWith('CORRECTIVA_'))return 'Incidencias y acciones correctivas';
 if(/^(RECLAMO|PUNTO_CRITICO)_/.test(p))return 'Reclamos y puntos críticos';
 return describirPermiso(p).area;
}
export const unicos=(ps:Clave[])=>ps.filter((p,i)=>ps.findIndex(x=>mismoPermiso(x,p))===i).map(p=>({...p,incluyeHistorico:ps.some(x=>mismoPermiso(x,p)&&x.incluyeHistorico)}));
export function separarAcceso(d:AccesoQa) {
 const base=unicos(d.base.map(claveQa));const explicitos=unicos(d.adicionales.map(claveQa));
 return {base,adicionales:explicitos.filter(p=>!base.some(b=>mismoPermiso(b,p))),previos:explicitos.filter(p=>base.some(b=>mismoPermiso(b,p))),restricciones:unicos(d.exclusiones.map(claveQa)),efectivos:unicos(d.efectivos)};
}

export const nombreVisible=(nombre:string)=>nombre.replaceAll('SYNTHETIC QA DATA','Datos sintéticos de prueba');
