import './institucional.css';
import './sistema.css';
import { useId, useRef, useState, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { Icono, type NombreIcono } from './Icono';

export function Boton({ variante='secundario', ocupado=false, icono, children, className='', disabled, ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { variante?: 'primario'|'secundario'|'terciario'|'destructivo'; ocupado?: boolean; icono?: NombreIcono }) {
  return <button {...props} disabled={disabled||ocupado} aria-busy={ocupado||undefined} className={`boton boton-${variante==='terciario'?'texto':variante==='destructivo'?'peligro boton-secundario':variante} ${className}`}>
    {icono&&<Icono nombre={icono} tamano={17}/>} {ocupado?'Guardando…':children}
  </button>;
}
export function BotonIcono({ nombre, etiqueta, ...props }: ButtonHTMLAttributes<HTMLButtonElement>&{nombre:NombreIcono;etiqueta:string}) { return <button {...props} className="boton-icono" aria-label={etiqueta} title={etiqueta}><Icono nombre={nombre}/></button>; }
export function EncabezadoPagina({ titulo, descripcion, seccion, acciones }: {titulo:string;descripcion?:string;seccion?:string;acciones?:ReactNode}) {return <header className="ct-encabezado"><div>{seccion&&<p className="antetitulo">{seccion}</p>}<h1>{titulo}</h1>{descripcion&&<p>{descripcion}</p>}</div>{acciones&&<div className="ct-encabezado-acciones">{acciones}</div>}</header>;}
export function Busqueda({ etiqueta, valor, cambiar, placeholder }: {etiqueta:string;valor:string;cambiar:(v:string)=>void;placeholder?:string}) {const id=useId();return <label className="ct-busqueda" htmlFor={id}><span>{etiqueta}</span><span className="ct-busqueda-control"><Icono nombre="revision" tamano={18}/><input id={id} type="search" value={valor} onChange={e=>cambiar(e.target.value)} placeholder={placeholder}/></span></label>;}
export function BarraFiltros({children}:{children:ReactNode}) {return <div className="ct-filtros">{children}</div>;}
export function EstadoCuenta({activo}:{activo:boolean}) {return <span className={`ct-estado ${activo?'ct-estado-activo':'ct-estado-inactivo'}`}><span aria-hidden="true"/>{activo?'Activa':'Inactiva'}</span>;}
export function Campo({etiqueta,obligatorio=false,ayuda,children}:{etiqueta:string;obligatorio?:boolean;ayuda?:string;children:ReactNode}) {return <label className="ct-campo"><span>{etiqueta}{obligatorio&&<span aria-hidden="true"> *</span>}</span>{children}{ayuda&&<small>{ayuda}</small>}</label>;}
export function Notificacion({children,tipo='exito'}:{children:ReactNode;tipo?:'exito'|'error'|'aviso'}) {return <div role={tipo==='error'?'alert':'status'} className={`ct-notificacion ct-notificacion-${tipo}`}><Icono nombre={tipo==='error'?'error':tipo==='aviso'?'info':'correcto'} tamano={18}/><div>{children}</div></div>;}
export function EstadoVacio({titulo,descripcion,accion}:{titulo:string;descripcion?:string;accion?:ReactNode}) {return <div className="ct-vacio"><Icono nombre="usuarios" tamano={26}/><h3>{titulo}</h3>{descripcion&&<p>{descripcion}</p>}{accion}</div>;}
export function Carga({texto='Cargando información…'}:{texto?:string}) {return <div className="ct-carga" role="status"><span>{texto}</span><div className="ct-esqueleto" aria-hidden="true"/><div className="ct-esqueleto" aria-hidden="true"/></div>;}
export function EstadoError({mensaje,reintentar}:{mensaje:string;reintentar?:()=>void}) {return <Notificacion tipo="error"><p>{mensaje}</p>{reintentar&&<Boton onClick={reintentar}>Volver a intentar</Boton>}</Notificacion>;}
export function MenuAcciones({etiqueta,children}:{etiqueta:string;children:ReactNode}) {const ref=useRef<HTMLDetailsElement>(null);return <details ref={ref} className="ct-menu-acciones" onKeyDown={e=>{if(e.key==='Escape'){ref.current?.removeAttribute('open');ref.current?.querySelector('summary')?.focus();}}}><summary aria-label={etiqueta}><Icono nombre="abajo" tamano={17}/><span>Acciones</span></summary><div onClick={()=>ref.current?.removeAttribute('open')}>{children}</div></details>;}
export interface Columna<T> {titulo:string;contenido:(r:T)=>ReactNode;clase?:string}
export function TablaResponsiva<T>({etiqueta,registros,columnas,clave}:{etiqueta:string;registros:T[];columnas:Columna<T>[];clave:(r:T)=>string}) {return <table className="ct-tabla" aria-label={etiqueta}><thead><tr>{columnas.map(c=><th key={c.titulo} scope="col">{c.titulo}</th>)}</tr></thead><tbody>{registros.map(r=><tr key={clave(r)}>{columnas.map(c=><td key={c.titulo} className={c.clase} data-etiqueta={c.titulo}>{c.contenido(r)}</td>)}</tr>)}</tbody></table>;}
export interface OpcionSeleccion {id:string;nombre:string;descripcion:string;grupo:string;disabled?:boolean}
/** Catálogo buscable agrupado por módulo. `originales` marca altas/bajas respecto al estado guardado. */
export function SelectorBuscable({opciones,seleccionados,cambiar,disabled=false,originales}:{opciones:OpcionSeleccion[];seleccionados:string[];cambiar:(v:string[])=>void;disabled?:boolean;originales?:string[]}) {
 const marca=(id:string)=>!originales?null:seleccionados.includes(id)&&!originales.includes(id)?<em className="ct-marca-cambio ct-marca-alta">Se añadirá</em>:!seleccionados.includes(id)&&originales.includes(id)?<em className="ct-marca-cambio ct-marca-baja">Se retirará</em>:null;
 const [buscar,setBuscar]=useState(''),[soloSeleccion,setSoloSeleccion]=useState(false);
 const normal=(s:string)=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
 const visibles=opciones.filter(o=>(!soloSeleccion||seleccionados.includes(o.id))&&normal(`${o.nombre} ${o.descripcion} ${o.grupo}`).includes(normal(buscar)));
 const grupos=[...new Set(visibles.map(o=>o.grupo))];
 return <div className="ct-selector"><Busqueda etiqueta="Buscar permisos" valor={buscar} cambiar={setBuscar} placeholder="Busque una función"/>
   <div className="ct-selector-resumen"><p role="status">{seleccionados.length} {seleccionados.length===1?'permiso seleccionado':'permisos seleccionados'}</p><button type="button" className="boton boton-texto" aria-pressed={soloSeleccion} onClick={()=>setSoloSeleccion(!soloSeleccion)}>{soloSeleccion?'Ver todos':'Ver seleccionados'}</button></div>
   {!visibles.length&&<EstadoVacio titulo="Sin permisos disponibles" descripcion="Cambie la búsqueda o revise el ámbito seleccionado."/>}
   {grupos.map(g=>{const delGrupo=visibles.filter(o=>o.grupo===g),habilitados=delGrupo.filter(o=>!o.disabled).map(o=>o.id),marcados=delGrupo.filter(o=>seleccionados.includes(o.id)).length,todos=habilitados.length>0&&habilitados.every(id=>seleccionados.includes(id));
    return <details className="ct-grupo-permisos" key={g} open={!!buscar||soloSeleccion||grupos.length===1}><summary>{g}<span>{marcados>0?`${marcados} de ${delGrupo.length}`:`${delGrupo.length}`}</span></summary><div>
     {habilitados.length>1&&<label className="ct-opcion ct-opcion-grupo"><input type="checkbox" checked={todos} ref={el=>{if(el)el.indeterminate=!todos&&habilitados.some(id=>seleccionados.includes(id));}} disabled={disabled}
       onChange={e=>cambiar(e.target.checked?[...new Set([...seleccionados,...habilitados])]:seleccionados.filter(id=>!habilitados.includes(id)))}/><span><strong>Todo el módulo</strong></span></label>}
     {delGrupo.map(o=><label key={o.id} className="ct-opcion" data-seleccionada={seleccionados.includes(o.id)||undefined}><input type="checkbox" checked={seleccionados.includes(o.id)} disabled={disabled||o.disabled} onChange={e=>cambiar(e.target.checked?[...seleccionados,o.id]:seleccionados.filter(id=>id!==o.id))}/><span><strong>{o.nombre}</strong><small>{o.descripcion}</small></span>{marca(o.id)}</label>)}</div></details>;})}
 </div>;
}
