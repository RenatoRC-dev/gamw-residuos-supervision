import { expect, it } from 'vitest';
import { coordenadaLegible, duracionLegible, fechaBolivia, metrosLegible, periodoBolivia } from './fecha';

it('un límite 04:00Z se presenta como el día local de Bolivia, no como ISO UTC', () => {
  expect(fechaBolivia('2026-01-01T04:00:00.000Z')).toBe('01/01/2026');
  expect(fechaBolivia('2026-01-01T03:59:00Z')).toBe('31/12/2025');
  expect(periodoBolivia('2026-01-01T04:00:00.000Z', null)).toBe('01/01/2026 – sin cierre');
  expect(fechaBolivia('2026-12-31')).toBe('31/12/2026');
});

it('duraciones y distancias legibles sin alterar el dato', () => {
  expect(duracionLegible(105879)).toBe('1 d 5 h');
  expect(duracionLegible(840)).toBe('14 min');
  expect(duracionLegible(45)).toBe('45 s');
  expect(duracionLegible(3720)).toBe('1 h 2 min');
  expect(metrosLegible(1534)).toBe('1.53 km');
  expect(metrosLegible(60)).toBe('60 m');
});

it('coordenadas con 6 decimales en orden latitud, longitud', () => {
  expect(coordenadaLegible(-63.169000000000004, -17.5145)).toBe('-17.514500, -63.169000');
  expect(coordenadaLegible(null, null)).toBe('—');
});
