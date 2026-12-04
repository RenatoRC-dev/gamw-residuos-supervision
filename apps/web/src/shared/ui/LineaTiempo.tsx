import { fechaHoraBolivia } from './fecha';

export interface EventoLinea { instante: string; titulo: string; detalle?: string; tipo?: 'plan' | 'ejecucion' | 'evidencia' | 'municipal' | 'empresa' | 'incidencia' }

/** Línea de tiempo de eventos REGISTRADOS (orden cronológico). No agrega plazos ni estados que no existan en los datos. */
export function LineaTiempo({ eventos, vacio = 'Sin eventos registrados.' }: { eventos: EventoLinea[]; vacio?: string }) {
  const orden = [...eventos].filter(e => e.instante).sort((a, b) => a.instante.localeCompare(b.instante));
  if (!orden.length) return <p className="ct-suave">{vacio}</p>;
  return <ol className="ct-linea-tiempo">{orden.map((e, i) => <li key={i} className={e.tipo ?? ''}>
    <time dateTime={e.instante}>{fechaHoraBolivia(e.instante)}</time><strong>{e.titulo}</strong>{e.detalle && <span>{e.detalle}</span>}
  </li>)}</ol>;
}
