import { useEffect, useId, useRef, type ReactNode } from 'react';
import { Icono } from './Icono';

/** El diálogo nativo contiene el foco y devuelve el foco al control que lo abrió. */
export function DialogoConfirmacion({ titulo, children, alCancelar, ocupado = false }:
  { titulo: string; children: ReactNode; alCancelar: () => void; ocupado?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null), id = useId();
  useEffect(() => {
    const dialogo = ref.current;
    const anterior = document.activeElement;
    if (dialogo && !dialogo.open) dialogo.showModal();
    return () => { dialogo?.close(); if (anterior instanceof HTMLElement && anterior.isConnected) anterior.focus(); };
  }, []);
  return <dialog ref={ref} className="dialogo-confirmacion" aria-labelledby={id} aria-busy={ocupado}
    onKeyDown={e => {
      if (e.key !== 'Tab' || !ref.current) return;
      const controles = [...ref.current.querySelectorAll<HTMLElement>('button:not(:disabled), input:not(:disabled), textarea:not(:disabled), select:not(:disabled), [href], [tabindex="0"]')].filter(el => el.getClientRects().length > 0);
      if (!controles.length) { e.preventDefault(); return; }
      const primero = controles[0], ultimo = controles[controles.length - 1];
      if (e.shiftKey && document.activeElement === primero) { e.preventDefault(); ultimo.focus(); }
      else if (!e.shiftKey && document.activeElement === ultimo) { e.preventDefault(); primero.focus(); }
    }}
    onCancel={e => { e.preventDefault(); if (!ocupado) alCancelar(); }}>
    <div className="dialogo-cabecera"><h4 id={id}><Icono nombre="alerta" tamano={20} />{titulo}</h4>
      <button type="button" className="boton-icono" aria-label="Cerrar confirmación" disabled={ocupado} onClick={alCancelar}><Icono nombre="cerrar" /></button></div>
    {ocupado && <p role="status" className="estado-carga">Procesando solicitud…</p>}
    {children}
  </dialog>;
}
