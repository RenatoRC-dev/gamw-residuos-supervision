import { useId, useState } from 'react';

export interface ElementoSeleccion { id: string; nombre: string; detalle?: string }
/** Selección única con controles nativos de teclado, búsqueda y páginas cortas. */
export function SeleccionBuscable({ etiqueta, opciones, valor, cambiar, disabled = false }: {
  etiqueta: string; opciones: ElementoSeleccion[]; valor: string; cambiar: (id: string) => void; disabled?: boolean;
}) {
  const id = useId();
  const [buscar, setBuscar] = useState(''), [pagina, setPagina] = useState(0);
  const normalizar = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const visibles = opciones.filter(o => normalizar(`${o.nombre} ${o.detalle ?? ''}`).includes(normalizar(buscar)));
  const paginaActual = Math.min(pagina, Math.max(0, Math.ceil(visibles.length / 8) - 1));
  const elegida = opciones.find(o => o.id === valor);
  return <details className="ct-seleccion-unica" onKeyDown={e => { if (e.key === 'Escape') { e.currentTarget.open = false; e.currentTarget.querySelector('summary')?.focus(); } }}>
    <summary aria-disabled={disabled || undefined}>{etiqueta}: {elegida?.nombre ?? (valor ? 'Selección conservada' : 'Seleccione una opción')}</summary>
    <fieldset disabled={disabled}><legend className="visualmente-oculto">{etiqueta}</legend>
      <label htmlFor={`${id}-buscar`}>Buscar {etiqueta.toLowerCase()}</label>
      <input id={`${id}-buscar`} type="search" value={buscar} onChange={e => { setBuscar(e.target.value); setPagina(0); }} />
      <label className="ct-seleccion-fila"><input type="radio" name={id} checked={!valor} onChange={() => cambiar('')} />Sin selección</label>
      {visibles.slice(paginaActual * 8, paginaActual * 8 + 8).map(o => <label className="ct-seleccion-fila" key={o.id}>
        <input type="radio" name={id} value={o.id} checked={valor === o.id} onChange={e => { cambiar(o.id); const d = e.currentTarget.closest('details'); if (d) { d.open = false; d.querySelector('summary')?.focus(); } }} />
        <span>{o.nombre}{o.detalle && <small>{o.detalle}</small>}</span>
      </label>)}
      <div className="ct-paginacion"><button type="button" disabled={!paginaActual} onClick={() => setPagina(paginaActual - 1)}>Anterior</button>
        <span role="status">{visibles.length} opciones · página {paginaActual + 1}</span>
        <button type="button" disabled={(paginaActual + 1) * 8 >= visibles.length} onClick={() => setPagina(paginaActual + 1)}>Siguiente</button></div>
    </fieldset>
  </details>;
}
