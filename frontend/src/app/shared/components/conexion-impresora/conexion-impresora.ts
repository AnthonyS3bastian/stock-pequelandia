import {
  Component,
  Input,
  Output,
  EventEmitter,
  inject
} from '@angular/core';

import {
  MatIconModule
} from '@angular/material/icon';

import {
  ImpresoraBluetoothService
} from '../../../features/inventario/services/impresora-bluetooth';

@Component({
  selector: 'app-conexion-impresora',

  standalone: true,

  imports: [
    MatIconModule
  ],

  template: `
    <section
      class="panel-impresora"
      [class.conectada]="conectada"
      [class.no-compatible]="!compatible">

      <div class="cabecera-impresora">

        <span class="icono-impresora">

          <mat-icon>
            {{ conectada ? 'print' : 'bluetooth' }}
          </mat-icon>

        </span>

        <div class="datos-impresora">

          <strong>
            Impresora térmica
          </strong>

          <small>

            {{
              conectada
                ? impresora.obtenerNombre()
                : 'Conexión Bluetooth'
            }}

          </small>

        </div>

        <span
          class="indicador"
          [class.activo]="conectada"
          [class.ocupado]="conectando || impresora.imprimiendo()">

          <span class="punto"></span>

          {{ textoEstado }}

        </span>

      </div>

      @if (!compatible) {

        <div
          class="aviso-compatibilidad"
          role="status">

          <mat-icon>
            info_outline
          </mat-icon>

          <span>
            La conexión requiere un navegador compatible
            con Web Serial, como Chrome o Edge,
            desde localhost o HTTPS.
          </span>

        </div>

      } @else {

        <div class="acciones-impresora">

          <button
            type="button"
            class="btn-secundario"
            [disabled]="ocupada"
            (click)="verificarEstado()">

            <mat-icon>refresh</mat-icon>

            Verificar

          </button>

          @if (conectada) {

            <button
              type="button"
              class="btn-secundario"
              [disabled]="ocupada"
              (click)="desconectar.emit()">

              <mat-icon>link_off</mat-icon>

              Desconectar

            </button>

          } @else {

            <button
              type="button"
              class="btn-principal"
              [disabled]="ocupada"
              (click)="conectar.emit()">

              <mat-icon
                [class.animando]="conectando">

                {{
                  conectando
                    ? 'sync'
                    : 'bluetooth_searching'
                }}

              </mat-icon>

              {{
                conectando
                  ? 'Conectando...'
                  : 'Conectar'
              }}

            </button>

          }

        </div>

      }

    </section>
  `,

  styles: [`
    :host {
      display: block;
      width: 100%;
      min-width: 0;
      margin: 12px 0;
    }

    .panel-impresora {

      padding: 14px;

      border: 1px solid var(--color-borde);
      border-radius: var(--radio-tarjeta);

      background: var(--superficie-alternativa);

      font-family: var(--fuente-sistema);
    }

    .panel-impresora.conectada {
      border-color: #a7f3d0;
    }

    .cabecera-impresora {

      display: flex;
      align-items: center;
      flex-wrap: wrap;

      gap: 11px;
    }

    .icono-impresora {

      display: grid;
      place-items: center;

      flex-shrink: 0;

      width: 42px;
      height: 42px;

      border-radius: 11px;

      color: var(--color-inactivo);
      background: var(--color-inactivo-suave);
    }

    .conectada .icono-impresora {

      color: var(--color-correcto);
      background: var(--color-correcto-suave);
    }

    .datos-impresora {

      display: flex;
      flex-direction: column;

      gap: 5px;

      flex: 1;
      min-width: 100px;
    }

    .datos-impresora strong {

      color: var(--color-texto);

      font-size: 13px;
      font-weight: 750;
    }

    .datos-impresora small {

      color: var(--color-texto-secundario);

      font-size: 11px;

      overflow-wrap: anywhere;
    }

    .indicador {

      display: inline-flex;
      align-items: center;

      gap: 6px;

      padding: 6px 9px;

      border-radius: 999px;

      color: var(--color-inactivo);
      background: var(--color-inactivo-suave);

      font-size: 11px;
      font-weight: 650;
    }

    .indicador.activo {

      color: var(--color-correcto);
      background: var(--color-correcto-suave);
    }

    .indicador.ocupado {

      color: #a16207;
      background: #fef9c3;
    }

    .punto {

      display: block;

      width: 7px;
      height: 7px;

      border-radius: 50%;

      background: currentColor;
    }

    .acciones-impresora {

      display: flex;
      justify-content: flex-end;
      flex-wrap: wrap;

      gap: 8px;

      margin-top: 13px;
      padding-top: 12px;

      border-top: 1px solid var(--color-borde);
    }

    .acciones-impresora button {

      display: inline-flex;
      align-items: center;
      justify-content: center;

      gap: 7px;

      min-height: 40px;

      padding: 9px 13px;

      border: 1px solid transparent;
      border-radius: var(--radio-control);

      font-family: inherit;

      font-size: 12px;
      font-weight: 650;

      cursor: pointer;
    }

    .acciones-impresora button mat-icon {

      width: 18px;
      height: 18px;

      font-size: 18px;
    }

    .btn-principal {

      background: var(--color-primario);
      color: #ffffff;
    }

    .btn-secundario {

      background: #ffffff;
      color: var(--color-texto-secundario);

      border-color: var(--color-borde-campo)
        !important;
    }

    .acciones-impresora button:not(:disabled):hover {

      filter: brightness(.95);
    }

    .acciones-impresora button:disabled {

      background: #e2e8f0;

      color: #94a3b8;

      border-color: #e2e8f0;

      cursor: not-allowed;
    }

    .aviso-compatibilidad {

      display: flex;
      align-items: flex-start;

      gap: 9px;

      padding: 12px;

      margin-top: 12px;

      border-radius: 10px;

      color: #92400e;
      background: #fffbeb;

      font-size: 12px;
      line-height: 1.5;
    }

    .aviso-compatibilidad mat-icon {
      flex-shrink: 0;
    }

    .animando {

      animation: girar 1s linear infinite;
    }

    @keyframes girar {

      to {
        transform: rotate(360deg);
      }
    }

    @media (max-width: 480px) {

      .acciones-impresora button {

        flex: 1;
      }

      .indicador {
        margin-left: auto;
      }
    }

    @media (prefers-reduced-motion: reduce) {

      .animando {
        animation: none;
      }
    }
  `]
})
export class ConexionImpresoraComponent {

  readonly impresora =
    inject(ImpresoraBluetoothService);

  @Input()
  bloqueada = false;

  @Input()
  conectando = false;

  @Output()
  conectar = new EventEmitter<void>();

  @Output()
  desconectar = new EventEmitter<void>();

  @Output()
  verificar = new EventEmitter<void>();

  verificarEstado(): void {

    if (this.ocupada) {
      return;
    }

    this.impresora.verificarPuerto();

    this.verificar.emit();
  }

  get compatible(): boolean {

    return this.impresora.esCompatible();
  }

  get conectada(): boolean {

    return this.impresora.estaConectada();
  }

  get ocupada(): boolean {

    return this.bloqueada
      || this.conectando
      || this.impresora.imprimiendo();
  }

  get textoEstado(): string {

    if (!this.compatible) {
      return 'No compatible';
    }

    if (this.conectando) {
      return 'Conectando...';
    }

    if (this.impresora.imprimiendo()) {
      return 'Imprimiendo...';
    }

    return this.conectada
      ? 'Conectada'
      : 'Desconectada';
  }
}