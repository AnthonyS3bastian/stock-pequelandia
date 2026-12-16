import {
  Component,
  Input,
  OnInit,
  inject,
  signal
} from '@angular/core';

import { CommonModule } from '@angular/common';

import {
  MAT_DIALOG_DATA,
  MatDialog,
  MatDialogRef
} from '@angular/material/dialog';

import {
  MatIconModule
} from '@angular/material/icon';

import {
  MatButtonModule
} from '@angular/material/button';

import {
  MatProgressSpinnerModule
} from '@angular/material/progress-spinner';

import {
  firstValueFrom,
  timeout
} from 'rxjs';

import {
  ConexionImpresoraComponent
} from '../conexion-impresora/conexion-impresora';

import {
  ImpresoraBluetoothService
} from '../../../features/inventario/services/impresora-bluetooth';

import {
  VentaService
} from '../../../features/ventas/services/ventas.service';

import {
  ComprobanteTermicoService
} from '../../../features/ventas/services/comprobante-termico.service';

import {
  VentaRegistrada
} from '../../../features/ventas/interfaces/comprobante-venta.interface';

import {
  NotificacionService
} from '../../../core/services/notificacion.service';

import {
  obtenerMensajeErrorComun
} from '../../../core/utils/errores';

interface DatosCopia {
  numero: string;
}

@Component({
  selector: 'app-dialogo-copia-nota',

  standalone: true,

  imports: [
    CommonModule,
    MatIconModule,
    MatButtonModule,
    MatProgressSpinnerModule,
    ConexionImpresoraComponent
  ],

  template: `
    <section class="dialogo-copia">

      <header class="cabecera">

        <span class="icono">

          <mat-icon>receipt_long</mat-icon>

        </span>

        <div>

          <h2>Imprimir copia</h2>

          <p>
            Reimpresión de la nota de venta original.
          </p>

        </div>

      </header>

      @if (procesando() === 'cargando') {

        <div class="estado-carga">

          <mat-spinner diameter="30"></mat-spinner>

          <strong>
            Consultando nota de venta...
          </strong>

        </div>

      }

      @if (venta(); as nota) {

        <div class="resumen">

          <div>
            <span>Número de nota</span>
            <strong>{{ nota.numero_comprobante }}</strong>
          </div>

          <div>
            <span>Fecha original</span>
            <strong>
              {{ nota.fecha_venta | date:'dd/MM/yyyy':'-0500' }}
            </strong>
          </div>

          <div>
            <span>Productos</span>
            <strong>
              {{ nota.detalle_ventas?.length || 0 }}
            </strong>
          </div>

          <div>
            <span>Total original</span>
            <strong>
              S/ {{ nota.total_venta | number:'1.2-2' }}
            </strong>
          </div>

        </div>

        <div class="aviso">

          <mat-icon>info_outline</mat-icon>

          <span>
            La nota llevará la indicación COPIA.
            Esta operación no registra otra venta
            ni modifica el stock o la caja.
          </span>

        </div>

        <app-conexion-impresora
          [bloqueada]="!!procesando()"
          [conectando]="procesando() === 'conexion'"
          (conectar)="conectar()"
          (desconectar)="desconectar()"
          (verificar)="verificar()">
        </app-conexion-impresora>

      }

      @if (mensajeError()) {

        <div class="mensaje error" role="alert">

          <mat-icon>error_outline</mat-icon>

          <span>{{ mensajeError() }}</span>

        </div>

      }

      @if (enviada()) {

        <div class="mensaje exito" role="status">

          <mat-icon>check_circle</mat-icon>

          <span>
            Copia enviada a la impresora.
            Verifica que el documento haya salido completo.
          </span>

        </div>

      }

      <footer class="acciones">

        <button
          type="button"
          class="btn-cerrar"
          [disabled]="!!procesando()"
          (click)="cerrar()">

          {{ enviada() ? 'Cerrar' : 'Cancelar' }}

        </button>

        @if (!venta() && !procesando()) {

          <button
            type="button"
            class="btn-principal"
            (click)="cargarNota()">

            <mat-icon>refresh</mat-icon>
            Reintentar

          </button>

        } @else {

          <button
            type="button"
            class="btn-principal"
            [disabled]="
              !venta()
              || !!procesando()
              || !impresora.estaConectada()
              || impresora.imprimiendo()
            "
            (click)="imprimir()">

            @if (procesando() === 'impresion') {

              <mat-spinner diameter="19"></mat-spinner>

              Imprimiendo...

            } @else {

              <mat-icon>print</mat-icon>

              Imprimir copia

            }

          </button>

        }

      </footer>

    </section>
  `,

  styles: [`
    :host {
      display: block;
    }

    .dialogo-copia {

      padding: 24px;

      background: var(--superficie);

      color: var(--color-texto);

      font-family: var(--fuente-sistema);
    }

    .cabecera {

      display: flex;
      align-items: flex-start;

      gap: 14px;
      margin-bottom: 20px;
    }

    .icono {

      display: grid;
      place-items: center;

      width: 48px;
      height: 48px;

      flex-shrink: 0;

      border-radius: 13px;

      color: var(--color-primario);
      background: var(--color-primario-suave);
    }

    h2 {

      margin: 0 0 6px;

      font-size: 21px;
      font-weight: 750;
    }

    p {

      margin: 0;

      font-size: 13px;
      color: var(--color-texto-secundario);
    }

    .resumen {

      display: grid;

      grid-template-columns:
        repeat(2, minmax(0, 1fr));

      gap: 10px;
    }

    .resumen > div {

      display: flex;
      flex-direction: column;

      gap: 6px;
      padding: 13px;

      border: 1px solid var(--color-borde);
      border-radius: 10px;

      background: var(--superficie-alternativa);

      overflow-wrap: anywhere;
    }

    .resumen span {

      color: var(--color-texto-secundario);

      font-size: 11px;
    }

    .resumen strong {

      font-size: 15px;
      font-weight: 750;

      font-variant-numeric: tabular-nums;
    }

    .aviso,
    .mensaje {

      display: flex;
      align-items: flex-start;

      gap: 10px;

      margin-top: 14px;
      padding: 13px;

      border-radius: 10px;

      font-size: 12px;
      line-height: 1.55;

      white-space: pre-line;
      overflow-wrap: anywhere;
    }

    .aviso {

      color: #0369a1;
      background: #eff6ff;
    }

    .mensaje.error {

      color: #b91c1c;
      background: #fef2f2;
    }

    .mensaje.exito {

      color: #047857;
      background: #ecfdf5;
    }

    .aviso mat-icon,
    .mensaje mat-icon {
      flex-shrink: 0;
    }

    .estado-carga {

      display: flex;
      flex-direction: column;
      align-items: center;

      gap: 14px;
      padding: 28px;

      font-size: 13px;
      color: var(--color-texto-secundario);
    }

    .acciones {

      display: flex;
      justify-content: flex-end;
      flex-wrap: wrap;

      gap: 10px;
      margin-top: 22px;
    }

    .acciones button {

      display: inline-flex;
      align-items: center;
      justify-content: center;

      gap: 8px;

      min-height: 43px;

      padding: 10px 16px;

      border: 1px solid transparent;
      border-radius: 10px;

      font-size: 13px;
      font-weight: 650;
    }

    .btn-cerrar {

      color: var(--color-texto-secundario);

      background: #ffffff;

      border-color: var(--color-borde-campo)
        !important;
    }

    .btn-principal {

      color: #ffffff;

      background: var(--color-primario);
    }

    .acciones button:disabled {

      color: #94a3b8;
      background: #e2e8f0;

      border-color: #e2e8f0 !important;

      cursor: not-allowed;
    }

    .acciones mat-icon {

      width: 19px;
      height: 19px;

      font-size: 19px;
    }

    @media (max-width: 480px) {

      .dialogo-copia {
        padding: 18px;
      }

      .acciones button {
        flex: 1;
      }
    }
  `]
})
export class DialogoCopiaNotaComponent
implements OnInit {

  readonly datos =
    inject<DatosCopia>(MAT_DIALOG_DATA);

  readonly impresora =
    inject(ImpresoraBluetoothService);

  private readonly ventas =
    inject(VentaService);

  private readonly comprobante =
    inject(ComprobanteTermicoService);

  private readonly notificacion =
    inject(NotificacionService);

  private readonly referencia =
    inject(MatDialogRef<DialogoCopiaNotaComponent>);

  readonly venta =
    signal<VentaRegistrada | null>(null);

  readonly procesando =
    signal<
      'cargando' | 'conexion' | 'impresion' | null
    >(null);

  readonly mensajeError =
    signal('');

  readonly enviada =
    signal(false);

  ngOnInit(): void {

    void this.cargarNota();
  }

  private async consultarNota():
    Promise<VentaRegistrada> {

    const respuesta = await firstValueFrom(

      this.ventas
        .obtenerCopia(this.datos.numero)
        .pipe(timeout(12000))
    );

    return respuesta.venta;
  }

  async cargarNota(): Promise<void> {

    if (this.procesando()) {
      return;
    }

    this.procesando.set('cargando');

    this.mensajeError.set('');

    try {

      this.venta.set(
        await this.consultarNota()
      );

    } catch (error) {

      this.venta.set(null);

      this.mensajeError.set(
        obtenerMensajeErrorComun(
          error,
          'No se pudo consultar la nota de venta.'
        )
      );

    } finally {

      this.procesando.set(null);
    }
  }

  async conectar(): Promise<void> {

    if (
      this.procesando()
      || this.impresora.imprimiendo()
    ) {
      return;
    }

    this.procesando.set('conexion');

    this.mensajeError.set('');

    try {

      const nombre =
        await this.impresora.conectar();

      this.notificacion.exito(
        `Conexión establecida: ${nombre}.`
      );

    } catch (error) {

      const mensaje =
        obtenerMensajeErrorComun(
          error,
          'No se pudo conectar la impresora.'
        );

      this.mensajeError.set(mensaje);

      this.notificacion.error(mensaje);

    } finally {

      this.procesando.set(null);
    }
  }

  desconectar(): void {

    if (
      this.procesando()
      || this.impresora.imprimiendo()
    ) {
      return;
    }

    this.impresora.desconectar();

    this.notificacion.informacion(
      'Impresora desconectada.'
    );
  }

  verificar(): void {

    if (this.procesando()) {
      return;
    }

    if (this.impresora.estaConectada()) {

      this.notificacion.exito(
        'El puerto de la impresora está abierto. Si la impresora parpadea, desconecta y vuelve a conectar.'
      );

    } else {

      this.notificacion.informacion(
        'La impresora se encuentra desconectada.'
      );
    }
  }

  async imprimir(): Promise<void> {

    if (
      !this.venta()
      || this.procesando()
      || this.impresora.imprimiendo()
    ) {
      return;
    }

    if (!this.impresora.estaConectada()) {

      this.notificacion.advertencia(
        'Conecta la impresora antes de imprimir.'
      );

      return;
    }

    this.procesando.set('impresion');

    this.enviada.set(false);

    this.mensajeError.set('');

    let iniciandoEnvio = false;

    try {

      /*
       * Consultar otra vez antes de imprimir,
       * por si la venta fue anulada entretanto.
       */

      const nota = await this.consultarNota();

      this.venta.set(nota);

      if (!this.impresora.estaConectada()) {

        throw new Error(
          'La impresora se desconecto antes de imprimir.'
        );
      }

      iniciandoEnvio = true;

      await this.comprobante.imprimirComprobante(
        nota,
        true
      );

      this.enviada.set(true);

      this.notificacion.exito(
        'Copia enviada a la impresora.'
      );

    } catch (error) {

      let mensaje =
        obtenerMensajeErrorComun(
          error,
          'No se pudo imprimir la copia.'
        );

      if (iniciandoEnvio) {

        mensaje +=
          '\nVerifica el papel antes de volver a imprimir. '
          + 'No se reenviara automaticamente.';
      }

      this.mensajeError.set(mensaje);

      this.notificacion.error(mensaje);

    } finally {

      this.procesando.set(null);
    }
  }

  cerrar(): void {

    if (!this.procesando()) {
      this.referencia.close();
    }
  }
}

@Component({
  selector: 'app-copia-nota',

  standalone: true,

  imports: [
    MatIconModule
  ],

  template: `
    <button
      type="button"
      class="boton-copia"
      [disabled]="deshabilitada || !numero"
      [title]="
        deshabilitada
          ? 'Reimpresión no disponible'
          : 'Imprimir copia de la nota original'
      "
      (click)="abrir()">

      <mat-icon>print</mat-icon>

      {{ texto }}

    </button>
  `,

  styles: [`
    :host {

      display: inline-block;
      max-width: 100%;
    }

    .boton-copia {

      display: inline-flex;
      align-items: center;
      justify-content: center;

      gap: 7px;

      min-height: 38px;

      padding: 8px 13px;

      border: 1px solid #c4b5fd;
      border-radius: 10px;

      color: var(--color-primario);

      background: var(--superficie);

      font-family: var(--fuente-sistema);
      font-size: 12px;
      font-weight: 650;
    }

    .boton-copia:not(:disabled):hover {

      background: var(--color-primario-suave);
    }

    .boton-copia:disabled {

      color: #94a3b8;
      background: #e2e8f0;

      border-color: #e2e8f0;

      cursor: not-allowed;
    }

    mat-icon {

      width: 18px;
      height: 18px;

      font-size: 18px;
    }
  `]
})
export class CopiaNotaComponent {

  private readonly dialog =
    inject(MatDialog);

  @Input()
  numero = '';

  @Input()
  deshabilitada = false;

  @Input()
  texto = 'Imprimir copia';

  abrir(): void {

    if (
      !this.numero
      || this.deshabilitada
      || this.dialog.openDialogs.some(
        item => item.id === 'copia-nota'
      )
    ) {
      return;
    }

    this.dialog.open(
      DialogoCopiaNotaComponent,
      {
        id: 'copia-nota',

        data: {
          numero: this.numero
        },

        width: '540px',

        maxWidth: 'calc(100vw - 24px)',

        maxHeight: 'calc(100dvh - 30px)',

        panelClass: [
          'confirmacion-pequelandia',
          'copia-nota-panel'
        ],

        backdropClass:
          'fondo-confirmacion-pequelandia',

        ariaLabel:
          'Imprimir copia de nota de venta',

        disableClose: true,

        autoFocus: 'dialog',

        restoreFocus: true,

        closeOnNavigation: true
      }
    );
  }
}