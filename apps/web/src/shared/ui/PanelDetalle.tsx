import { useEffect, useRef, type ReactNode } from 'react';
import { Icono } from './Icono';

/**
 * Detalle contextual de un registro seleccionado: columna adyacente a la lista en escritorio y cajón lateral en
 * pantallas estrechas (civitraza.css · .ct-maestro). Al cambiar de registro recibe el foco sin desplazar la página,
 * de modo que la selección es visible de inmediato y nunca queda al final de una tabla larga.
 */
export function PanelDetalle({ etiqueta, titulo, subtitulo, antetitulo, clave, alCerrar, children, atributos }:
  { etiqueta: string; titulo: ReactNode; subtitulo?: ReactNode; antetitulo?: string; clave: string; alCerrar?: () => void; children: ReactNode;
    atributos?: Record<string, string | undefined> }) {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = ref.current; if (!el) return;
    el.scrollTop = 0;
    try { el.focus({ preventScroll: true }); } catch { el.focus(); }
    // En pantallas estrechas el cajón es fijo; en escritorio se asegura que la columna sea visible.
    if (typeof el.scrollIntoView === 'function' && el.getBoundingClientRect().top < 0) el.scrollIntoView({ block: 'start' });
  }, [clave]);
  useEffect(() => {
    if (!alCerrar) return;
    const tecla = (e: KeyboardEvent) => { if (e.key === 'Escape' && ref.current?.contains(document.activeElement)) alCerrar(); };
    document.addEventListener('keydown', tecla);
    return () => document.removeEventListener('keydown', tecla);
  }, [alCerrar]);
  return <section ref={ref} tabIndex={-1} className="ct-detalle-panel" aria-label={etiqueta} {...atributos}>
    <header className="ct-detalle-cabecera">
      <div>{antetitulo && <p className="antetitulo">{antetitulo}</p>}<h2>{titulo}</h2>{subtitulo && <p className="ct-suave">{subtitulo}</p>}</div>
      {alCerrar && <button type="button" className="boton-icono" aria-label="Cerrar detalle" onClick={alCerrar}><Icono nombre="cerrar" /></button>}
    </header>
    <div className="ct-detalle-cuerpo">{children}</div>
  </section>;
}
