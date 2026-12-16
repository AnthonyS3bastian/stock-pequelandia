import { HttpErrorResponse } from '@angular/common/http';
import { describe, expect, it } from 'vitest';

import {
  detalleErrorHttp,
  obtenerErroresValidacion,
  obtenerMensajeErrorComun
} from './errores';

describe('Manejo seguro de errores HTTP', () => {

  it('extrae errores de validacion 422', () => {
    const error = new HttpErrorResponse({
      status: 422,
      error: {
        errors: {
          nombre: [
            'El nombre es obligatorio.'
          ]
        }
      }
    });

    expect(
      obtenerErroresValidacion(error)
    ).toEqual({
      nombre: [
        'El nombre es obligatorio.'
      ]
    });
  });

  it('filtra mensajes tecnicos SQLSTATE', () => {
    const error = new HttpErrorResponse({
      status: 422,
      error: {
        errors: {
          nombre: [
            'SQLSTATE[23000] error interno'
          ]
        }
      }
    });

    expect(
      obtenerErroresValidacion(error)
    ).toEqual({});
  });

  it('informa cuando no existe conexion con servidor', () => {
    const error = new HttpErrorResponse({
      status: 0
    });

    expect(
      detalleErrorHttp(error)
    ).toContain(
      'No se pudo conectar con el servidor'
    );
  });

  it('distingue credenciales incorrectas de sesion vencida', () => {
    const error = new HttpErrorResponse({
      status: 401
    });

    expect(
      detalleErrorHttp(error, true)
    ).toBe(
      'Usuario o contraseña incorrectos.'
    );

    expect(
      detalleErrorHttp(error, false)
    ).toBe(
      'Tu sesión ha vencido. Vuelve a iniciar sesión.'
    );
  });

  it('informa correctamente una restriccion de permisos', () => {
    const error = new HttpErrorResponse({
      status: 403
    });

    expect(
      detalleErrorHttp(error)
    ).toBe(
      'No tienes permiso para realizar esta operación.'
    );
  });

  it('no expone detalle interno en errores del servidor', () => {
    const error = new HttpErrorResponse({
      status: 500,
      error: {
        message:
          'SQLSTATE[HY000] detalle interno'
      }
    });

    const mensaje =
      detalleErrorHttp(error);

    expect(mensaje).toContain(
      'El servidor no pudo completar la operación'
    );

    expect(mensaje).not.toContain(
      'SQLSTATE'
    );
  });

  it('maneja timeout con un mensaje comprensible', () => {
    const error = new Error(
      'Tiempo agotado'
    );

    error.name = 'TimeoutError';

    expect(
      obtenerMensajeErrorComun(
        error,
        'No se pudo cargar.'
      )
    ).toContain(
      'El servidor está tardando demasiado en responder.'
    );
  });

});
