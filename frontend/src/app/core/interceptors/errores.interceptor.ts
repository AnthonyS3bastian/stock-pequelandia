import {
  HttpErrorResponse,
  HttpInterceptorFn
} from '@angular/common/http';

import {
  catchError,
  throwError
} from 'rxjs';

import {
  environment
} from '../../../environments/environment';

import {
  detalleErrorHttp,
  obtenerErroresValidacion
} from '../utils/errores';

export const erroresInterceptor: HttpInterceptorFn = (
  request,
  next
) => {

  const api = environment.apiUrl.replace(/\/$/, '');

  const esApi =
    request.url === api
    || request.url.startsWith(`${api}/`);

  if (!esApi) {
    return next(request);
  }

  const esLogin =
    request.url === `${api}/login`;

  const solicitud = request.clone({
    setHeaders: {
      Accept: 'application/json'
    }
  });

  return next(solicitud).pipe(

    catchError((error: unknown) => {

      if (!(error instanceof HttpErrorResponse)) {
        return throwError(() => error);
      }

      const mensaje = detalleErrorHttp(
        error,
        esLogin
      );

      const datos =
        error.error
        && typeof error.error === 'object'
        && !Array.isArray(error.error)

          ? error.error as Record<string, unknown>

          : {};

      const contenido =
        error.status >= 500
          ? {
              referencia: datos['referencia']
            }
          : datos;

      const normalizado = new HttpErrorResponse({

        error: {
          ...contenido,

          mensaje,
          message: mensaje,

          errors: obtenerErroresValidacion(error)
        },

        headers: error.headers,

        status: error.status,

        statusText: error.statusText,

        url: error.url ?? undefined
      });

      /*
       * No se genera una notificacion aqui.
       * Cada modulo decide como presentar el error.
       */
      return throwError(() => normalizado);
    })
  );
};