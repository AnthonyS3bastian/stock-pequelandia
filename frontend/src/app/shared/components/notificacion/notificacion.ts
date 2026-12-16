import {
  Component,
  inject
} from '@angular/core';

import {
  MAT_SNACK_BAR_DATA,
  MatSnackBarRef
} from '@angular/material/snack-bar';

import {
  MatIconModule
} from '@angular/material/icon';

export type TipoNotificacion =
  | 'exito'
  | 'error'
  | 'advertencia'
  | 'informacion';

export interface DatosNotificacion {
  mensaje: string;
  tipo: TipoNotificacion;
}

@Component({
  selector: 'app-notificacion',
  standalone: true,

  imports: [
    MatIconModule
  ],

  template: `
    <div
      class="notificacion"
      [class]="datos.tipo">

      <mat-icon class="icono-notificacion">
        {{ icono }}
      </mat-icon>

      <div class="contenido-notificacion">

        <strong>
          {{ titulo }}
        </strong>

        <span>
          {{ datos.mensaje }}
        </span>

      </div>

      <button
        type="button"
        class="cerrar-notificacion"
        aria-label="Cerrar notificación"
        (click)="cerrar()">

        <mat-icon>close</mat-icon>

      </button>

    </div>
  `,

  styles: [`
    :host {
      display: block;
    }

    .notificacion {
      display: flex;
      align-items: flex-start;
      gap: 12px;

      padding: 16px;

      border: 1px solid #dbe2ea;
      border-left: 5px solid var(--tono);

      border-radius: 12px;

      color: var(--tono);
      background: var(--fondo);

      --tono: #0369a1;
      --fondo: #eff6ff;
    }

    .notificacion.exito {
      --tono: #047857;
      --fondo: #ecfdf5;
    }

    .notificacion.error {
      --tono: #b91c1c;
      --fondo: #fef2f2;
    }

    .notificacion.advertencia {
      --tono: #92400e;
      --fondo: #fffbeb;
    }

    .notificacion.informacion {
      --tono: #0369a1;
      --fondo: #eff6ff;
    }

    .icono-notificacion {
      flex-shrink: 0;
      margin-top: 2px;
    }

    .contenido-notificacion {
      flex: 1;
      min-width: 0;

      display: flex;
      flex-direction: column;

      gap: 6px;
    }

    .contenido-notificacion strong {
      font-size: 14px;
      font-weight: 750;
    }

    .contenido-notificacion span {
      font-size: 13px;
      font-weight: 500;
      line-height: 1.55;

      white-space: pre-line;
      overflow-wrap: anywhere;

      max-height: 45vh;
      overflow-y: auto;
    }

    .cerrar-notificacion {
      flex-shrink: 0;

      display: grid;
      place-items: center;

      width: 30px;
      height: 30px;

      padding: 0;

      border: 0;
      border-radius: 8px;

      background: transparent;
      color: inherit;
    }

    .cerrar-notificacion:hover {
      background: rgba(100, 116, 139, .12);
    }

    .cerrar-notificacion mat-icon {
      width: 18px;
      height: 18px;
      font-size: 18px;
    }
  `]
})
export class NotificacionComponent {

  readonly datos =
    inject<DatosNotificacion>(
      MAT_SNACK_BAR_DATA
    );

  private readonly referencia =
    inject(MatSnackBarRef<NotificacionComponent>);

  get titulo(): string {

    switch (this.datos.tipo) {

      case 'exito':
        return 'Operación exitosa';

      case 'error':
        return 'No se pudo completar';

      case 'advertencia':
        return 'Atención';

      default:
        return 'Información';
    }
  }

  get icono(): string {

    switch (this.datos.tipo) {

      case 'exito':
        return 'check_circle';

      case 'error':
        return 'error_outline';

      case 'advertencia':
        return 'warning_amber';

      default:
        return 'info';
    }
  }

  cerrar(): void {
    this.referencia.dismiss();
  }
}