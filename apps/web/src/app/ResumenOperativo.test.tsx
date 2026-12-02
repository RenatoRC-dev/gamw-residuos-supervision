import { describe, expect, it } from 'vitest';
import { rangoMesBolivia } from './ResumenOperativo';
describe('corte del resumen operativo', () => {
  it('interpreta el cambio de mes en Bolivia y no con el reloj del servidor', () => {
    expect(rangoMesBolivia(new Date('2026-12-01T02:00:00Z'))).toEqual({desde:'2026-11-01',hasta:'2026-11-30',periodoId:'',empresaId:''});
    expect(rangoMesBolivia(new Date('2026-12-01T04:01:00Z')).desde).toBe('2026-12-01');
  });
});
