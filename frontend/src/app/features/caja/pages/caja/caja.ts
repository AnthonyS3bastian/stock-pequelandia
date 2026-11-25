import {
  ChangeDetectorRef,
  Component,
  OnInit,
  inject
} from '@angular/core';

import {
  CommonModule
} from '@angular/common';

import {
  FormsModule
} from '@angular/forms';

import {
  HttpErrorResponse
} from '@angular/common/http';

import {
  MatButtonModule
} from '@angular/material/button';

import {
  MatFormFieldModule
} from '@angular/material/form-field';

import {
  MatIconModule
} from '@angular/material/icon';

import {
  MatInputModule
} from '@angular/material/input';

import {
  MatProgressSpinnerModule
} from '@angular/material/progress-spinner';

import {
  MatSnackBar,
  MatSnackBarModule
} from '@angular/material/snack-bar';

import {
  finalize,
  timeout
} from 'rxjs';

import {
  CajaActualResponse,
  CajaRegistro,
  HistorialCajaItem,
  MovimientoCaja,
  ResumenCaja,
  VentaCaja
} from '../../interfaces/caja.interface';

import {
  CajaService
} from '../../services/caja.service';

type TipoMovimiento =
  | 'INGRESO'
  | 'EGRESO';

@Component({
  selector: 'app-caja',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    MatButtonModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatProgressSpinnerModule,
    MatSnackBarModule
  ],
  templateUrl: './caja.html',
  styleUrl: './caja.scss'
})
export class CajaComponent
implements OnInit {

  private readonly cajaService =
    inject(CajaService);

  private readonly snackBar =
    inject(MatSnackBar);

  private readonly cdr =
    inject(ChangeDetectorRef);

  cargando = true;

  procesando = false;

  caja:
    CajaRegistro | null = null;

  resumen:
    ResumenCaja | null = null;

  movimientos:
    MovimientoCaja[] = [];

  ventas:
    VentaCaja[] = [];

  historial:
    HistorialCajaItem[] = [];

  montoInicial:
    number | null = null;

  mostrarFormularioMovimiento =
    false;

  tipoMovimiento:
    TipoMovimiento = 'EGRESO';

  conceptoMovimiento = '';

  observacionMovimiento = '';

  montoMovimiento:
    number | null = null;

  mostrarCierre =
    false;

  efectivoContado:
    number | null = null;

  ngOnInit(): void {

    this.cargarCaja();

  }

  get cajaAbierta(): boolean {

    return (
      this.caja !== null
      &&
      this.caja.estado_caja
        .toUpperCase()
        === 'ABIERTA'
    );

  }

  cargarCaja(): void {

    if (this.cargando) {

      /*
       * Permitimos la primera carga.
       * Evita duplicar consultas si
       * accidentalmente se llama dos veces.
       */
    }

    this.cargando = true;

    this.cdr.detectChanges();

    this.cajaService
      .obtenerActual()
      .pipe(
        timeout(10000),

        finalize(() => {

          this.cargando = false;

          this.actualizarVista();

        })
      )
      .subscribe({

        next: response => {

          this.aplicarRespuesta(
            response
          );

          this.actualizarVista();

          this.cargarHistorial();

        },

        error: error => {

          /*
           * Limpiamos el estado visual
           * para no mostrar datos viejos.
           */
          this.caja = null;

          this.resumen = null;

          this.movimientos = [];

          this.ventas = [];

          this.mostrarError(
            error,
            'No se pudo cargar la caja.'
          );

          this.actualizarVista();

        }

      });

  }

  abrirCaja(): void {

    if (
      this.procesando
      ||
      this.montoInicial === null
      ||
      Number(
        this.montoInicial
      ) < 0
    ) {

      this.mostrarMensaje(
        'Ingrese un monto inicial valido.',
        true
      );

      return;

    }

    this.procesando = true;

    this.actualizarVista();

    this.cajaService
      .abrir({
        monto_inicial:
          Number(
            this.montoInicial
          )
      })
      .pipe(
        timeout(10000),

        finalize(() => {

          this.procesando = false;

          this.actualizarVista();

        })
      )
      .subscribe({

        next: response => {

          this.aplicarRespuesta(
            response
          );

          this.montoInicial = null;

          this.mostrarMensaje(
            response.mensaje
          );

          this.actualizarVista();

          this.cargarHistorial();

        },

        error: error => {

          this.mostrarError(
            error,
            'No se pudo abrir la caja.'
          );

        }

      });

  }

  abrirMovimiento(
    tipo: TipoMovimiento
  ): void {

    this.tipoMovimiento =
      tipo;

    this.conceptoMovimiento = '';

    this.observacionMovimiento = '';

    this.montoMovimiento = null;

    this.mostrarFormularioMovimiento =
      true;

    this.actualizarVista();

  }

  cerrarFormularioMovimiento():
    void {

    if (this.procesando) {

      return;

    }

    this.mostrarFormularioMovimiento =
      false;

    this.actualizarVista();

  }

  registrarMovimiento(): void {

    if (!this.cajaAbierta) {

      this.mostrarMensaje(
        'No existe una caja abierta.',
        true
      );

      return;

    }

    if (
      !this.conceptoMovimiento
        .trim()
    ) {

      this.mostrarMensaje(
        'Ingrese el concepto del movimiento.',
        true
      );

      return;

    }

    if (
      this.montoMovimiento === null
      ||
      Number(
        this.montoMovimiento
      ) <= 0
    ) {

      this.mostrarMensaje(
        'Ingrese un monto mayor a cero.',
        true
      );

      return;

    }

    this.procesando = true;

    this.actualizarVista();

    this.cajaService
      .registrarMovimiento({
        tipo_movimiento:
          this.tipoMovimiento,

        concepto_movimiento:
          this.conceptoMovimiento
            .trim(),

        observacion_movimiento:
          this.observacionMovimiento
            .trim()
          || null,

        monto_movimiento:
          Number(
            this.montoMovimiento
          )
      })
      .pipe(
        timeout(10000),

        finalize(() => {

          this.procesando = false;

          this.actualizarVista();

        })
      )
      .subscribe({

        next: response => {

          this.aplicarRespuesta(
            response
          );

          this.mostrarFormularioMovimiento =
            false;

          this.mostrarMensaje(
            response.mensaje
          );

          this.actualizarVista();

        },

        error: error => {

          this.mostrarError(
            error,
            'No se pudo registrar el movimiento.'
          );

        }

      });

  }

  abrirCierre(): void {

    if (!this.cajaAbierta) {

      return;

    }

    this.efectivoContado =
      null;

    this.mostrarCierre =
      true;

    this.actualizarVista();

  }

  cancelarCierre(): void {

    if (this.procesando) {

      return;

    }

    this.mostrarCierre =
      false;

    this.actualizarVista();

  }

  cerrarCaja(): void {

    if (
      this.efectivoContado === null
      ||
      Number(
        this.efectivoContado
      ) < 0
    ) {

      this.mostrarMensaje(
        'Ingrese el efectivo contado.',
        true
      );

      return;

    }

    this.procesando = true;

    this.actualizarVista();

    this.cajaService
      .cerrar({
        efectivo_contado:
          Number(
            this.efectivoContado
          )
      })
      .pipe(
        timeout(10000),

        finalize(() => {

          this.procesando = false;

          this.actualizarVista();

        })
      )
      .subscribe({

        next: response => {

          const resumenCierre =
            response.resumen;

          let mensaje =
            'Caja cerrada correctamente.';

          if (resumenCierre) {

            if (
              resumenCierre
                .resultado_cierre
              === 'CUADRADA'
            ) {

              mensaje +=
                ' La caja quedo cuadrada.';

            } else if (
              resumenCierre
                .resultado_cierre
              === 'SOBRANTE'
            ) {

              mensaje +=
                ` Sobrante: ${this.formatearMoneda(
                  Math.abs(
                    Number(
                      resumenCierre
                        .diferencia
                      ?? 0
                    )
                  )
                )}.`;

            } else if (
              resumenCierre
                .resultado_cierre
              === 'FALTANTE'
            ) {

              mensaje +=
                ` Faltante: ${this.formatearMoneda(
                  Math.abs(
                    Number(
                      resumenCierre
                        .diferencia
                      ?? 0
                    )
                  )
                )}.`;

            }

          }

          this.mostrarCierre =
            false;

          this.efectivoContado =
            null;

          this.mostrarMensaje(
            mensaje
          );

          this.actualizarVista();

          this.cargarCaja();

        },

        error: error => {

          this.mostrarError(
            error,
            'No se pudo cerrar la caja.'
          );

        }

      });

  }

  cargarHistorial(): void {

    this.cajaService
      .obtenerHistorial(20)
      .pipe(
        timeout(10000)
      )
      .subscribe({

        next: response => {

          this.historial =
            response.historial
            ?? [];

          this.actualizarVista();

        },

        error: () => {

          /*
           * Si falla el historial,
           * Caja actual sigue funcionando.
           */
          this.historial = [];

          this.actualizarVista();

        }

      });

  }

  formatearMoneda(
    valor:
      number
      | string
      | null
      | undefined
  ): string {

    return new Intl.NumberFormat(
      'es-PE',
      {
        style: 'currency',
        currency: 'PEN',
        minimumFractionDigits: 2
      }
    ).format(
      Number(
        valor ?? 0
      )
    );

  }

  formatearFechaHora(
    fecha:
      string
      | null
      | undefined
  ): string {

    if (!fecha) {

      return '-';

    }

    const valor =
      new Date(fecha);

    if (
      Number.isNaN(
        valor.getTime()
      )
    ) {

      return fecha;

    }

    return new Intl.DateTimeFormat(
      'es-PE',
      {
        dateStyle:
          'short',

        timeStyle:
          'short',

        timeZone:
          'America/Lima'
      }
    ).format(
      valor
    );

  }

  nombreUsuarioCaja(
    caja: CajaRegistro
  ): string {

    const usuario =
      caja.usuario_apertura;

    if (!usuario) {

      return 'Usuario';

    }

    const personal =
      usuario.personal;

    const nombre =
      [
        personal
          ?.nombre_personal,

        personal
          ?.apellido_personal
      ]
        .filter(Boolean)
        .join(' ')
        .trim();

    return (
      nombre
      ||
      usuario.nombre_usuario
      ||
      'Usuario'
    );

  }

  claseResultado(
    resultado:
      string
      | null
      | undefined
  ): string {

    const estado =
      String(
        resultado ?? ''
      ).toUpperCase();

    if (
      estado === 'CUADRADA'
    ) {

      return 'cuadrada';

    }

    if (
      estado === 'SOBRANTE'
    ) {

      return 'sobrante';

    }

    if (
      estado === 'FALTANTE'
    ) {

      return 'faltante';

    }

    return '';

  }

  calcularDiferenciaPrevia():
    number {

    if (
      this.efectivoContado === null
      ||
      !this.resumen
    ) {

      return 0;

    }

    return Number(
      (
        Number(
          this.efectivoContado
        )
        -
        Number(
          this.resumen
            .efectivo_esperado
          ?? 0
        )
      ).toFixed(2)
    );

  }

  textoDiferenciaPrevia():
    string {

    if (
      this.efectivoContado === null
    ) {

      return 'Pendiente de conteo';

    }

    const diferencia =
      this.calcularDiferenciaPrevia();

    if (
      Math.abs(
        diferencia
      ) < 0.01
    ) {

      return 'Caja cuadrada';

    }

    if (
      diferencia > 0
    ) {

      return `Sobrante ${this.formatearMoneda(
        diferencia
      )}`;

    }

    return `Faltante ${this.formatearMoneda(
      Math.abs(
        diferencia
      )
    )}`;

  }

  private aplicarRespuesta(
    response: CajaActualResponse
  ): void {

    this.caja =
      response.caja;

    this.resumen =
      response.resumen;

    this.movimientos =
      response.movimientos
      ?? [];

    this.ventas =
      response.ventas
      ?? [];

  }

  private actualizarVista(): void {

    try {

      this.cdr.detectChanges();

    } catch {

      /*
       * El componente puede haber sido
       * destruido mientras terminaba
       * una petición HTTP.
       */

    }

  }

  private mostrarError(
    error: unknown,
    mensajePredeterminado: string
  ): void {

    let mensaje =
      mensajePredeterminado;

    /*
     * Error HTTP normal.
     */
    if (
      error instanceof
        HttpErrorResponse
    ) {

      const mensajeBackend =
        error.error?.mensaje;

      if (
        typeof mensajeBackend
          === 'string'
        &&
        mensajeBackend.trim()
      ) {

        mensaje =
          mensajeBackend;

      }

      const errores =
        error.error?.errors
        ??
        error.error?.errores;

      if (
        errores
        &&
        typeof errores ===
          'object'
      ) {

        const primerValor =
          Object.values(
            errores
          )[0];

        if (
          Array.isArray(
            primerValor
          )
          &&
          primerValor.length > 0
        ) {

          mensaje =
            String(
              primerValor[0]
            );

        }

      }

      if (
        error.status === 0
      ) {

        mensaje =
          'No se pudo conectar con Laravel. Verifique que el backend este encendido.';

      }

      if (
        error.status === 401
      ) {

        mensaje =
          'La sesion ha vencido. Cierre sesion e ingrese nuevamente.';

      }

      if (
        error.status === 403
      ) {

        mensaje =
          'No tiene permiso para utilizar Caja.';

      }

    } else {

      /*
       * Por ejemplo un TimeoutError.
       */
      const nombreError =
        (
          error as {
            name?: string;
          }
        )?.name;

      if (
        nombreError
        === 'TimeoutError'
      ) {

        mensaje =
          'Laravel esta tardando demasiado en responder. Revise que php artisan serve siga ejecutandose.';

      }

    }

    this.mostrarMensaje(
      mensaje,
      true
    );

  }

  private mostrarMensaje(
    mensaje: string,
    esError = false
  ): void {

    this.snackBar.open(
      mensaje,
      'Cerrar',
      {
        duration:
          6000,

        horizontalPosition:
          'right',

        verticalPosition:
          'bottom',

        panelClass: [
          esError
            ? 'notificacion-error'
            : 'notificacion-exito'
        ]
      }
    );

  }

}