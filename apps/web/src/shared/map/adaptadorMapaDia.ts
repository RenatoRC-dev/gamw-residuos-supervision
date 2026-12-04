import { Marker, Popup, type GeoJSONSource } from 'maplibre-gl';
import type { FeatureCollection, Geometry } from 'geojson';
import { crearMapaBase, elementoVehiculo, ocultarRotulosBajoZoom, posiciones } from './mapaBase';

export interface VehiculoMapa { id: string; placa: string; color: string; lon: number; lat: number; antigua: boolean; titulo: string }

export type CapaDia = 'referencias' | 'planificadas' | 'trayectorias' | 'muestras' | 'ultimas';
const CAPAS: Record<CapaDia, string[]> = {
  referencias: ['ref-areas', 'ref-bordes', 'ref-puntos'], planificadas: ['plan-borde', 'plan'], trayectorias: ['obs'], muestras: ['muestras'], ultimas: ['ultimas'],
};
export interface DatosDia { planificadas: FeatureCollection; trayectorias: FeatureCollection; muestras: FeatureCollection; ultimas: FeatureCollection; referencias: FeatureCollection }

/**
 * Mapa multijornada: rutas planificadas (versión histórica, discontinuas), trayectorias observadas (tramos continuos entre
 * muestras; los intervalos sin muestras quedan como interrupción), muestras, última posición por jornada y referencias.
 * Cada capa es independiente; el color identifica el vehículo; la selección resalta la jornada.
 */
export function crearMapaDia(nodo: HTMLElement, aviso: (s: string) => void, seleccionar: (id: string) => void) {
  const base = crearMapaBase(nodo, aviso); const mapa = base.mapa;
  ocultarRotulosBajoZoom(mapa, nodo, 14);
  let marcadores: Marker[] = [], vehiculos: VehiculoMapa[] = [];
  const pintarVehiculos = () => {
    marcadores.forEach(m => m.remove());
    marcadores = visibles.ultimas ? vehiculos.map(v => new Marker({ element: elementoVehiculo({ ...v, activo: v.id === seleccion, alElegir: () => seleccionar(v.id) }), anchor: 'bottom' }).setLngLat([v.lon, v.lat]).addTo(mapa)) : [];
  };
  const vacio: FeatureCollection = { type: 'FeatureCollection', features: [] };
  let listo = false, datos: DatosDia | null = null, encuadrar = false, seleccion = '';
  const visibles: Record<CapaDia, boolean> = { referencias: true, planificadas: true, trayectorias: true, muestras: false, ultimas: true };
  const pintar = () => {
    if (!listo || !datos) return;
    for (const [id, fc] of Object.entries({ planificadas: datos.planificadas, trayectorias: datos.trayectorias, muestras: datos.muestras, ultimas: datos.ultimas, referencias: datos.referencias }))
      mapa.getSource<GeoJSONSource>(id)?.setData(fc);
    for (const [capa, ids] of Object.entries(CAPAS)) for (const id of ids) mapa.setLayoutProperty(id, 'visibility', visibles[capa as CapaDia] ? 'visible' : 'none');
    mapa.setLayoutProperty('ultimas', 'visibility', 'none'); // sustituida por marcadores de camión
    resaltar(); pintarVehiculos();
    if (encuadrar) { encuadrar = false; encuadrarVisibles(); }
  };
  const resaltar = () => {
    if (!listo) return;
    const sel = ['==', ['get', 'id'], seleccion] as unknown as boolean;
    mapa.setPaintProperty('plan', 'line-width', ['case', sel, 6, 3]);
    mapa.setPaintProperty('obs', 'line-width', ['case', sel, 6, 3.5]);
    mapa.setPaintProperty('ultimas', 'circle-radius', ['case', sel, 11, 7]);
  };
  const encuadrarVisibles = () => {
    if (!datos) return;
    const c: number[][] = [];
    const agregar = (fc: FeatureCollection) => fc.features.forEach(f => posiciones((f.geometry as Exclude<Geometry, { type: 'GeometryCollection' }>).coordinates, c));
    if (visibles.planificadas) agregar(datos.planificadas);
    if (visibles.trayectorias) agregar(datos.trayectorias);
    if (visibles.ultimas) agregar(datos.ultimas);
    if (!c.length) agregar(datos.planificadas);
    base.encuadrar(c, 17);
  };
  // Las capas propias no deben esperar la descarga de teselas externas.
  mapa.on('style.load', () => {
    for (const id of ['referencias', 'planificadas', 'trayectorias', 'muestras', 'ultimas']) mapa.addSource(id, { type: 'geojson', data: vacio });
    mapa.addLayer({ id: 'ref-areas', type: 'fill', source: 'referencias', filter: ['==', ['geometry-type'], 'Polygon'], paint: { 'fill-color': '#7c3aed', 'fill-opacity': 0.12 } });
    mapa.addLayer({ id: 'ref-bordes', type: 'line', source: 'referencias', filter: ['==', ['geometry-type'], 'Polygon'], paint: { 'line-color': '#7c3aed', 'line-width': 1.5 } });
    mapa.addLayer({ id: 'plan-borde', type: 'line', source: 'planificadas', layout: { 'line-join': 'round' }, paint: { 'line-color': '#ffffff', 'line-width': 7, 'line-opacity': 0.7 } });
    mapa.addLayer({ id: 'plan', type: 'line', source: 'planificadas', layout: { 'line-join': 'round' }, paint: { 'line-color': ['get', 'color'], 'line-width': 3, 'line-dasharray': [2, 1.5], 'line-opacity': 0.9 } });
    mapa.addLayer({ id: 'obs', type: 'line', source: 'trayectorias', layout: { 'line-join': 'round', 'line-cap': 'round' }, paint: { 'line-color': ['get', 'color'], 'line-width': 3.5, 'line-opacity': 0.85 } });
    mapa.addLayer({ id: 'muestras', type: 'circle', source: 'muestras', paint: { 'circle-radius': 2.5, 'circle-color': ['get', 'color'], 'circle-stroke-color': '#fff', 'circle-stroke-width': 0.5 } });
    mapa.addLayer({ id: 'ref-puntos', type: 'circle', source: 'referencias', filter: ['==', ['geometry-type'], 'Point'], paint: { 'circle-radius': 6, 'circle-color': '#7c3aed', 'circle-stroke-color': '#fff', 'circle-stroke-width': 1.5 } });
    mapa.addLayer({ id: 'ultimas', type: 'circle', source: 'ultimas', paint: { 'circle-radius': 7, 'circle-color': ['get', 'color'], 'circle-stroke-color': '#fff', 'circle-stroke-width': 2.5 } });
    for (const capa of ['plan', 'obs', 'ultimas']) {
      mapa.on('click', capa, e => { const p = e.features?.[0]?.properties; if (p?.id) { seleccionar(String(p.id)); new Popup({ closeButton: true }).setLngLat(e.lngLat).setText(String(p.etiqueta ?? '')).addTo(mapa); } });
      mapa.on('mouseenter', capa, () => { mapa.getCanvas().style.cursor = 'pointer'; });
      mapa.on('mouseleave', capa, () => { mapa.getCanvas().style.cursor = ''; });
    }
    listo = true; pintar();
  });
  return {
    mostrar(d: DatosDia, ajustar: boolean, v: VehiculoMapa[] = []) { datos = d; vehiculos = v; encuadrar = encuadrar || ajustar; pintar(); },
    capas(v: Record<CapaDia, boolean>) { Object.assign(visibles, v); pintar(); },
    opacidadPlan(valor: number) { if (listo) mapa.setPaintProperty('plan', 'line-opacity', valor); },
    seleccionar(id: string) { seleccion = id; resaltar(); pintarVehiculos(); },
    /** Centra en una jornada concreta (ruta planificada + muestras). */
    centrarEn(coordenadas: number[][]) { base.encuadrar(coordenadas, 17); },
    encuadrar: encuadrarVisibles,
    destruir() { marcadores.forEach(m => m.remove()); base.destruir(); },
  };
}
