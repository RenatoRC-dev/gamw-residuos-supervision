import { Marker, Popup, type GeoJSONSource } from 'maplibre-gl';
import type { FeatureCollection, Point, LineString } from 'geojson';
import { crearMapaBase, elementoVehiculo, ocultarRotulosBajoZoom, posiciones } from './mapaBase';

/**
 * Capas: ruta planificada (versión histórica), muestras GPS observadas, conexiones inferidas (opcionales, gris),
 * intervalos sin muestras señalados por la revisión técnica (rojo punteado) y referencias espaciales.
 * Ninguna capa expresa recolección ni cumplimiento.
 */
export function crearMapaTrayectoria(elemento: HTMLElement, aviso: (texto: string) => void) {
  const vacio: FeatureCollection = { type: 'FeatureCollection', features: [] };
  const base = crearMapaBase(elemento, aviso);
  const mapa = base.mapa;
  ocultarRotulosBajoZoom(mapa, elemento, 13);
  let listo = false, destruido = false, ajustado = false;
  let referencias: FeatureCollection = vacio, huecos: FeatureCollection = vacio;
  const capas = { referencia: true, muestras: true, referencias: true };
  let datos: { puntos: FeatureCollection<Point>; ruta: LineString | null; unir: boolean; ajustar: boolean } | null = null;
  const visible = (id: string, si: boolean) => { if (mapa.getLayer(id)) mapa.setLayoutProperty(id, 'visibility', si ? 'visible' : 'none'); };
  const pintar = () => {
    if (!listo || !datos || destruido) return;
    mapa.getSource<GeoJSONSource>('muestras')?.setData(datos.puntos);
    visible('referencia-linea', capas.referencia); visible('referencia-borde', capas.referencia);
    visible('gps-muestras', capas.muestras);
    for (const id of ['geocercas-area', 'geocercas-borde', 'puntos-control']) visible(id, capas.referencias);
    mapa.getSource<GeoJSONSource>('controles')?.setData(referencias);
    mapa.getSource<GeoJSONSource>('huecos')?.setData(huecos);
    mapa.getSource<GeoJSONSource>('referencia')?.setData(datos.ruta ? { type: 'Feature', properties: {}, geometry: datos.ruta } : vacio);
    const coordenadas = datos.puntos.features.map(p => p.geometry.coordinates);
    mapa.getSource<GeoJSONSource>('inferencias')?.setData(datos.unir && coordenadas.length > 1
      ? { type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: coordenadas } } : vacio);
    if (!ajustado || datos.ajustar) {
      const todo = [...(datos.ruta?.coordinates ?? []), ...coordenadas];
      if (todo.length === 0) referencias.features.forEach(f => posiciones('coordinates' in f.geometry ? f.geometry.coordinates : [], todo));
      if (base.encuadrar(todo)) ajustado = true;
    }
  };
  mapa.on('style.load', () => {
    if (destruido) return;
    for (const id of ['referencia', 'inferencias', 'muestras', 'controles', 'huecos']) mapa.addSource(id, { type: 'geojson', data: vacio });
    mapa.addLayer({ id: 'geocercas-area', type: 'fill', source: 'controles', filter: ['==', ['geometry-type'], 'Polygon'], paint: { 'fill-color': '#7c3aed', 'fill-opacity': 0.12 } });
    mapa.addLayer({ id: 'geocercas-borde', type: 'line', source: 'controles', filter: ['==', ['geometry-type'], 'Polygon'], paint: { 'line-color': '#7c3aed', 'line-width': 2 } });
    mapa.addLayer({ id: 'puntos-control', type: 'circle', source: 'controles', filter: ['==', ['geometry-type'], 'Point'], paint: { 'circle-color': '#7c3aed', 'circle-radius': 7, 'circle-opacity': 0.75, 'circle-stroke-color': '#fff', 'circle-stroke-width': 1.5 } });
    mapa.addLayer({ id: 'referencia-borde', type: 'line', source: 'referencia', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#ffffff', 'line-width': 8, 'line-opacity': 0.8 } });
    mapa.addLayer({ id: 'referencia-linea', type: 'line', source: 'referencia', layout: { 'line-join': 'round' }, paint: { 'line-color': '#1565c0', 'line-width': 4, 'line-dasharray': [3, 2] } });
    mapa.addLayer({ id: 'tramos-inferidos', type: 'line', source: 'inferencias', paint: { 'line-color': '#4b5563', 'line-width': 2, 'line-dasharray': [1, 2] } });
    mapa.addLayer({ id: 'intervalos-sin-muestras', type: 'line', source: 'huecos', paint: { 'line-color': '#b91c1c', 'line-width': 3, 'line-dasharray': [0.5, 1.5] } });
    mapa.addLayer({ id: 'gps-muestras', type: 'circle', source: 'muestras',
      paint: { 'circle-radius': ['case', ['boolean', ['get', 'destacada'], false], 9, 5],
        'circle-color': ['case', ['boolean', ['get', 'sinActualizacionReciente'], false], '#6b7280', '#0D7965'],
        'circle-stroke-color': '#fff', 'circle-stroke-width': ['case', ['boolean', ['get', 'destacada'], false], 3, 1] } });
    mapa.on('click', 'gps-muestras', evento => {
      const p = evento.features?.[0];
      if (p?.geometry.type !== 'Point') return;
      const t = p.properties ?? {};
      new Popup().setLngLat([p.geometry.coordinates[0], p.geometry.coordinates[1]])
        .setText([t.etiqueta, t.placa ? `Vehículo: ${t.placa}` : null, t.capturaTexto ? `Captura: ${t.capturaTexto}` : null,
          t.recepcionTexto ? `Recepción: ${t.recepcionTexto}` : null, t.precisionMetros != null ? `Precisión: ${t.precisionMetros} m` : null].filter(Boolean).join(' · '))
        .addTo(mapa);
    });
    for (const capa of ['gps-muestras']) {
      mapa.on('mouseenter', capa, () => { mapa.getCanvas().style.cursor = 'pointer'; });
      mapa.on('mouseleave', capa, () => { mapa.getCanvas().style.cursor = ''; });
    }
    listo = true;
    if (datos) pintar(); else { mapa.getSource<GeoJSONSource>('controles')?.setData(referencias); }
  });
  // Marcadores de vehículo con su placa (HTML: el mapa raster no incluye tipografías para rótulos WebGL).
  let marcadores: Marker[] = [];
  return {
    mostrarVehiculos(lista: { id: string; placa: string; lon: number; lat: number; antigua: boolean; activo: boolean; titulo: string }[], seleccionar: (id: string) => void) {
      marcadores.forEach(m => m.remove());
      marcadores = lista.map(v => new Marker({ element: elementoVehiculo({ placa: v.placa, color: '#0D7965', antigua: v.antigua, activo: v.activo, titulo: v.titulo, alElegir: () => seleccionar(v.id) }), anchor: 'bottom' })
        .setLngLat([v.lon, v.lat]).addTo(mapa));
    },
    mostrar(puntos: FeatureCollection<Point>, ruta: LineString | null, unir: boolean, ajustar = true) { datos = { puntos, ruta, unir, ajustar }; pintar(); },
    mostrarReferencias(coleccion: FeatureCollection) { referencias = coleccion; if (listo) { mapa.getSource<GeoJSONSource>('controles')?.setData(referencias); pintar(); } },
    mostrarHuecos(coleccion: FeatureCollection) { huecos = coleccion; if (listo) mapa.getSource<GeoJSONSource>('huecos')?.setData(huecos); },
    capas(referencia: boolean, muestras: boolean, referenciasEspaciales = true) { capas.referencia = referencia; capas.muestras = muestras; capas.referencias = referenciasEspaciales; pintar(); },
    ajustar() { ajustado = false; pintar(); },
    redimensionar() { if (!destruido) mapa.resize(); },
    destruir() { destruido = true; marcadores.forEach(m => m.remove()); base.destruir(); },
  };
}
