import {
  describe,
  expect,
  it
} from 'vitest';

import {
  NumeroALetrasService
} from './numero-a-letras.service';

describe('Ventas - numero a letras', () => {

  const servicio =
    new NumeroALetrasService();

  it('convierte cero soles', () => {
    expect(
      servicio.convertirMonto(0)
    ).toBe(
      'CERO CON 00/100 SOLES'
    );
  });

  it('convierte monto con centimos', () => {
    expect(
      servicio.convertirMonto(25.50)
    ).toBe(
      'VEINTICINCO CON 50/100 SOLES'
    );
  });

  it('convierte centenas correctamente', () => {
    expect(
      servicio.convertirMonto(100)
    ).toBe(
      'CIEN CON 00/100 SOLES'
    );
  });

  it('convierte miles correctamente', () => {
    expect(
      servicio.convertirMonto(1250.75)
    ).toBe(
      'MIL DOSCIENTOS CINCUENTA CON 75/100 SOLES'
    );
  });

  it('convierte un millon correctamente', () => {
    expect(
      servicio.convertirMonto(1000000)
    ).toBe(
      'UN MILLON CON 00/100 SOLES'
    );
  });

  it('maneja correctamente el redondeo que genera 100 centimos', () => {
    expect(
      servicio.convertirMonto(1.999)
    ).toBe(
      'DOS CON 00/100 SOLES'
    );
  });

});
