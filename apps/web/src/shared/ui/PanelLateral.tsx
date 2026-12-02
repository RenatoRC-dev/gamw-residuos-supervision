import { useEffect, useId, useRef, type ReactNode } from 'react';
import { Icono } from './Icono';
import './panel-lateral.css';

/**
 * Panel lateral modal (diálogo nativo): contiene el foco, Escape cierra y devuelve el foco al control de origen.
 * Para fichas y asistentes de varios pasos; las confirmaciones breves siguen usando DialogoConfirmacion.
 */
export function PanelLateral({ titulo, subtitulo, children, pie, alCerrar, ocupado = false, ancho = 'normal' }:
  { titulo: string; subtitulo?: ReactNode; children: ReactNode; pie?: ReactNode; alCerrar: () => void; ocupado?: boolean; ancho?: 'normal' | 'amplio' }) {
  const ref = useRef<HTMLDialogElement>(null), id = useId();
  useEffect(() => {
    const d = ref.current, anterior = document.activeElement;
    if (d && !d.open) d.showModal();
    return () => { d?.close(); if (anterior instanceof HTMLElement && anterior.isConnected) anterior.focus(); };
  }, []);
  return <dialog ref={ref} className={`panel-lateral panel-lateral-${ancho}`} aria-labelledby={id} aria-busy={ocupado}
    onCancel={e => { e.preventDefault(); if (!ocupado) alCerrar(); }}
    onClick={e => { if (e.target === ref.current && !ocupado) alCerrar(); }}>
    <div className="panel-lateral-contenedor">
      <header className="panel-lateral-cabecera">
        <div><h2 id={id}>{titulo}</h2>{subtitulo && <div className="panel-lateral-subtitulo">{subtitulo}</div>}</div>
        <button type="button" className="boton-icono" aria-label="Cerrar panel" disabled={ocupado} onClick={alCerrar}><Icono nombre="cerrar" /></button>
      </header>
      <div className="panel-lateral-cuerpo">{children}</div>
      {pie && <footer className="panel-lateral-pie">{pie}</footer>}
    </div>
  </dialog>;
}
