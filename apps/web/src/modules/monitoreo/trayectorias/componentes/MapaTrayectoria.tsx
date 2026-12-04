import { useEffect, useRef, useState } from 'react';
import type { FeatureCollection, Point } from 'geojson';
import { crearMapaTrayectoria } from '../../../../shared/map/adaptadorMapaTrayectoria';
import { fechaHoraBolivia } from '../../../../shared/ui/fecha';
import type { DetalleTrayectoria } from '../api/trayectorias';

export function MapaTrayectoria({ datos, unir, aviso }: { datos: DetalleTrayectoria; unir: boolean; aviso: (texto: string) => void }) {
  const contenedor = useRef<HTMLDivElement>(null);
  const mapa = useRef<ReturnType<typeof crearMapaTrayectoria> | null>(null);
  const [referencia, setReferencia] = useState(true), [muestras, setMuestras] = useState(true);
  useEffect(() => {
    if (!contenedor.current) return;
    try { mapa.current = crearMapaTrayectoria(contenedor.current, aviso); }
    catch { aviso('No se pudo iniciar el mapa. Consulte los datos conservados en la tabla.'); }
    return () => { mapa.current?.destruir(); mapa.current = null; };
  }, [aviso]);
  useEffect(() => {
    const puntos: FeatureCollection<Point> = { ...datos.seguimiento.trayectoria, features: datos.seguimiento.trayectoria.features.map((p, i) => ({
      ...p, properties: { ...p.properties, etiqueta: `Muestra ${datos.seguimiento.desplazamiento + i + 1}`,
        capturaTexto: fechaHoraBolivia(p.properties.capturadoEn), recepcionTexto: fechaHoraBolivia(p.properties.recibidoEn) } })) };
    mapa.current?.mostrar(puntos, datos.rutaReferencia, unir);
  }, [datos, unir]);
  useEffect(() => { mapa.current?.capas(referencia, muestras); }, [referencia, muestras]);
  return <div>
    <div ref={contenedor} role="region" aria-label="Mapa de trayectoria GPS y ruta histórica" className="ct-mapa" />
    <div className="ct-herramientas-mapa" aria-label="Capas del mapa">
      <label className="ct-casilla"><input type="checkbox" checked={referencia} onChange={e => setReferencia(e.target.checked)} />Ruta planificada</label>
      <label className="ct-casilla"><input type="checkbox" checked={muestras} onChange={e => setMuestras(e.target.checked)} />Muestras GPS</label>
      <button type="button" onClick={() => mapa.current?.ajustar()}>Ajustar a los datos</button>
    </div>
    <div className="ct-leyenda-mapa" aria-label="Leyenda"><span className="plan">Ruta planificada (versión de la jornada)</span><span className="punto">Muestra GPS observada</span>{unir && <span className="inferencia">Conexión inferida; no observada</span>}</div>
  </div>;
}
