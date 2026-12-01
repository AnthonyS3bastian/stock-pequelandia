import {
  Injectable,
  inject
} from '@angular/core';

import {
  MatSnackBar,
  MatSnackBarConfig
} from '@angular/material/snack-bar';

import {
  NotificacionComponent,
  TipoNotificacion
} from '../../shared/components/notificacion/notificacion';

@Injectable({
  providedIn: 'root'
})
export class NotificacionService {

  private readonly snackBar =
    inject(MatSnackBar);

  mostrar(
    mensaje: string,
    tipo: TipoNotificacion = 'informacion'
  ) {

    return this.snackBar.openFromComponent(
      NotificacionComponent,
      {
        data: {
          mensaje,
          tipo
        },

        horizontalPosition: 'right',
        verticalPosition: 'bottom',

        duration:
          tipo === 'error'
            ? 0
            : tipo === 'advertencia'
              ? 8000
              : 4500,

        announcementMessage: mensaje,

        politeness:
          tipo === 'error'
            ? 'assertive'
            : 'polite',

        panelClass: [
          'notificacion-pequelandia'
        ]
      }
    );
  }

  exito(mensaje: string): void {
    this.mostrar(mensaje, 'exito');
  }

  error(mensaje: string): void {
    this.mostrar(mensaje, 'error');
  }

  advertencia(mensaje: string): void {
    this.mostrar(mensaje, 'advertencia');
  }

  informacion(mensaje: string): void {
    this.mostrar(mensaje, 'informacion');
  }

  /*
   * Compatibilidad con los modulos existentes.
   * Permite migrar las notificaciones sin alterar
   * las operaciones de negocio.
   */
  open(
    mensaje: string,
    _accion = 'Cerrar',
    configuracion?: MatSnackBarConfig
  ) {

    const clases = Array.isArray(
      configuracion?.panelClass
    )
      ? configuracion.panelClass.join(' ')
      : configuracion?.panelClass ?? '';

    let tipo: TipoNotificacion = 'informacion';

    if (/error|danger/.test(clases)) {
      tipo = 'error';
    } else if (/advertencia|warning/.test(clases)) {
      tipo = 'advertencia';
    } else if (/exito|success/.test(clases)) {
      tipo = 'exito';
    }

    return this.mostrar(mensaje, tipo);
  }
}