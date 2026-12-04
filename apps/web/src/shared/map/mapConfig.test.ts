import { expect, it } from 'vitest';
import { ESTILO_SIN_MAPA_BASE, FUENTE_MAPA_BASE, estiloSinFuentes, resolverEstiloMapa } from './mapConfig';

const vacioData = 'data:application/json,' + encodeURIComponent(JSON.stringify(ESTILO_SIN_MAPA_BASE));

// H-06: nunca se depende en silencio de un servicio de terceros.
it('sin configuración usa un estilo local sin fuentes externas y lo declara', () => {
  const r = resolverEstiloMapa({});
  expect(r).toEqual({ style: ESTILO_SIN_MAPA_BASE, sinMapaBase: true, proveedor: 'ninguno' });
  expect(JSON.stringify(r.style)).not.toMatch(/https?:/);
  expect(resolverEstiloMapa({ estilo: '   ' }).sinMapaBase).toBe(true);
});

it('un estilo data: sin fuentes no se presenta como mapa base', () => {
  expect(estiloSinFuentes(vacioData)).toBe(true);
  expect(resolverEstiloMapa({ estilo: vacioData }).sinMapaBase).toBe(true);
  expect(estiloSinFuentes('https://mapas.ejemplo.invalid/estilo.json')).toBe(false);
});

it('un estilo con fuentes se usa tal cual; si no, las teselas configuradas con atribución', () => {
  expect(resolverEstiloMapa({ estilo: 'https://mapas.ejemplo.invalid/estilo.json' })).toEqual({ style: 'https://mapas.ejemplo.invalid/estilo.json', sinMapaBase: false, proveedor: 'estilo' });
  const r = resolverEstiloMapa({ estilo: vacioData, teselas: 'https://tile.example.invalid/{z}/{x}/{y}.png' });
  expect(r.sinMapaBase).toBe(false);
  expect(r.proveedor).toBe('teselas');
  const fuente = (r.style as { sources: Record<string, { tiles: string[]; attribution: string; maxzoom: number }> }).sources[FUENTE_MAPA_BASE];
  expect(fuente.tiles).toEqual(['https://tile.example.invalid/{z}/{x}/{y}.png']);
  expect(fuente.attribution).toMatch(/OpenStreetMap/);
  expect(fuente.maxzoom).toBe(19);
});
