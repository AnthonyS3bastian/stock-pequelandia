import {
  describe,
  expect,
  it
} from 'vitest';

import {
  clasificarCaducidad,
  diasHastaCaducidad,
  textoCaducidad
} from './caducidad';

describe('Inventario - caducidad de lotes', () => {

  it('calcula dias restantes entre dos fechas', () => {
    expect(
      diasHastaCaducidad(
        '2026-12-20',
        '2026-12-14'
      )
    ).toBe(6);
  });

  it('detecta un lote vencido', () => {
    expect(
      diasHastaCaducidad(
        '2026-12-13',
        '2026-12-14'
      )
    ).toBe(-1);

    expect(
      clasificarCaducidad(-1)
    ).toBe('vencido');
  });

  it('considera el dia de vencimiento como urgente', () => {
    expect(
      clasificarCaducidad(0)
    ).toBe('urgente');

    expect(
      textoCaducidad(0)
    ).toBe('Vence hoy');
  });

  it('clasifica correctamente los limites 7 y 8 dias', () => {
    expect(
      clasificarCaducidad(7)
    ).toBe('urgente');

    expect(
      clasificarCaducidad(8)
    ).toBe('por-vencer');
  });

  it('clasifica correctamente los limites 30 y 31 dias', () => {
    expect(
      clasificarCaducidad(30)
    ).toBe('por-vencer');

    expect(
      clasificarCaducidad(31)
    ).toBe('vigente');
  });

  it('maneja productos sin fecha de caducidad', () => {
    expect(
      diasHastaCaducidad(
        null,
        '2026-12-14'
      )
    ).toBeNull();

    expect(
      clasificarCaducidad(null)
    ).toBe('sin-caducidad');

    expect(
      textoCaducidad(null)
    ).toBe('Sin caducidad');
  });

});
