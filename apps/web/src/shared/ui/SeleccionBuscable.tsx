import { useEffect, useId, useRef, useState, type ReactNode } from 'react';

export interface ElementoSeleccion { id: string; nombre: string; detalle?: string }
/** Selección única con controles nativos de teclado, búsqueda y páginas cortas. */
export function SeleccionBuscable({ etiqueta, opciones, valor, cambiar, disabled = false, buscarOpciones, cabecera, pie, cargando, error }: {
  etiqueta: string; opciones: ElementoSeleccion[]; valor: string; cambiar: (id: string) => void; disabled?: boolean;
  buscarOpciones?: (texto:string)=>void; cabecera?:ReactNode; pie?:ReactNode; cargando?:boolean; error?:string;
}) {
  const id = useId();
  const nodo = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    const cerrar = (e: PointerEvent) => { if (nodo.current && !nodo.current.contains(e.target as Node)) nodo.current.open = false; };
    document.addEventListener('pointerdown', cerrar);
    return () => document.removeEventListener('pointerdown', cerrar);
  }, []);
  const [buscar, setBuscar] = useState(''), [pagina, setPagina] = useState(0);
  const normalizar = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const visibles = opciones.filter(o => !!buscarOpciones || normalizar(`${o.nombre} ${o.detalle ?? ''}`).includes(normalizar(buscar)));
  const paginaActual = Math.min(pagina, Math.max(0, Math.ceil(visibles.length / 8) - 1));
  const elegida = opciones.find(o => o.id === valor);
  const mostrar = (d:HTMLDetailsElement) => {
    const panel=d.querySelector('fieldset'); if(!panel)return;
    if(typeof panel.showPopover==='function') {
      if(d.open){const r=d.getBoundingClientRect(),w=Math.min(440,window.innerWidth-32),h=Math.min(480,window.innerHeight-32);panel.style.left=`${Math.max(16,Math.min(r.left,window.innerWidth-w-16))}px`;panel.style.top=`${Math.max(16,Math.min(window.innerHeight-h-16,r.bottom+8))}px`;panel.showPopover();}
      else panel.hidePopover();
    }
    if(d.open)d.querySelector<HTMLInputElement>('input[type="search"]')?.focus();
  };
  return <details ref={nodo} className="ct-seleccion-unica" onToggle={e => mostrar(e.currentTarget)} onKeyDown={e => { if (e.key === 'Escape') { e.currentTarget.open = false; e.currentTarget.querySelector('summary')?.focus(); } }}>
    <summary aria-disabled={disabled || undefined} aria-haspopup="dialog" onClick={e => { if(disabled)e.preventDefault(); }}>{etiqueta}: {elegida?.nombre ?? (valor ? 'Selección conservada' : 'Seleccione una opción')}</summary>
    <fieldset popover="auto" disabled={disabled} role="dialog" aria-label={`Seleccionar ${etiqueta.toLowerCase()}`} onToggle={e=>{if(typeof e.currentTarget.showPopover==='function'&&!e.currentTarget.matches(':popover-open')&&nodo.current?.open)nodo.current.open=false;}}><legend className="visualmente-oculto">{etiqueta}</legend>
      <label htmlFor={`${id}-buscar`}>Buscar {etiqueta.toLowerCase()}</label>
      {cabecera}
      <input id={`${id}-buscar`} type="search" value={buscar} onChange={e => { setBuscar(e.target.value); setPagina(0); buscarOpciones?.(e.target.value); }} />
      {cargando && <p role="status">Buscando opciones autorizadas…</p>}{error && <p role="alert">{error}</p>}
      <label className="ct-seleccion-fila"><input type="radio" name={id} checked={!valor} onChange={() => { cambiar(''); if(nodo.current)nodo.current.open=false; nodo.current?.querySelector('summary')?.focus(); }} />Sin selección</label>
      {(buscarOpciones ? visibles : visibles.slice(paginaActual * 8, paginaActual * 8 + 8)).map(o => <label className="ct-seleccion-fila" key={o.id}>
        <input type="radio" name={id} value={o.id} checked={valor === o.id} onClick={e=>{if(valor===o.id){const d=e.currentTarget.closest('details');if(d){d.open=false;d.querySelector('summary')?.focus();}}}} onChange={e => { cambiar(o.id); const d = e.currentTarget.closest('details'); if (d) { d.open = false; d.querySelector('summary')?.focus(); } }} />
        <span>{o.nombre}{o.detalle && <small>{o.detalle}</small>}</span>
      </label>)}
      {!visibles.length && !cargando && !error && <p role="status">No hay opciones para esta búsqueda.</p>}
      {pie ?? <div className="ct-paginacion"><button type="button" disabled={!paginaActual} onClick={() => setPagina(paginaActual - 1)}>Anterior</button>
        <span role="status">{visibles.length} opciones · página {paginaActual + 1}</span>
        <button type="button" disabled={(paginaActual + 1) * 8 >= visibles.length} onClick={() => setPagina(paginaActual + 1)}>Siguiente</button></div>}
    </fieldset>
  </details>;
}
