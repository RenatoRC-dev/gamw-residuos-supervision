import { useEffect, useRef, useState } from 'react';
import { crearMapaTrayectoria } from '../../../../shared/map/adaptadorMapaTrayectoria';
import type { DetalleTrayectoria } from '../api/trayectorias';
import 'maplibre-gl/dist/maplibre-gl.css';

export function MapaTrayectoria({ datos, unir, aviso }: { datos: DetalleTrayectoria; unir: boolean; aviso: (texto: string) => void }) {
  const contenedor = useRef<HTMLDivElement>(null);
  const mapa = useRef<ReturnType<typeof crearMapaTrayectoria> | null>(null);
  const [referencia, setReferencia] = useState(true), [muestras, setMuestras] = useState(true);
  useEffect(() => {
    if (!contenedor.current) return;
    try { mapa.current = crearMapaTrayectoria(contenedor.current, aviso); }
    catch { aviso('No se pudo iniciar el mapa. Consulte los datos conservados en la tabla.'); }
    const observador = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(() => mapa.current?.redimensionar());
    observador?.observe(contenedor.current);
    return () => { observador?.disconnect(); mapa.current?.destruir(); mapa.current = null; };
  }, [aviso]);
  useEffect(() => { mapa.current?.mostrar(datos.seguimiento.trayectoria, datos.rutaReferencia, unir); }, [datos, unir]);
  useEffect(() => { mapa.current?.capas(referencia, muestras); }, [referencia, muestras]);
  return <div>
    <div className="ct-herramientas-mapa" aria-label="Capas del mapa">
      <label><input type="checkbox" checked={referencia} onChange={e => setReferencia(e.target.checked)} />Ruta planificada</label>
      <label><input type="checkbox" checked={muestras} onChange={e => setMuestras(e.target.checked)} />Muestras GPS</label>
      <button type="button" onClick={() => mapa.current?.ajustar()}>Ajustar a los datos</button>
    </div>
    <div ref={contenedor} role="region" aria-label="Mapa de trayectoria GPS y ruta histórica" className="ct-mapa" />
    <div className="ct-leyenda-mapa" aria-label="Leyenda"><span className="plan">Ruta planificada</span><span>Muestras recibidas</span>{unir && <span className="inferencia">Conexión inferida; no observada</span>}</div>
  </div>;
}
