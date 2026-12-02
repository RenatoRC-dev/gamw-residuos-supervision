import type { ReactNode } from 'react';
import type { Concesion } from '../api/administracion';
import { describirPermiso } from './permisos';

export function GruposConcesiones({ registros, mostrar }: { registros: Concesion[]; mostrar: (c: Concesion) => ReactNode }) {
  const grupos = new Map<string, Concesion[]>();
  for (const c of registros) {
    const area = describirPermiso(c.permiso).area;
    grupos.set(area, [...(grupos.get(area) ?? []), c]);
  }
  // Listas extensas quedan como índice de áreas; al reducir por búsqueda se despliegan los resultados.
  return [...grupos].sort(([a], [b]) => a.localeCompare(b, 'es')).map(([area, concesiones]) => <details key={area} className="grupo-permisos" open={registros.length <= 12}>
    <summary>{area}<span className="chip chip-neutro">{concesiones.length}</span></summary>
    <ul className="lista-concesiones">{concesiones.map(c => <li key={`${c.periodoServicioId ?? 'municipal'}:${c.id}`}>{mostrar(c)}</li>)}</ul>
  </details>);
}
