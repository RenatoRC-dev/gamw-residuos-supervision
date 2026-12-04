import { AttributionControl, FullscreenControl, Map as LibreMap, NavigationControl, ScaleControl, LngLatBounds, setWorkerUrl } from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url';
import { AVISO_MAPA_BASE_NO_DISPONIBLE, AVISO_SIN_MAPA_BASE, FUENTE_MAPA_BASE, mapConfig } from './mapConfig';

// MapLibre 6 requires the bundler-emitted worker URL (also in production builds).
setWorkerUrl(workerUrl);

/**
 * Crea el mapa con la cartografía configurada, controles comunes (zoom, escala, atribución) y redimensionado
 * automático: un contenedor oculto (pestaña, sección plegada) o que cambia de ancho se recalcula al hacerse visible.
 */
export function crearMapaBase(contenedor: HTMLElement, aviso: (texto: string) => void, errorCapa?: (mensaje: string) => void) {
  const mapa = new LibreMap({ container: contenedor, style: mapConfig.style, center: mapConfig.center, zoom: mapConfig.zoom, attributionControl: false });
  mapa.addControl(new NavigationControl(), 'top-right');
  mapa.addControl(new FullscreenControl(), 'top-right');
  mapa.addControl(new ScaleControl({ unit: 'metric' }), 'bottom-left');
  mapa.addControl(new AttributionControl({ compact: true }), 'bottom-right');
  const estado=document.createElement('span');estado.className='ct-aviso-base';estado.setAttribute('role','status');estado.setAttribute('aria-live','polite');contenedor.appendChild(estado);
  const mostrarEstado=(texto:string)=>{estado.textContent=texto;estado.hidden=!texto;};
  mostrarEstado(mapConfig.sinMapaBase?'Vista sin cartografía base':'Cargando cartografía base…');
  if (mapConfig.sinMapaBase) aviso(AVISO_SIN_MAPA_BASE);
  else aviso('Cargando cartografía base… Las capas operativas se mantienen disponibles.');
  let avisado = false, destruido = false;
  mapa.on('load',()=>{if(!destruido&&!avisado&&!mapConfig.sinMapaBase){mostrarEstado('');aviso('');}});
  mapa.on('style.load',()=>{contenedor.dataset.estiloListo='true';});
  mapa.on('error', evento => {
    if (destruido) return;
    const fuente = (evento as { sourceId?: string }).sourceId;
    if (fuente === FUENTE_MAPA_BASE) { if (!avisado) { avisado = true; mostrarEstado('Cartografía no disponible · capas operativas conservadas'); aviso(AVISO_MAPA_BASE_NO_DISPONIBLE); } return; }
    errorCapa?.(evento.error?.message ?? 'Error del mapa');
  });
  let pendiente: LngLatBounds | null = null;
  const observador = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(() => {
    if (destruido || contenedor.clientWidth === 0 || contenedor.clientHeight === 0) return;
    mapa.resize();
    if (pendiente) { const b = pendiente; pendiente = null; mapa.fitBounds(b, { padding: 40, maxZoom: 16, duration: 0 }); }
  });
  observador?.observe(contenedor);
  return {
    mapa,
    /** Encuadra coordenadas [lon, lat]; si el contenedor aún no tiene tamaño, se aplica cuando lo tenga. */
    encuadrar(coordenadas: number[][], maxZoom = 16) {
      const limites = new LngLatBounds();
      coordenadas.forEach(c => { if (Number.isFinite(c[0]) && Number.isFinite(c[1])) limites.extend([c[0], c[1]]); });
      if (limites.isEmpty()) return false;
      if (contenedor.clientWidth === 0 || contenedor.clientHeight === 0) { pendiente = limites; return true; }
      mapa.resize();
      mapa.fitBounds(limites, { padding: 40, maxZoom, duration: 0 });
      return true;
    },
    destruir() { destruido = true; observador?.disconnect(); mapa.remove(); },
  };
}

const CAMION = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h11v9H3z"/><path d="M14 9h4l3 3v3h-7z"/><circle cx="7" cy="17" r="2"/><circle cx="17" cy="17" r="2"/></svg>';
/**
 * Marcador de vehículo (camión) con placa, color del vehículo, selección y lectura reciente/antigua.
 * Sin rotación: el GPS no informa rumbo confiable. Los rótulos se ocultan a bajo zoom (ver ocultarRotulosBajoZoom).
 */
export function elementoVehiculo(o: { placa: string; color: string; antigua: boolean; activo: boolean; titulo: string; alElegir: () => void }) {
  const el = document.createElement('button'); el.type = 'button';
  el.className = `ct-marcador-camion${o.antigua ? ' antigua' : ''}${o.activo ? ' activo' : ''}`;
  el.style.setProperty('--color-vehiculo', o.color);
  el.setAttribute('aria-label', o.titulo); el.title = o.titulo;
  el.innerHTML = `<span class="icono">${CAMION}</span><span class="rotulo"></span>`;
  (el.querySelector('.rotulo') as HTMLElement).textContent = o.placa;
  el.addEventListener('click', ev => { ev.stopPropagation(); o.alElegir(); });
  return el;
}
export function ocultarRotulosBajoZoom(mapa: LibreMap, contenedor: HTMLElement, zoomMinimo = 14) {
  const aplicar = () => contenedor.classList.toggle('ct-rotulos-ocultos', mapa.getZoom() < zoomMinimo);
  mapa.on('zoomend', aplicar); mapa.on('style.load', aplicar); aplicar();
}

/** Recorre cualquier geometría GeoJSON y devuelve sus posiciones. */
export function posiciones(valor: unknown, salida: number[][] = []): number[][] {
  if (!Array.isArray(valor)) return salida;
  if (valor.length >= 2 && typeof valor[0] === 'number' && typeof valor[1] === 'number') salida.push([valor[0], valor[1]]);
  else valor.forEach(v => posiciones(v, salida));
  return salida;
}
