import { requestJson } from '../../../../shared/api/http';
import type { EmpresaOperadora, PeriodoServicio, FuncionOperativa, DatosPersona } from './registroOperativo';
export interface CuentaPersonal {id:string;nombreUsuario:string;activo:boolean;primerAcceso?:boolean}
export interface FilaPersonal {id:string;personaId:string;nombre:string;fechaInicio:string;fechaFin:string|null;activo:boolean;personaActiva:boolean;funciones:string;estadoAcceso:'SIN_CUENTA'|'PRIMER_ACCESO'|'ACTIVA'|'DESACTIVADA'|'NO_AUTORIZADO';cuentas?:CuentaPersonal[];usuarios?:string[]}
export interface ContextoPersonal {empresa:EmpresaOperadora;periodos:PeriodoServicio[];funciones:FuncionOperativa[];personal:FilaPersonal[];capacidades:{gestionarPersonal:boolean;consultarCuentas:boolean;gestionarCuentas:boolean;provisionManual:boolean};historial:{operacion:string;motivo:string;registradaEn:string;actor:string}[]}
export interface PersonaEncontrada {id:string;nombre:string;documentoParcial:string;activo:boolean;yaIncorporada:boolean}
export interface ResultadoPersonas {registros:PersonaEncontrada[];siguiente:number|null}
export interface ContextoEmpresa {id:string;empresaId:string;empresa:string;fechaInicio:string;fechaFin:string}
export interface ActuacionEmpresa {operacion:'ALTA_IDENTIDAD'|'INCORPORAR'|'ACTUALIZAR_VINCULO';motivo:string;registradaEn:string;actor:string;persona:string}
/** gestionarPersonal: PERSONAL_EMPRESA_GESTIONAR; gestionarAccesos: CUENTAS_EMPRESA_APROVISIONAR (V26), ambos vigentes en el período. */
export interface EquipoEmpresa {contexto:ContextoEmpresa;personal:FilaPersonal[];vehiculos:{id:string;placa:string;activo:boolean;vinculoActivo:boolean;fechaInicio:string;fechaFin:string|null}[];gestionarPersonal:boolean;gestionarAccesos:boolean;perfilesOperativos?:{id:string;nombre:string}[];funciones:FuncionOperativa[];historial:ActuacionEmpresa[]}
export interface IncorporacionEmpresa {solicitudId:string;personaId?:string;persona?:DatosPersona;fechaInicio:string;fechaFin:string;funcionOperativaIds:string[];motivo:string}
export interface CierreVinculoEmpresa {solicitudId:string;fechaFin:string;activo:boolean;motivo:string}
export interface Incorporacion {solicitudId:string;personaId:string;periodoReferenciaId:string;fechaInicio:string;fechaFin:string;funcionOperativaIds:string[];motivo:string}
// Directorio municipal global (UX-02.6): datos de cuenta y empresa solo si el servidor los autoriza.
export interface VinculoPersona {id:string;empresaId:string;empresa:string;fechaInicio:string;fechaFin:string|null;activo:boolean;funciones:string}
/** Perfil vigente de una cuenta: `empresa` nula = ámbito municipal. Solo llega con PERMISOS_ADMINISTRAR. */
export interface PerfilCuenta {rolId:string;nombre:string;alcance:string;empresa:string|null}
export interface CuentaDirectorio extends CuentaPersonal {creadoEn?:string;perfiles?:PerfilCuenta[]}
export interface FilaDirectorio {id:string;nombre:string;documento:string;activo:boolean;vinculos?:VinculoPersona[];estadoAcceso:FilaPersonal['estadoAcceso'];cuentas?:CuentaDirectorio[]}
export interface CapacidadesDirectorio {gestionarPersonas:boolean;vincular:boolean;consultarCuentas:boolean;consultarPeriodos:boolean;provisionManual:boolean;consultarPersonas?:boolean;administrarPerfiles?:boolean;filtrarAlcance?:boolean;crearCuentas?:boolean}
export interface DirectorioPersonal {registros:FilaDirectorio[];total:number;siguiente:number|null;empresas:{id:string;razonSocial:string;activo:boolean}[];funciones:FuncionOperativa[];perfiles?:{id:string;nombre:string;alcance:string}[];capacidades:CapacidadesDirectorio}
export interface FichaPersona {persona:import('./registroOperativo').PersonaNatural;vinculos:VinculoPersona[];estadoAcceso:FilaPersonal['estadoAcceso'];cuentas:(CuentaDirectorio&{creadoEn:string})[];historial:{operacion:string;motivo:string;registradaEn:string;actor:string;empresa:string}[]}
export interface FiltrosDirectorio {buscar:string;empresa:string;funcion:string;acceso:string;desde:number;perfil?:string;alcance?:string}
/** Ámbito visible: perfiles por período → empresa; vínculo vigente → empresa; cuenta sin ninguno → Municipal. */
export function ambitosPersona(f:Pick<FilaDirectorio,'cuentas'|'vinculos'>):string[]{
 const a=new Set<string>();
 for(const c of f.cuentas??[])for(const p of c.perfiles??[])a.add(p.empresa??'Municipal');
 for(const v of f.vinculos??[])if(v.activo)a.add(v.empresa);
 if(!a.size&&f.cuentas?.length)a.add('Municipal');
 return [...a];
}
export const apiDirectorio={
 listar:(f:FiltrosDirectorio,signal?:AbortSignal)=>{const q=new URLSearchParams({buscar:f.buscar,acceso:f.acceso,desplazamiento:String(f.desde)});if(f.empresa)q.set('empresa',f.empresa);if(f.funcion)q.set('funcion',f.funcion);if(f.perfil)q.set('perfil',f.perfil);if(f.alcance)q.set('alcance',f.alcance);
  return requestJson<DirectorioPersonal>(`/incorporacion/personal?${q}`,'GET',undefined,signal);},
 ficha:(persona:string,signal?:AbortSignal)=>requestJson<FichaPersona>(`/incorporacion/personas/${encodeURIComponent(persona)}`,'GET',undefined,signal),
};
const ruta=(empresa:string)=>`/incorporacion/empresas/${encodeURIComponent(empresa)}`;
export const apiPersonal={
 contexto:(empresa:string,signal?:AbortSignal)=>requestJson<ContextoPersonal>(ruta(empresa),'GET',undefined,signal),
 buscar:(empresa:string,buscar:string,desde:number,signal?:AbortSignal)=>requestJson<ResultadoPersonas>(`${ruta(empresa)}/personas?buscar=${encodeURIComponent(buscar)}&desplazamiento=${desde}`,'GET',undefined,signal),
 alta:(empresa:string,datos:{solicitudId:string;persona:DatosPersona;motivo:string})=>requestJson<{id:string;nombres:string}>(`${ruta(empresa)}/personas`,'POST',datos),
 incorporar:(empresa:string,datos:Incorporacion)=>requestJson(`${ruta(empresa)}/vinculos`,'POST',datos),
 contextos:(signal?:AbortSignal)=>requestJson<ContextoEmpresa[]>('/empresa/mi-contexto','GET',undefined,signal),
 equipo:(periodo:string,signal?:AbortSignal)=>requestJson<EquipoEmpresa>(`/empresa/periodos/${encodeURIComponent(periodo)}/equipo`,'GET',undefined,signal),
 // Personal propio de la empresa en el período autorizado (el servidor verifica concesión, empresa y período).
 buscarDocumento:(periodo:string,documento:string,signal?:AbortSignal)=>requestJson<PersonaEncontrada[]>(`/empresa/periodos/${encodeURIComponent(periodo)}/personas?documento=${encodeURIComponent(documento)}`,'GET',undefined,signal),
 incorporarEmpresa:(periodo:string,datos:IncorporacionEmpresa)=>requestJson(`/empresa/periodos/${encodeURIComponent(periodo)}/personal`,'POST',datos),
 actualizarVinculoEmpresa:(periodo:string,vinculo:string,datos:CierreVinculoEmpresa)=>requestJson(`/empresa/periodos/${encodeURIComponent(periodo)}/personal/${encodeURIComponent(vinculo)}`,'PUT',datos),
};
