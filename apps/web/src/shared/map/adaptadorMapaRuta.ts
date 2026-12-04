import type { GeoJSONSource } from 'maplibre-gl';
import { TerraDraw, TerraDrawLineStringMode, TerraDrawSelectMode } from 'terra-draw';
import { TerraDrawMapLibreGLAdapter } from 'terra-draw-maplibre-gl-adapter';
import { crearMapaBase } from './mapaBase';
import type { LineString, Feature, FeatureCollection } from 'geojson';

// Map infrastructure works with GeoJSON only, independent of routes API/domain rules.
export interface AdaptadorMapaRuta {
  dibujarLinea(): void;
  editarLinea(geometry?: LineString): void;
  limpiarBorrador(): void;
  mostrarPersistida(geometry: LineString | null): void;
  /** Otras rutas vigentes como contexto (gris), sin edición. */
  mostrarContexto(rutas: FeatureCollection<LineString>): void;
  encuadrar(): void;
  /** Trazado por calles: cada clic agrega un punto de paso; el proveedor de enrutamiento configurado calcula la geometría. */
  trazarPorCalles(activo: boolean): void;
  deshacerPunto(): void;
  limpiarPuntos(): void;
  usarTrazado(): void;
  destruir(): void;
}
export const URL_ENRUTAMIENTO = (import.meta.env.VITE_ROUTING_URL ?? '').trim().replace(/\/$/, '');
export interface EstadoTrazado { puntos: number; longitudMetros: number | null; geometria: LineString | null; error: string; calculando: boolean }

export function crearMapaRuta(container: HTMLElement, callbacks: {
  ready(): void; changed(geometry: unknown): void; failed(message: string): void; aviso?(message: string): void; trazado?(estado: EstadoTrazado): void;
}): AdaptadorMapaRuta {
  const base = crearMapaBase(container, mensaje => (callbacks.aviso ?? callbacks.failed)(mensaje), callbacks.failed);
  const map = base.mapa;
  let draw: TerraDraw | null = null;
  let persistida: LineString | null = null;
  const empty = { type: 'FeatureCollection' as const, features: [] };
  const currentLine = () => draw?.getSnapshot().find(feature => feature.geometry.type === 'LineString' && feature.properties.mode === 'linestring');
  const publish = () => callbacks.changed(currentLine()?.geometry ?? null);
  let destroyed = false;
  let porCalles = false, puntos: number[][] = [], trazado: LineString | null = null, consulta = 0;
  const informar = (extra: Partial<EstadoTrazado> = {}) => callbacks.trazado?.({ puntos: puntos.length, longitudMetros: null, geometria: trazado, error: '', calculando: false, ...extra });
  const pintarTrazado = () => {
    map.getSource<GeoJSONSource>('puntos-paso')?.setData({ type: 'FeatureCollection', features: puntos.map((c, i) => ({ type: 'Feature', properties: { orden: i + 1 }, geometry: { type: 'Point', coordinates: c } })) });
    map.getSource<GeoJSONSource>('trazado-calles')?.setData(trazado ? { type: 'Feature', properties: {}, geometry: trazado } : empty);
  };
  const recalcular = async () => {
    const id = ++consulta; trazado = null; pintarTrazado();
    if (puntos.length < 2) { informar(); return; }
    informar({ calculando: true });
    try {
      const r = await fetch(`${URL_ENRUTAMIENTO}/route/v1/driving/${puntos.map(c => `${c[0].toFixed(6)},${c[1].toFixed(6)}`).join(';')}?overview=full&geometries=geojson&continue_straight=true`);
      const j = await r.json() as { code: string; routes?: { distance: number; geometry: LineString }[] };
      if (id !== consulta) return;
      // Si el enrutamiento falla no se sustituye por rectas: el usuario decide dibujar manualmente.
      if (j.code !== 'Ok' || !j.routes?.length) { informar({ error: 'El proveedor de enrutamiento no encontró un camino por calles entre los puntos.' }); return; }
      trazado = { type: 'LineString', coordinates: j.routes[0].geometry.coordinates.map(c => [+c[0].toFixed(7), +c[1].toFixed(7)]) };
      pintarTrazado(); informar({ longitudMetros: Math.round(j.routes[0].distance) });
    } catch { if (id === consulta) informar({ error: 'No se pudo consultar el proveedor de enrutamiento. Puede dibujar la línea manualmente.' }); }
  };
  map.on('click', e => { if (!porCalles || destroyed) return; puntos.push([e.lngLat.lng, e.lngLat.lat]); void recalcular(); });
  map.on('style.load', () => {
    if (destroyed) return;
    map.addSource('trazado-calles', { type: 'geojson', data: empty });
    map.addLayer({ id: 'trazado-calles-linea', type: 'line', source: 'trazado-calles', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#b45309', 'line-width': 5, 'line-opacity': 0.9 } });
    map.addSource('puntos-paso', { type: 'geojson', data: empty });
    map.addLayer({ id: 'puntos-paso', type: 'circle', source: 'puntos-paso', paint: { 'circle-radius': 7, 'circle-color': '#fff', 'circle-stroke-color': '#b45309', 'circle-stroke-width': 3 } });
    map.addSource('rutas-contexto', { type: 'geojson', data: empty });
    map.addLayer({ id: 'rutas-contexto-linea', type: 'line', source: 'rutas-contexto', layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: { 'line-color': '#64748b', 'line-width': 3, 'line-opacity': 0.55 } });
    map.addSource('ruta-persistida', { type: 'geojson', data: empty });
    map.addLayer({ id: 'ruta-persistida-borde', type: 'line', source: 'ruta-persistida', layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: { 'line-color': '#ffffff', 'line-width': 9, 'line-opacity': 0.85 } });
    map.addLayer({ id: 'ruta-persistida-linea', type: 'line', source: 'ruta-persistida', layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: { 'line-color': '#1565c0', 'line-width': 5 } });
    map.addLayer({ id: 'ruta-persistida-vertices', type: 'circle', source: 'ruta-persistida', filter: ['==', ['geometry-type'], 'Point'],
      paint: { 'circle-radius': 4, 'circle-color': '#1565c0', 'circle-stroke-color': '#fff', 'circle-stroke-width': 1.5 } });
    draw = new TerraDraw({
      adapter: new TerraDrawMapLibreGLAdapter({ map, coordinatePrecision: 9 }),
      modes: [
        new TerraDrawLineStringMode({ keyEvents: { finish: 'Enter', cancel: 'Escape' }, styles: { lineStringColor: '#b45309', lineStringWidth: 4, closingPointColor: '#b45309' } }),
        new TerraDrawSelectMode({ flags: { linestring: { feature: { draggable: true,
          coordinates: { draggable: true, deletable: true, midpoints: true } } } } }),
      ],
    });
    draw.on('finish', () => { draw?.setMode('select'); publish(); });
    draw.on('change', () => { if (draw?.getMode() === 'select') publish(); });
    draw.start();
    draw.setMode('select');
    callbacks.ready();
  });
  return {
    dibujarLinea() { draw?.clear(); callbacks.changed(null); draw?.setMode('linestring'); },
    limpiarBorrador() { if (draw) { draw.setMode('select'); draw.clear(); } callbacks.changed(null); },
    editarLinea(geometry) {
      if (!draw) return;
      draw.setMode('select');
      if (geometry) {
        draw.clear();
        const feature: Feature<LineString, { mode: string }> = { id: draw.getFeatureId(), type: 'Feature', properties: { mode: 'linestring' }, geometry };
        const results = draw.addFeatures([feature]);
        if (results.some(result => !result.valid)) { callbacks.failed('No se pudo preparar la línea para edición.'); return; }
      }
      const feature = currentLine();
      if (feature?.id !== undefined) draw.selectFeature(feature.id);
      publish();
    },
    mostrarPersistida(geometry) {
      persistida = geometry;
      const source = map.getSource<GeoJSONSource>('ruta-persistida');
      if (!source) return;
      source.setData(geometry ? { type: 'FeatureCollection', features: [{ type: 'Feature', properties: {}, geometry },
        ...geometry.coordinates.map(c => ({ type: 'Feature' as const, properties: {}, geometry: { type: 'Point' as const, coordinates: c } }))] } : empty);
      if (geometry) base.encuadrar(geometry.coordinates);
    },
    mostrarContexto(rutas) { map.getSource<GeoJSONSource>('rutas-contexto')?.setData(rutas); },
    encuadrar() { if (persistida) base.encuadrar(persistida.coordinates); },
    trazarPorCalles(activo) { porCalles = activo; draw?.setMode('select'); map.getCanvas().style.cursor = activo ? 'crosshair' : ''; informar(); },
    deshacerPunto() { puntos.pop(); void recalcular(); },
    limpiarPuntos() { puntos = []; void recalcular(); },
    usarTrazado() {
      if (!trazado) return;
      const geometria = trazado; porCalles = false; map.getCanvas().style.cursor = '';
      puntos = []; trazado = null; pintarTrazado(); informar();
      this.editarLinea(geometria);
    },
    destruir() { destroyed = true; draw?.stop(); base.destruir(); },
  };
}
