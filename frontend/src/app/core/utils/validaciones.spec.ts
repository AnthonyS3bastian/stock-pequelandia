import { FormControl } from '@angular/forms';
import { describe, it, expect } from 'vitest';

import {
  textoObligatorio,
  mensajeImporte,
  fechaValida
} from './validaciones';

describe('Validaciones de Stock Pequelandia', () => {

  it('rechaza campos vacios o con espacios', () => {
    expect(textoObligatorio(
      new FormControl('   ')
    )).toEqual({ required: true });
  });

  it('acepta un texto valido', () => {
    expect(textoObligatorio(
      new FormControl('Producto de prueba')
    )).toBeNull();
  });

  it('acepta un importe monetario valido', () => {
    expect(mensajeImporte(25.50)).toBe('');
  });

  it('rechaza importes negativos', () => {
    expect(mensajeImporte(-10)).not.toBe('');
  });

  it('rechaza importes con mas de dos decimales', () => {
    expect(mensajeImporte(15.123)).not.toBe('');
  });

  it('rechaza fechas inexistentes', () => {
    expect(fechaValida(
      new FormControl('2026-02-30')
    )).toEqual({ fechaInvalida: true });
  });

});
