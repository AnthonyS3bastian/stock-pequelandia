import {
  Component,
  inject
} from '@angular/core';

import {
  MAT_DIALOG_DATA,
  MatDialogRef
} from '@angular/material/dialog';

import {
  MatIconModule
} from '@angular/material/icon';

export type TipoConfirmacion =
  | 'normal'
  | 'advertencia'
  | 'peligro';

export interface DatosConfirmacion {

  titulo: string;

  descripcion: string;

  aviso?: string;

  textoConfirmar?: string;

  textoCancelar?: string;

  tipo?: TipoConfirmacion;

  icono?: string;
}

@Component({
  selector: 'app-confirmacion',
  standalone: true,

  imports: [
    MatIconModule
  ],

  template: `
    <section
      class="confirmacion"
      [class]="tipo">

      <header class="cabecera">

        <span class="icono">

          <mat-icon>
            {{ icono }}
          </mat-icon>

        </span>

        <div class="titulos">

          <h2>
            {{ datos.titulo }}
          </h2>

          <p>
            {{ datos.descripcion }}
          </p>

        </div>

      </header>

      @if (datos.aviso) {

        <div class="aviso">

          <mat-icon>info_outline</mat-icon>

          <span>
            {{ datos.aviso }}
          </span>

        </div>

      }

      <footer class="acciones">

        <button
          type="button"
          class="btn-cancelar"
          (click)="cancelar()">

          {{ datos.textoCancelar || 'Cancelar' }}

        </button>

        <button
          type="button"
          class="btn-confirmar"
          (click)="confirmar()">

          <mat-icon>

            {{
              tipo === 'peligro'
                ? 'warning_amber'
                : 'check'
            }}

          </mat-icon>

          {{ datos.textoConfirmar || 'Confirmar' }}

        </button>

      </footer>

    </section>
  `,

  styles: [`
    :host {
      display: block;
      min-width: 0;
    }

    .confirmacion {

      --tono: var(--color-primario);
      --fondo-tono: var(--color-primario-suave);

      padding: 26px;

      background: var(--superficie);
      color: var(--color-texto);

      font-family: var(--fuente-sistema);
    }

    .confirmacion.advertencia {

      --tono: #b45309;
      --fondo-tono: #fff7ed;
    }

    .confirmacion.peligro {

      --tono: var(--color-peligro-oscuro);
      --fondo-tono: var(--color-peligro-suave);
    }

    .cabecera {

      display: flex;
      align-items: flex-start;

      gap: 15px;

      margin-bottom: 20px;
    }

    .icono {

      display: grid;
      place-items: center;

      flex-shrink: 0;

      width: 48px;
      height: 48px;

      border-radius: 13px;

      background: var(--fondo-tono);
      color: var(--tono);
    }

    .icono mat-icon {

      width: 27px;
      height: 27px;

      font-size: 27px;
    }

    .titulos {

      flex: 1;
      min-width: 0;
    }

    .titulos h2 {

      margin: 0 0 8px;

      font-size: 21px;
      font-weight: 750;

      line-height: 1.3;

      overflow-wrap: anywhere;
    }

    .titulos p {

      margin: 0;

      color: var(--color-texto-secundario);

      font-size: 13px;
      line-height: 1.6;

      overflow-wrap: anywhere;
    }

    .aviso {

      display: flex;
      align-items: flex-start;

      gap: 10px;

      padding: 14px;

      border: 1px solid var(--color-borde);
      border-radius: 10px;

      background: var(--superficie-alternativa);

      color: var(--color-texto);

      font-size: 13px;
      line-height: 1.6;

      overflow-wrap: anywhere;
    }

    .aviso mat-icon {

      flex-shrink: 0;

      color: var(--tono);

      width: 21px;
      height: 21px;

      font-size: 21px;
    }

    .acciones {

      display: flex;
      justify-content: flex-end;
      flex-wrap: wrap;

      gap: 10px;

      margin-top: 24px;
    }

    .acciones button {

      display: inline-flex;
      align-items: center;
      justify-content: center;

      gap: 7px;

      min-height: 43px;

      padding: 10px 18px;

      border: 1px solid transparent;
      border-radius: 10px;

      font-family: inherit;
      font-size: 13px;
      font-weight: 650;

      cursor: pointer;

      transition:
        background .15s ease,
        border-color .15s ease;
    }

    .acciones mat-icon {

      width: 18px;
      height: 18px;

      font-size: 18px;
    }

    .btn-cancelar {

      color: var(--color-texto-secundario);

      background: #ffffff;

      border-color: var(--color-borde-campo)
        !important;
    }

    .btn-cancelar:hover {

      background: #f1f5f9;
    }

    .btn-confirmar {

      color: #ffffff;

      background: var(--tono);
    }

    .btn-confirmar:hover {

      filter: brightness(.94);
    }

    @media (max-width: 480px) {

      .confirmacion {
        padding: 20px;
      }

      .cabecera {
        gap: 11px;
      }

      .titulos h2 {
        font-size: 19px;
      }

      .acciones button {
        flex: 1;
      }
    }
  `]
})
export class ConfirmacionComponent {

  readonly datos =
    inject<DatosConfirmacion>(
      MAT_DIALOG_DATA
    );

  private readonly dialogo =
    inject(
      MatDialogRef<ConfirmacionComponent, boolean>
    );

  get tipo(): TipoConfirmacion {

    return this.datos.tipo ?? 'normal';
  }

  get icono(): string {

    if (this.datos.icono) {
      return this.datos.icono;
    }

    switch (this.tipo) {

      case 'peligro':
        return 'error_outline';

      case 'advertencia':
        return 'warning_amber';

      default:
        return 'check_circle';
    }
  }

  cancelar(): void {

    this.dialogo.close(false);
  }

  confirmar(): void {

    this.dialogo.close(true);
  }
}