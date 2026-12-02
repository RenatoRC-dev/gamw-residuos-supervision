import { useState, type ReactNode } from 'react';
import { Icono } from './Icono';

/**
 * Sección plegable accesible: encabezado con botón (aria-expanded/aria-controls). El contenido
 * plegado permanece en el DOM con `hidden`, de modo que el estado de sus formularios se conserva.
 */
export function Plegable({ id, titulo, resumen, abierta: inicial = true, nivel = 3, children }:
  { id: string; titulo: string; resumen?: ReactNode; abierta?: boolean; nivel?: 2 | 3 | 4; children: ReactNode }) {
  const [abierta, setAbierta] = useState(inicial);
  const Encabezado = `h${nivel}` as 'h2' | 'h3' | 'h4';
  return <section className="plegable" aria-labelledby={`${id}-titulo`}>
    <Encabezado className="plegable-cabecera" id={`${id}-titulo`}>
      <button type="button" aria-expanded={abierta} aria-controls={`${id}-contenido`} onClick={() => setAbierta(!abierta)}>
        <Icono nombre="abajo" tamano={16} className="plegable-flecha" />
        <span className="plegable-titulo">{titulo}</span>
        {resumen !== undefined && <span className="chip chip-neutro">{resumen}</span>}
      </button>
    </Encabezado>
    <div id={`${id}-contenido`} className="plegable-contenido" hidden={!abierta}>{children}</div>
  </section>;
}
