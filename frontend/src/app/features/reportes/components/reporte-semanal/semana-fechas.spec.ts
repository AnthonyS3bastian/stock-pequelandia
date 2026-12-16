import { describe, expect, it } from 'vitest';

import {
    inicioSemanaISO,
    finSemanaISO,
    sumarDiasISO
} from './semana-fechas';

describe('Reporte semanal - fechas', () => {

    it('seleccionar viernes 4 diciembre devuelve lunes a domingo', () => {
        expect(inicioSemanaISO('2026-12-04'))
            .toBe('2026-11-30');

        expect(finSemanaISO('2026-12-04'))
            .toBe('2026-12-06');
    });

    it('domingo pertenece a la misma semana', () => {
        expect(inicioSemanaISO('2026-12-06'))
            .toBe('2026-11-30');
    });

    it('lunes inicia una semana nueva', () => {
        expect(inicioSemanaISO('2026-12-07'))
            .toBe('2026-12-07');
    });

    it('maneja correctamente el cambio de año', () => {
        expect(inicioSemanaISO('2027-01-01'))
            .toBe('2026-12-28');

        expect(finSemanaISO('2027-01-01'))
            .toBe('2027-01-03');
    });

    it('navegar siete dias cruza de mes', () => {
        expect(sumarDiasISO('2026-11-30', 7))
            .toBe('2026-12-07');
    });

});
