import { Popup, type GeoJSONSource } from 'maplibre-gl';
import { TerraDraw, TerraDrawPointMode, TerraDrawPolygonMode, TerraDrawSelectMode } from 'terra-draw';
import { TerraDrawMapLibreGLAdapter } from 'terra-draw-maplibre-gl-adapter';
import type { FeatureCollection, Geometry, LineString } from 'geojson';
import { crearMapaBase, posiciones } from './mapaBase';

/**
 * Referencias espaciales (puntos de control y geocercas) sobre la cartografía configurada. El estilo de MapLibre viaja con
 * `mapaBase` para que el lienzo quede contenido y no intercepte formularios posteriores (p. ej. reclamos).
 */
export function crearMapaReferencias(nodo: HTMLElement, cambio: (g: Geometry | null) => void, error: (s: string) => void) {
  const base = crearMapaBase(nodo, error, () => error('No se pudo cargar parte del mapa. La información institucional se conserva.'));
  const mapa = base.mapa;
  let dibujo: TerraDraw | null = null, destruido = false;
  let referencias: FeatureCollection = { type: 'FeatureCollection', features: [] };
  let rutas: FeatureCollection<LineString> = { type: 'FeatureCollection', features: [] };
  const publicar = () => cambio(dibujo?.getSnapshot().find(f => ['point', 'polygon'].includes(String(f.properties.mode)))?.geometry ?? null);
  const encuadrar = () => {
    const todo = posiciones(referencias.features.map(f => 'coordinates' in f.geometry ? f.geometry.coordinates : []));
    if (!todo.length) posiciones(rutas.features.map(f => f.geometry.coordinates), todo);
    base.encuadrar(todo, 17);
  };
  mapa.on('style.load', () => {
    if (destruido) return;
    mapa.addSource('rutas-contexto', { type: 'geojson', data: rutas });
    mapa.addLayer({ id: 'rutas-contexto', type: 'line', source: 'rutas-contexto', paint: { 'line-color': '#1565c0', 'line-width': 3, 'line-opacity': 0.55, 'line-dasharray': [3, 2] } });
    mapa.addSource('controles', { type: 'geojson', data: referencias });
    mapa.addLayer({ id: 'areas', type: 'fill', source: 'controles', filter: ['==', ['geometry-type'], 'Polygon'], paint: { 'fill-color': '#7c3aed', 'fill-opacity': ['case', ['boolean', ['get', 'destacada'], false], 0.3, 0.15] } });
    mapa.addLayer({ id: 'bordes', type: 'line', source: 'controles', filter: ['==', ['geometry-type'], 'Polygon'], paint: { 'line-color': '#7c3aed', 'line-width': ['case', ['boolean', ['get', 'destacada'], false], 3, 1.5] } });
    mapa.addLayer({ id: 'puntos', type: 'circle', source: 'controles', filter: ['==', ['geometry-type'], 'Point'], paint: {
      'circle-color': ['case', ['has', 'validado'], ['case', ['boolean', ['get', 'validado'], false], '#047857', '#b45309'], '#7c3aed'],
      'circle-radius': ['case', ['boolean', ['get', 'destacada'], false], 10, 7], 'circle-stroke-color': '#fff', 'circle-stroke-width': 2 } });
    mapa.addLayer({ id: 'etiquetas-cerradas', type: 'circle', source: 'controles', filter: ['==', ['get', 'cerrada'], true], paint: { 'circle-radius': 3, 'circle-color': '#6b7280' } });
    for (const capa of ['puntos', 'areas']) {
      mapa.on('click', capa, e => {
        const f = e.features?.[0]; const nombre = f?.properties?.nombre;
        if (nombre) new Popup().setLngLat(e.lngLat).setText(String(f?.properties?.detalle ? `${nombre} · ${f.properties.detalle}` : nombre)).addTo(mapa);
      });
    }
    dibujo = new TerraDraw({ adapter: new TerraDrawMapLibreGLAdapter({ map: mapa, coordinatePrecision: 12 }), modes: [
      new TerraDrawPointMode(), new TerraDrawPolygonMode(), new TerraDrawSelectMode({ flags: {
        point: { feature: { draggable: true } }, polygon: { feature: { draggable: true, coordinates: { draggable: true, deletable: true, midpoints: true } } },
      } }),
    ] });
    dibujo.on('finish', () => { dibujo?.setMode('select'); publicar(); });
    dibujo.on('change', () => { if (dibujo?.getMode() === 'select') publicar(); });
    dibujo.start(); dibujo.setMode('select');
    encuadrar();
  });
  return {
    dibujar(tipo: 'point' | 'polygon') { if (!dibujo) { error('Espere a que el mapa esté listo.'); return; } dibujo.clear(); cambio(null); dibujo.setMode(tipo); },
    /** Quita el borrador: tras guardar (o al iniciar otro registro) no debe tapar la referencia persistida ni confundirse con ella. */
    limpiar() { if (!dibujo) return; dibujo.clear(); dibujo.setMode('select'); },
    mostrar(datos: FeatureCollection, ajustar = true) {
      referencias = datos; mapa.getSource<GeoJSONSource>('controles')?.setData(datos);
      if (ajustar) encuadrar();
    },
    mostrarRutas(coleccion: FeatureCollection<LineString>) { rutas = coleccion; mapa.getSource<GeoJSONSource>('rutas-contexto')?.setData(coleccion); },
    enfocar(geometria: Geometry) { base.encuadrar(posiciones('coordinates' in geometria ? geometria.coordinates : []), 17); },
    destruir() { destruido = true; dibujo?.stop(); base.destruir(); },
  };
}
