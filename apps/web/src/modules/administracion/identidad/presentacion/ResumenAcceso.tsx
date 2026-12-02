import { useState } from 'react';
import type { Clave } from '../api/rbacQa';
import { describirPermiso } from './permisos';
import { areaPermiso } from './modeloAcceso';
import { PanelLateral } from '../../../../shared/ui/PanelLateral';
import { Busqueda } from '../../../../shared/ui/Institucional';

const normal = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const porArea = (ps: Clave[]) => {
  const m = new Map<string, Clave[]>();
  for (const p of ps) { const a = areaPermiso(p.permiso); m.set(a, [...(m.get(a) ?? []), p]); }
  return [...m.entries()].sort(([a], [b]) => a.localeCompare(b, 'es'));
};
const ambitosDe = (ps: Clave[]) => [...new Set(ps.map(p => p.periodoServicioId))];

/** Resumen compacto por módulo funcional: nombre de capacidades, sin descripciones ni códigos. */
export function ResumenAcceso({ permisos, etiquetaAmbito }: { permisos: Clave[]; etiquetaAmbito: (p: string | null) => string }) {
  const ambitos = ambitosDe(permisos);
  return <div className="ct-modulos-acceso">{ambitos.map(ambito => {
    const ps = permisos.filter(p => p.periodoServicioId === ambito);
    return <div key={ambito ?? 'municipal'}>
      {(ambito || ambitos.length > 1) && <p className="ct-ambito-acceso">{etiquetaAmbito(ambito)}</p>}
      <ul>{porArea(ps).map(([area, lista]) => <li key={area}>
        <span className="ct-modulo-nombre">{area}</span>
        <span className="ct-modulo-cantidad" aria-label={`${lista.length} permisos`}>{lista.length}</span>
        <span className="ct-modulo-detalle">{lista.slice(0, 3).map(p => describirPermiso(p.permiso).nombre).join(' · ')}{lista.length > 3 && ` · y ${lista.length - 3} más`}</span>
        {lista.some(p => p.incluyeHistorico) && <span className="ct-modulo-marca">Con antecedentes</span>}
      </li>)}</ul>
    </div>;
  })}</div>;
}

/** Catálogo completo de un conjunto de permisos, con búsqueda, en un panel lateral. */
export function PanelPermisos({ titulo, subtitulo, permisos, etiquetaAmbito, alCerrar }: { titulo: string; subtitulo?: string; permisos: Clave[]; etiquetaAmbito: (p: string | null) => string; alCerrar: () => void }) {
  const [buscar, setBuscar] = useState('');
  const visibles = permisos.filter(p => { const d = describirPermiso(p.permiso); return normal(`${d.nombre} ${d.descripcion} ${areaPermiso(p.permiso)} ${etiquetaAmbito(p.periodoServicioId)}`).includes(normal(buscar)); });
  const ambitos = ambitosDe(visibles);
  return <PanelLateral titulo={titulo} subtitulo={subtitulo ?? `${permisos.length} permisos`} alCerrar={alCerrar}>
    <Busqueda etiqueta="Buscar en estos permisos" valor={buscar} cambiar={setBuscar} placeholder="Nombre, módulo o empresa" />
    {!visibles.length && <p className="texto-secundario">Ningún permiso coincide con la búsqueda.</p>}
    {ambitos.map(ambito => <section key={ambito ?? 'municipal'} className="ct-panel-permisos-ambito">
      {(ambito || ambitos.length > 1) && <h3>{etiquetaAmbito(ambito)}</h3>}
      {porArea(visibles.filter(p => p.periodoServicioId === ambito)).map(([area, lista]) => <div key={area} className="ct-panel-permisos-area">
        <h4>{area} <span>{lista.length}</span></h4>
        <ul>{lista.map((p, i) => <li key={i}><strong>{describirPermiso(p.permiso).nombre}</strong><small>{describirPermiso(p.permiso).descripcion}</small>
          {p.incluyeHistorico && <small className="ct-modulo-marca">Incluye antecedentes anteriores al otorgamiento</small>}</li>)}</ul>
      </div>)}
    </section>)}
  </PanelLateral>;
}
