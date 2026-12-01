import {
  Component,
  EventEmitter,
  Input,
  Output
} from '@angular/core';

import {
  MatIconModule
} from '@angular/material/icon';

import {
  MatProgressSpinnerModule
} from '@angular/material/progress-spinner';

export type TipoEstadoVista =
  | 'carga'
  | 'vacio'
  | 'error'
  | 'correcto';

@Component({
  selector: 'app-estado-vista',

  standalone: true,

  imports: [
    MatIconModule,
    MatProgressSpinnerModule
  ],

  template: `
    <section
      class="estado-vista"
      [class]="tipo"
      [class.compacto]="compacto"
      [class.panel]="panel"
      [attr.role]="tipo === 'error' ? 'alert' : 'status'"
      [attr.aria-busy]="tipo === 'carga'">

      @if (tipo === 'carga') {

        <mat-spinner
          class="indicador-carga"
          [diameter]="compacto ? 27 : 40"
          [strokeWidth]="compacto ? 3 : 4"
          aria-label="Cargando información">
        </mat-spinner>

      } @else {

        <span class="contenedor-icono">

          <mat-icon aria-hidden="true">
            {{ iconoVisible }}
          </mat-icon>

        </span>

      }

      <strong class="titulo">
        {{ titulo }}
      </strong>

      @if (descripcion) {

        <p>{{ descripcion }}</p>

      }

      @if (accion && tipo !== 'carga') {

        <button
          type="button"
          class="boton-accion"
          [class.principal]="tipo === 'error'"
          [disabled]="deshabilitado"
          (click)="accionSolicitada.emit()">

          <mat-icon>
            {{ iconoAccion }}
          </mat-icon>

          {{ accion }}

        </button>

      }

    </section>
  `,

  styles: [`
    :host {
      display: block;
      width: 100%;
      min-width: 0;
    }

    .estado-vista {

      box-sizing: border-box;

      min-height: 245px;

      padding: 35px 20px;

      display: flex;

      flex-direction: column;

      align-items: center;

      justify-content: center;

      gap: 12px;

      text-align: center;

      color: var(--color-texto, #172033);

      --tono: #64748b;

      --fondo: #f1f5f9;
    }

    .estado-vista.panel {

      background: var(--superficie, #ffffff);

      border: 1px solid var(--color-borde, #e2e8f0);

      border-radius: var(--radio-panel, 14px);
    }

    .estado-vista.error {

      --tono: #b91c1c;

      --fondo: #fef2f2;
    }

    .estado-vista.correcto {

      --tono: #047857;

      --fondo: #ecfdf5;
    }

    .contenedor-icono {

      display: grid;

      place-items: center;

      width: 58px;

      height: 58px;

      border-radius: 15px;

      color: var(--tono);

      background: var(--fondo);
    }

    .contenedor-icono mat-icon {

      width: 30px;

      height: 30px;

      font-size: 30px;
    }

    .indicador-carga {

      --mdc-circular-progress-active-indicator-color:
        var(--color-primario, #7c3aed);

      --mat-progress-spinner-active-indicator-color:
        var(--color-primario, #7c3aed);
    }

    .titulo {

      font-size: 15px;

      font-weight: 700;

      line-height: 1.5;

      overflow-wrap: anywhere;
    }

    p {

      max-width: 440px;

      margin: 0;

      color: var(--color-texto-secundario, #64748b);

      font-size: 13px;

      line-height: 1.6;

      white-space: pre-line;

      overflow-wrap: anywhere;
    }

    .boton-accion {

      display: inline-flex;

      align-items: center;

      justify-content: center;

      gap: 8px;

      min-height: 40px;

      margin-top: 4px;

      padding: 9px 15px;

      border: 1px solid #ddd6fe;

      border-radius: 10px;

      color: var(--color-primario, #7c3aed);

      background: #ffffff;

      font: inherit;

      font-size: 13px;

      font-weight: 650;

      cursor: pointer;
    }

    .boton-accion.principal {

      color: #ffffff;

      border-color: var(--color-primario, #7c3aed);

      background: var(--color-primario, #7c3aed);
    }

    .boton-accion:not(:disabled):hover {

      filter: brightness(.96);
    }

    .boton-accion:disabled {

      color: #94a3b8;

      background: #e2e8f0;

      border-color: #e2e8f0;

      cursor: not-allowed;
    }

    .boton-accion mat-icon {

      font-size: 18px;

      width: 18px;

      height: 18px;
    }

    .estado-vista.compacto {

      min-height: 125px;

      padding: 18px 12px;

      gap: 8px;
    }

    .compacto .contenedor-icono {

      width: 42px;

      height: 42px;

      border-radius: 11px;
    }

    .compacto .contenedor-icono mat-icon {

      font-size: 24px;

      width: 24px;

      height: 24px;
    }

    .compacto .titulo {

      font-size: 13px;
    }

    .compacto p {

      font-size: 12px;
    }

    @media (max-width: 480px) {

      .estado-vista {

        min-height: 200px;

        padding: 25px 14px;
      }

      .estado-vista.compacto {

        min-height: 120px;

        padding: 15px 10px;
      }
    }
  `]
})
export class EstadoVistaComponent {

  @Input()
  tipo: TipoEstadoVista = 'vacio';

  @Input()
  titulo = '';

  @Input()
  descripcion = '';

  @Input()
  icono = '';

  @Input()
  accion = '';

  @Input()
  iconoAccion = 'refresh';

  @Input()
  compacto = false;

  @Input()
  panel = false;

  @Input()
  deshabilitado = false;

  @Output()
  accionSolicitada =
    new EventEmitter<void>();

  get iconoVisible(): string {

    if (this.icono) {
      return this.icono;
    }

    switch (this.tipo) {

      case 'error':
        return 'cloud_off';

      case 'correcto':
        return 'check_circle_outline';

      default:
        return 'search_off';
    }
  }
}