// Cartographic provider and viewport are configuration, never institutional route data.
import type { StyleSpecification } from 'maplibre-gl';

/** Estilo local sin fuentes externas: el mapa muestra solo capas institucionales (rutas, GPS, referencias) sin pedir teselas a terceros. */
export const ESTILO_SIN_MAPA_BASE: StyleSpecification = { version: 8, sources: {}, layers: [{ id: 'fondo', type: 'background', paint: { 'background-color': '#f3f4f6' } }] };
export const AVISO_SIN_MAPA_BASE = 'Mapa base no configurado: se muestran solo las capas institucionales sobre fondo neutro, sin calles ni referencias geográficas. La tabla conserva la evidencia.';
export const AVISO_MAPA_BASE_NO_DISPONIBLE = 'El mapa base no responde (sin conexión con el proveedor de teselas). Las capas institucionales y la tabla siguen disponibles.';
export const ATRIBUCION_OSM = '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors';
export const FUENTE_MAPA_BASE = 'mapa-base';

export interface ConfiguracionMapaBase { estilo?: string; teselas?: string; atribucion?: string; zoomMaximo?: number }
export interface EstiloResuelto { style: string | StyleSpecification; sinMapaBase: boolean; proveedor: 'estilo' | 'teselas' | 'ninguno' }

/** Estilo raster mínimo para un proveedor de teselas XYZ (p. ej. OpenStreetMap para QA de bajo volumen). */
export function estiloTeselas(url: string, atribucion: string, zoomMaximo = 19): StyleSpecification {
  return {
    version: 8,
    sources: { [FUENTE_MAPA_BASE]: { type: 'raster', tiles: [url], tileSize: 256, maxzoom: zoomMaximo, attribution: atribucion } },
    layers: [{ id: 'fondo', type: 'background', paint: { 'background-color': '#eef0ee' } }, { id: FUENTE_MAPA_BASE, type: 'raster', source: FUENTE_MAPA_BASE }],
  };
}

/** Un estilo `data:` sin fuentes (solo fondo) no es un mapa base: se trata como ausencia de cartografía. */
export function estiloSinFuentes(estilo: string): boolean {
  if (!estilo.startsWith('data:')) return false;
  try {
    const json = decodeURIComponent(estilo.slice(estilo.indexOf(',') + 1));
    const sources = (JSON.parse(json) as { sources?: Record<string, unknown> }).sources;
    return !sources || Object.keys(sources).length === 0;
  } catch { return true; }
}

/**
 * H-06: nunca se usa en silencio un servicio de terceros. Orden: estilo explícito con fuentes → teselas configuradas →
 * fondo neutro declarado. El proveedor institucional definitivo sigue siendo decisión de despliegue.
 */
export function resolverEstiloMapa(cfg: ConfiguracionMapaBase): EstiloResuelto {
  const estilo = cfg.estilo?.trim(), teselas = cfg.teselas?.trim();
  if (estilo && !estiloSinFuentes(estilo)) return { style: estilo, sinMapaBase: false, proveedor: 'estilo' };
  if (teselas) return { style: estiloTeselas(teselas, cfg.atribucion?.trim() || ATRIBUCION_OSM, cfg.zoomMaximo || 19), sinMapaBase: false, proveedor: 'teselas' };
  return { style: ESTILO_SIN_MAPA_BASE, sinMapaBase: true, proveedor: 'ninguno' };
}

const estilo = resolverEstiloMapa({
  estilo: import.meta.env.VITE_MAP_STYLE_URL, teselas: import.meta.env.VITE_MAP_TILES_URL,
  atribucion: import.meta.env.VITE_MAP_TILES_ATTRIBUTION, zoomMaximo: Number(import.meta.env.VITE_MAP_TILES_MAXZOOM || 19),
});
export const mapConfig = {
  style: estilo.style,
  sinMapaBase: estilo.sinMapaBase,
  proveedor: estilo.proveedor,
  center: [Number(import.meta.env.VITE_MAP_LONGITUDE || -63.166), Number(import.meta.env.VITE_MAP_LATITUDE || -17.51)] as [number, number],
  zoom: Number(import.meta.env.VITE_MAP_ZOOM || 13),
};
