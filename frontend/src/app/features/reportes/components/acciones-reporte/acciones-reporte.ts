import {
  Component,
  Input,
  OnChanges,
  HostListener,
  inject,
  signal
} from '@angular/core';

import { CommonModule } from '@angular/common';

import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressBarModule } from '@angular/material/progress-bar';

import {
  ReporteExportable,
  ReporteExportacionService
} from '../../services/reporte-exportacion.service';

import {
  ImpresoraBluetoothService
} from '../../../inventario/services/impresora-bluetooth';

@Component({
  selector: 'app-acciones-reporte',

  standalone: true,

  imports: [
    CommonModule,
    MatButtonModule,
    MatIconModule,
    MatProgressBarModule
  ],

  template: `
    <section class="acciones-reporte">

      <div class="informacion-exportacion">

        <mat-icon>description</mat-icon>

        <div>
          <strong>Exportar reporte</strong>

          <small>
            Guarda o imprime la informacion del periodo.
          </small>
        </div>

      </div>

      <div class="botones-exportacion">

        <button
          mat-stroked-button
          type="button"
          class="boton-pdf"
          [disabled]="!reporte || cargando || procesando()"
          (click)="exportarPdf()">

          <mat-icon>picture_as_pdf</mat-icon>

          {{
            procesando() === 'pdf'
              ? 'Generando PDF...'
              : 'Exportar PDF'
          }}

        </button>

        <button
          mat-flat-button
          type="button"
          class="boton-imprimir"
          [disabled]="!reporte || cargando || procesando()"
          (click)="abrirVistaPrevia()">

          <mat-icon>print</mat-icon>

          Imprimir reporte

        </button>

      </div>

    </section>

    @if (mensaje() && !vistaPrevia()) {

      <div
        role="status"
        class="mensaje"
        [class.error]="esError()">

        <mat-icon>
          {{ esError() ? 'error_outline' : 'check_circle' }}
        </mat-icon>

        <span>{{ mensaje() }}</span>

        <button
          mat-icon-button
          type="button"
          aria-label="Cerrar mensaje"
          (click)="limpiarMensaje()">

          <mat-icon>close</mat-icon>

        </button>

      </div>

    }

    @if (vistaPrevia(); as imagen) {

      <div
        class="fondo-modal"
        (click)="cerrarVistaPrevia()">

        <section
          class="modal-impresion"
          role="dialog"
          aria-modal="true"
          aria-labelledby="titulo-impresion"
          (click)="$event.stopPropagation()">

          <header class="cabecera-modal">

            <span class="icono-modal">
              <mat-icon>print</mat-icon>
            </span>

            <div>

              <h2 id="titulo-impresion">
                Imprimir reporte
              </h2>

              <p>
                Revisa el contenido antes de imprimir.
              </p>

            </div>

            <button
              mat-icon-button
              type="button"
              aria-label="Cerrar vista previa"
              [disabled]="!!procesando()"
              (click)="cerrarVistaPrevia()">

              <mat-icon>close</mat-icon>

            </button>

          </header>

          <div class="estado-impresora">

            <mat-icon>bluetooth</mat-icon>

            <div>

              <strong>
                Impresora termica
              </strong>

              <small>

                {{
                  impresora.estaConectada()
                    ? impresora.obtenerNombre()
                    : 'Impresora desconectada'
                }}

              </small>

            </div>

            <span
              class="indicador-conexion"
              [class.conectada]="impresora.estaConectada()">

              {{
                impresora.estaConectada()
                  ? 'Conectada'
                  : 'Desconectada'
              }}

            </span>

          </div>

          @if (
            !impresora.estaConectada()
            && impresora.esCompatible()
          ) {

            <button
              mat-stroked-button
              type="button"
              class="boton-conectar"
              [disabled]="!!procesando()"
              (click)="conectarImpresora()">

              <mat-icon>bluetooth_searching</mat-icon>

              {{
                procesando() === 'conexion'
                  ? 'Conectando...'
                  : 'Conectar impresora'
              }}

            </button>

          }

          @if (!impresora.esCompatible()) {

            <div class="mensaje error">

              <mat-icon>info</mat-icon>

              <span>
                Utiliza un navegador compatible con Web Serial,
                como Chrome o Edge desde localhost o HTTPS.
              </span>

            </div>

          }

          <div class="contenedor-vista-previa">

            <img
              [src]="imagen"
              alt="Vista previa del reporte termico"
              class="papel-termico">

          </div>

          @if (mensaje()) {

            <div
              role="status"
              class="mensaje"
              [class.error]="esError()">

              <mat-icon>
                {{ esError() ? 'error_outline' : 'info' }}
              </mat-icon>

              <span>{{ mensaje() }}</span>

            </div>

          }

          @if (procesando() === 'impresion') {

            <div class="progreso">

              <span>
                Enviando reporte: {{ progreso() }}%
              </span>

              <mat-progress-bar
                mode="determinate"
                [value]="progreso()">
              </mat-progress-bar>

            </div>

          }

          <footer class="acciones-modal">

            <button
              mat-stroked-button
              type="button"
              [disabled]="!!procesando()"
              (click)="cerrarVistaPrevia()">

              Cancelar

            </button>

            <button
              mat-flat-button
              type="button"
              class="boton-imprimir"
              [disabled]="
                !!procesando()
                || !impresora.estaConectada()
                || impresora.imprimiendo()
              "
              (click)="imprimirReporte()">

              <mat-icon>print</mat-icon>

              {{
                procesando() === 'impresion'
                  ? 'Imprimiendo...'
                  : 'Confirmar impresion'
              }}

            </button>

          </footer>

        </section>

      </div>

    }
  `,

  styles: [`
    :host {
      display: block;
      min-width: 0;
    }

    .acciones-reporte {
      display: flex;
      align-items: center;
      justify-content: space-between;
      flex-wrap: wrap;
      gap: 14px;
      padding: 14px 16px;
      background: #ffffff;
      border: 1px solid #ebeaf6;
      border-radius: 13px;
    }

    .informacion-exportacion {
      display: flex;
      align-items: center;
      gap: 11px;
    }

    .informacion-exportacion > mat-icon {
      color: #7c3aed;
    }

    .informacion-exportacion > div {
      display: flex;
      flex-direction: column;
      gap: 4px;
    }

    .informacion-exportacion strong {
      color: #25253b;
      font-size: 13px;
    }

    .informacion-exportacion small {
      color: #64748b;
      font-size: 11px;
    }

    .botones-exportacion {
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 9px;
    }

    .boton-pdf {
      color: #b91c1c !important;
      border-color: #fecaca;
    }

    .boton-imprimir {
      background: #7c3aed !important;
      color: #ffffff !important;
    }

    .boton-imprimir:disabled,
    .boton-pdf:disabled {
      opacity: .5;
    }

    .mensaje {
      display: flex;
      align-items: center;
      gap: 10px;
      padding: 12px;
      margin-top: 10px;
      border-radius: 10px;
      background: #ecfdf5;
      color: #047857;
      font-size: 12px;
    }

    .mensaje > span {
      flex: 1;
    }

    .mensaje.error {
      background: #fff1f2;
      color: #be123c;
    }

    .fondo-modal {
      position: fixed;
      inset: 0;
      z-index: 1900;
      display: grid;
      place-items: center;
      padding: 15px;
      background: rgba(15, 23, 42, .60);
      backdrop-filter: blur(4px);
    }

    .modal-impresion {
      width: min(100%, 580px);
      max-height: calc(100dvh - 30px);
      overflow-y: auto;
      box-sizing: border-box;
      padding: 22px;
      border-radius: 18px;
      background: #ffffff;
      box-shadow: 0 25px 60px rgba(15, 23, 42, .25);
    }

    .cabecera-modal {
      display: grid;
      grid-template-columns: 46px minmax(0, 1fr) 40px;
      align-items: start;
      gap: 12px;
      margin-bottom: 18px;
    }

    .icono-modal {
      width: 46px;
      height: 46px;
      display: grid;
      place-items: center;
      border-radius: 12px;
      background: #ede9fe;
      color: #7c3aed;
    }

    .cabecera-modal h2 {
      margin: 0 0 5px;
      font-size: 21px;
      color: #25253b;
    }

    .cabecera-modal p {
      margin: 0;
      color: #64748b;
      font-size: 12px;
    }

    .estado-impresora {
      display: flex;
      align-items: center;
      gap: 12px;
      padding: 12px;
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      border-radius: 11px;
    }

    .estado-impresora > mat-icon {
      color: #7c3aed;
    }

    .estado-impresora > div {
      display: flex;
      flex-direction: column;
      gap: 4px;
      flex: 1;
    }

    .estado-impresora strong {
      color: #334155;
      font-size: 12px;
    }

    .estado-impresora small {
      color: #64748b;
      font-size: 11px;
    }

    .indicador-conexion {
      padding: 7px 9px;
      border-radius: 20px;
      color: #64748b;
      background: #e2e8f0;
      font-size: 10px;
      font-weight: 800;
    }

    .indicador-conexion.conectada {
      color: #047857;
      background: #d1fae5;
    }

    .boton-conectar {
      width: 100%;
      margin-top: 12px;
      color: #7c3aed;
    }

    .contenedor-vista-previa {
      margin-top: 15px;
      max-height: 48vh;
      overflow: auto;
      padding: 20px;
      text-align: center;
      border-radius: 12px;
      background: #eef0f4;
    }

    .papel-termico {
      width: 288px;
      max-width: 100%;
      height: auto;
      background: #ffffff;
      box-shadow: 0 4px 12px rgba(0, 0, 0, .12);
    }

    .acciones-modal {
      display: flex;
      align-items: center;
      justify-content: flex-end;
      gap: 10px;
      margin-top: 16px;
    }

    .progreso {
      display: flex;
      flex-direction: column;
      gap: 8px;
      font-size: 12px;
      color: #64748b;
      margin-top: 15px;
    }

    @media (max-width: 550px) {

      .acciones-reporte {
        align-items: stretch;
        flex-direction: column;
      }

      .botones-exportacion {
        display: grid;
        grid-template-columns: 1fr 1fr;
      }

      .modal-impresion {
        padding: 15px;
      }

      .acciones-modal {
        flex-wrap: wrap;
      }

      .acciones-modal button {
        flex: 1;
      }
    }
  `]
})
export class AccionesReporteComponent implements OnChanges {

  @Input()
  reporte: ReporteExportable | null = null;

  @Input()
  cargando = false;

  readonly impresora =
    inject(ImpresoraBluetoothService);

  private readonly exportacion =
    inject(ReporteExportacionService);

  readonly vistaPrevia =
    signal('');

  readonly procesando =
    signal<'pdf' | 'vista' | 'conexion' | 'impresion' | null>(null);

  readonly mensaje =
    signal('');

  readonly esError =
    signal(false);

  readonly progreso =
    signal(0);

  private canvas: HTMLCanvasElement | null = null;

  ngOnChanges(): void {

    if (!this.procesando()) {

      this.canvas = null;

      this.vistaPrevia.set('');

      this.limpiarMensaje();
    }
  }

  async exportarPdf(): Promise<void> {

    if (
      !this.reporte
      || this.cargando
      || this.procesando()
    ) {

      return;
    }

    this.limpiarMensaje();

    this.procesando.set('pdf');

    try {

      await this.exportacion.exportarPdf(
        this.reporte
      );

      this.mostrarMensaje(
        'PDF generado correctamente.'
      );

    } catch (error) {

      this.mostrarMensaje(
        this.obtenerError(
          error,
          'No se pudo generar el PDF.'
        ),
        true
      );

    } finally {

      this.procesando.set(null);
    }
  }

  async abrirVistaPrevia(): Promise<void> {

    if (
      !this.reporte
      || this.cargando
      || this.procesando()
    ) {

      return;
    }

    const reporteActual = this.reporte;

    this.limpiarMensaje();

    this.canvas = null;

    this.vistaPrevia.set('');

    this.procesando.set('vista');

    try {

      const canvas =
        await this.exportacion.crearReporteTermico(
          reporteActual
        );

      if (
        this.reporte !== reporteActual
        || this.cargando
      ) {
        return;
      }

      this.canvas = canvas;

      this.vistaPrevia.set(
        canvas.toDataURL('image/png')
      );

    } catch (error) {

      this.mostrarMensaje(
        this.obtenerError(
          error,
          'No se pudo generar la vista previa.'
        ),
        true
      );

    } finally {

      this.procesando.set(null);
    }
  }

  async conectarImpresora(): Promise<void> {

    if (this.procesando()) {

      return;
    }

    this.limpiarMensaje();

    this.procesando.set('conexion');

    try {

      await this.impresora.conectar();

      this.mostrarMensaje(
        'Impresora conectada correctamente.'
      );

    } catch (error) {

      this.mostrarMensaje(
        this.obtenerError(
          error,
          'No se pudo conectar la impresora.'
        ),
        true
      );

    } finally {

      this.procesando.set(null);
    }
  }

  async imprimirReporte(): Promise<void> {

    if (
      !this.canvas
      || this.procesando()
      || !this.impresora.estaConectada()
      || this.impresora.imprimiendo()
    ) {

      return;
    }

    this.limpiarMensaje();

    this.progreso.set(0);

    this.procesando.set('impresion');

    try {

      await this.impresora.imprimirCanvas(
        this.canvas,
        1,
        porcentaje => {
          this.progreso.set(porcentaje);
        }
      );

      this.canvas = null;

      this.vistaPrevia.set('');

      this.mostrarMensaje(
        'Reporte enviado a la impresora. Verifica la impresion.'
      );

    } catch (error) {

      this.mostrarMensaje(
        this.obtenerError(
          error,
          'No se pudo completar la impresion.'
        ),
        true
      );

    } finally {

      this.procesando.set(null);
    }
  }

  @HostListener('document:keydown.escape')
  cerrarVistaPrevia(): void {

    if (this.procesando()) {

      return;
    }

    if (this.vistaPrevia()) {

      this.canvas = null;

      this.vistaPrevia.set('');

      this.limpiarMensaje();
    }
  }

  limpiarMensaje(): void {

    this.mensaje.set('');

    this.esError.set(false);
  }

  private mostrarMensaje(
    mensaje: string,
    error = false
  ): void {

    this.mensaje.set(mensaje);

    this.esError.set(error);
  }

  private obtenerError(
    error: unknown,
    mensajePredeterminado: string
  ): string {

    return error instanceof Error
      ? error.message
      : mensajePredeterminado;
  }
}