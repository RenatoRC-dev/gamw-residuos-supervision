import { useRef, type KeyboardEvent, type ReactNode } from 'react';

export interface Pestana { id: string; titulo: string; resumen?: ReactNode; contenido: ReactNode }

/**
 * Pestañas WAI-ARIA (activación manual por clic/Enter; flechas, Inicio y Fin mueven y activan).
 * Los paneles inactivos permanecen en el DOM con `hidden` para conservar el estado de sus formularios.
 */
export function Pestanas({ id, etiqueta, pestanas, activa, alCambiar }:
  { id: string; etiqueta: string; pestanas: Pestana[]; activa: string; alCambiar: (id: string) => void }) {
  const lista = useRef<HTMLDivElement>(null);
  const mover = (e: KeyboardEvent) => {
    const i = pestanas.findIndex(p => p.id === activa);
    const destino = e.key === 'ArrowRight' ? (i + 1) % pestanas.length : e.key === 'ArrowLeft' ? (i - 1 + pestanas.length) % pestanas.length
      : e.key === 'Home' ? 0 : e.key === 'End' ? pestanas.length - 1 : -1;
    if (destino < 0) return;
    e.preventDefault();
    alCambiar(pestanas[destino].id);
    lista.current?.querySelectorAll<HTMLButtonElement>('[role="tab"]')[destino]?.focus();
  };
  return <div className="pestanas">
    <div className="pestanas-lista" role="tablist" aria-label={etiqueta} ref={lista} onKeyDown={mover}>
      {pestanas.map(p => <button key={p.id} type="button" role="tab" id={`${id}-pestana-${p.id}`} aria-controls={`${id}-panel-${p.id}`}
        aria-selected={p.id === activa} tabIndex={p.id === activa ? 0 : -1} onClick={() => alCambiar(p.id)}>
        {p.titulo}{p.resumen !== undefined && <span className="pestana-resumen">{p.resumen}</span>}
      </button>)}
    </div>
    {pestanas.map(p => <div key={p.id} role="tabpanel" id={`${id}-panel-${p.id}`} aria-labelledby={`${id}-pestana-${p.id}`}
      hidden={p.id !== activa} tabIndex={0} className="pestanas-panel">{p.contenido}</div>)}
  </div>;
}
