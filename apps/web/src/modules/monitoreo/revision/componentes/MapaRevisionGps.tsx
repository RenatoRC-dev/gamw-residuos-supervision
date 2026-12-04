import { useEffect, useRef } from 'react';
import type { Feature, FeatureCollection, LineString, Point } from 'geojson';
import { crearMapaTrayectoria } from '../../../../shared/map/adaptadorMapaTrayectoria';
import { fechaHoraBolivia } from '../../../../shared/ui/fecha';
import type { RevisionGps } from '../api/revisionGps';

/** Tipos de señal que delimitan un intervalo temporal sin muestras entre dos capturas vinculadas. */
const INTERVALOS = new Set(['INTERVALO_SIN_MUESTRAS']);

export function MapaRevisionGps({ datos, aviso }: { datos: RevisionGps; aviso: (s: string) => void }) {
  const nodo = useRef<HTMLDivElement>(null), mapa = useRef<ReturnType<typeof crearMapaTrayectoria> | null>(null);
  useEffect(() => {
    if (!nodo.current) return;
    try { mapa.current = crearMapaTrayectoria(nodo.current, aviso); }
    catch { aviso('Mapa no disponible; los hallazgos y datos siguen consultables.'); }
    return () => { mapa.current?.destruir(); mapa.current = null; };
  }, [aviso]);
  useEffect(() => {
    const puntos: FeatureCollection<Point> = { type: 'FeatureCollection', features: datos.muestras.map((p, i) => ({
      type: 'Feature', id: p.capturaId, geometry: { type: 'Point', coordinates: [p.longitud, p.latitud] },
      properties: { etiqueta: `Muestra ${i + 1}`, precisionMetros: p.precisionMetros, capturaTexto: fechaHoraBolivia(p.capturadoEn), recepcionTexto: fechaHoraBolivia(p.recibidoEn) },
    })) };
    const referencias: FeatureCollection = { type: 'FeatureCollection', features: datos.referencias.map(r => ({
      type: 'Feature', id: r.versionId, geometry: r.geometria, properties: { nombre: r.nombre, estado: r.estado },
    })) };
    // Segmento visual entre las dos capturas que delimitan cada intervalo sin muestras señalado por el servidor (no es recorrido).
    const porCaptura = new Map(datos.muestras.map(m => [m.capturaId, [m.longitud, m.latitud]]));
    const huecos: FeatureCollection<LineString> = { type: 'FeatureCollection', features: datos.hallazgos.flatMap(h => {
      if (!INTERVALOS.has(h.tipo) || h.capturas.length < 2) return [];
      const extremos = [porCaptura.get(h.capturas[0]), porCaptura.get(h.capturas[h.capturas.length - 1])];
      return extremos[0] && extremos[1] ? [{ type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: extremos as number[][] } } as Feature<LineString>] : [];
    }) };
    mapa.current?.mostrarReferencias(referencias);
    mapa.current?.mostrarHuecos(huecos);
    mapa.current?.mostrar(puntos, datos.rutaReferencia, false);
  }, [datos]);
  return <div ref={nodo} role="region" aria-label="Muestras originales, ruta histórica y referencias de revisión" className="ct-mapa" />;
}
