import {
  Injectable,
  inject
} from '@angular/core';

import {
  MatDialog
} from '@angular/material/dialog';

import {
  firstValueFrom
} from 'rxjs';

import {
  ConfirmacionComponent,
  DatosConfirmacion
} from '../../shared/components/confirmacion/confirmacion';

import {
  NotificacionService
} from './notificacion.service';

@Injectable({
  providedIn: 'root'
})
export class ConfirmacionService {

  private readonly dialog =
    inject(MatDialog);

  private readonly notificacion =
    inject(NotificacionService);

  private confirmacionAbierta = false;

  async confirmar(
    datos: DatosConfirmacion
  ): Promise<boolean> {

    if (this.confirmacionAbierta) {
      return false;
    }

    this.confirmacionAbierta = true;

    try {

      const referencia = this.dialog.open<
        ConfirmacionComponent,
        DatosConfirmacion,
        boolean
      >(
        ConfirmacionComponent,
        {
          data: datos,

          width: '490px',

          maxWidth: 'calc(100vw - 30px)',

          maxHeight: 'calc(100dvh - 30px)',

          autoFocus: '.btn-cancelar',

          restoreFocus: true,

          closeOnNavigation: true,

          disableClose: false,

          ariaLabel: datos.titulo,

          role:
            datos.tipo === 'peligro'
              ? 'alertdialog'
              : 'dialog',

          panelClass:
            'confirmacion-pequelandia',

          backdropClass:
            'fondo-confirmacion-pequelandia'
        }
      );

      const resultado = await firstValueFrom(
        referencia.afterClosed()
      );

      return resultado === true;

    } catch {

      this.notificacion.error(
        'No se pudo abrir la ventana de confirmación. '
        + 'La operación no fue ejecutada.'
      );

      return false;

    } finally {

      this.confirmacionAbierta = false;
    }
  }
}