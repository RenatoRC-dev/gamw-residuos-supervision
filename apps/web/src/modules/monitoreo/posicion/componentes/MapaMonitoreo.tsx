import { useEffect, useRef } from 'react';
import type { FeatureCollection, Point } from 'geojson';
import { crearMapaTrayectoria } from '../../../../shared/map/adaptadorMapaTrayectoria';
import { fechaHoraBolivia } from '../../../../shared/ui/fecha';
import type { JornadaMonitoreada } from '../api/monitoreo';

/** Últimas posiciones de todas las jornadas autorizadas; la seleccionada se destaca y muestra su ruta histórica. */
export function MapaMonitoreo({ jornadas, seleccion, ahora, umbral, aviso, seleccionar }: {
  jornadas: JornadaMonitoreada[]; seleccion: string; ahora: number; umbral: number; aviso: (s: string) => void; seleccionar?: (id: string) => void;
}) {
  const nodo = useRef<HTMLDivElement>(null);
  const mapa = useRef<ReturnType<typeof crearMapaTrayectoria> | null>(null);
  const previa = useRef<string | null>(null);
  useEffect(() => {
    if (!nodo.current) return;
    try { mapa.current = crearMapaTrayectoria(nodo.current, aviso); }
    catch { aviso('Mapa no disponible; consulte las posiciones conservadas en la tabla.'); }
    return () => { mapa.current?.destruir(); mapa.current = null; previa.current = null; };
  }, [aviso]);
  useEffect(() => {
    const puntos: FeatureCollection<Point> = { type: 'FeatureCollection', features: jornadas.flatMap(j => {
      const p = j.ultimaPosicion;
      return p ? [{ type: 'Feature' as const, id: p.capturaId, geometry: { type: 'Point' as const, coordinates: [p.longitud, p.latitud] },
        properties: { etiqueta: `${j.placa} · ${j.contexto.nombreRuta}`, placa: j.placa, precisionMetros: p.precisionMetros,
          capturaTexto: fechaHoraBolivia(p.capturadoEn), recepcionTexto: fechaHoraBolivia(p.recibidoEn),
          destacada: j.contexto.jornadaId === seleccion, sinActualizacionReciente: ahora - Date.parse(p.capturadoEn) > umbral * 1000 } }] : [];
    }) };
    // Encuadre solo al cambiar la selección: el refresco periódico no mueve la vista del usuario.
    mapa.current?.mostrar(puntos, jornadas.find(j => j.contexto.jornadaId === seleccion)?.rutaReferencia ?? null, false, previa.current !== seleccion);
    mapa.current?.mostrarVehiculos(jornadas.flatMap(j => j.ultimaPosicion ? [{ id: j.contexto.jornadaId, placa: j.placa, lon: j.ultimaPosicion.longitud, lat: j.ultimaPosicion.latitud,
      antigua: ahora - Date.parse(j.ultimaPosicion.capturadoEn) > umbral * 1000, activo: j.contexto.jornadaId === seleccion,
      titulo: `${j.placa} · ${j.contexto.nombreRuta} · última captura ${fechaHoraBolivia(j.ultimaPosicion.capturadoEn)}` }] : []), id => seleccionarRef.current?.(id));
    previa.current = seleccion;
  }, [jornadas, seleccion, ahora, umbral]);
  const seleccionarRef = useRef(seleccionar); seleccionarRef.current = seleccionar;
  return <div ref={nodo} role="region" aria-label="Mapa municipal de últimas posiciones" className="ct-mapa" />;
}
