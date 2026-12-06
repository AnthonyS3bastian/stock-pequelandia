import { describe, expect, it } from 'vitest';

import {
  sumarDiasISO,
  sumarMesesISO,
  lunesISO,
  ultimoDiaMesISO
} from './periodo-fechas';

describe('Selector de periodos de reportes', () => {

  it('avanza de diciembre a enero', () => {
    expect(sumarDiasISO('2026-12-31', 1))
      .toBe('2027-01-01');
  });

  it('retrocede un dia entre meses', () => {
    expect(sumarDiasISO('2026-12-01', -1))
      .toBe('2026-11-30');
  });

  it('cambia correctamente de mes y de anio', () => {
    expect(sumarMesesISO('2026-12', 1))
      .toBe('2027-01');

    expect(sumarMesesISO('2027-01', -1))
      .toBe('2026-12');
  });

  it('reconoce una semana que cruza meses', () => {
    expect(lunesISO('2026-12-04'))
      .toBe('2026-11-30');
  });

  it('maneja febrero de anio bisiesto', () => {
    expect(ultimoDiaMesISO('2028-02'))
      .toBe('2028-02-29');
  });

});
