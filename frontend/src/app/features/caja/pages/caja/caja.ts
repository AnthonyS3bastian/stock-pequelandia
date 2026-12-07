import { mensajeImporte, MAXIMO_CAJA } from '../../../../core/utils/validaciones';

import { obtenerMensajeErrorComun } from '../../../../core/utils/errores';

import { EstadoVistaComponent } from '../../../../shared/components/estado-vista/estado-vista';

import { CopiaNotaComponent } from '../../../../shared/components/copia-nota/copia-nota';

import { NotificacionService } from '../../../../core/services/notificacion.service';

import {
  ChangeDetectorRef,
  Component,
  OnInit,
  inject
} from '@angular/core';

import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';

import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';

import {
  MatSnackBarModule
} from '@angular/material/snack-bar';

import { finalize, timeout } from 'rxjs';

import {
  CajaActualResponse,
  CajaRegistro,
  HistorialCajaItem,
  MovimientoCaja,
  ResumenCaja,
  VentaCaja
} from '../../interfaces/caja.interface';

import { CajaService } from '../../services/caja.service';

import { AuthService } from '../../../../core/services/auth.service';

type TipoMovimiento = 'INGRESO' | 'EGRESO';

@Component({
  selector: 'app-caja',
  standalone: true,
  imports: [
    EstadoVistaComponent,
    CopiaNotaComponent,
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
export class CajaComponent implements OnInit {

  private readonly cajaService = inject(CajaService);
  private readonly authService = inject(AuthService);
  private readonly snackBar = inject(NotificacionService);
  private readonly cdr = inject(ChangeDetectorRef);

  cargando = true;
  procesando = false;
  errorCarga = false;

  mensajeErrorCarga = '';

  cargandoHistorial = false;

  errorHistorial = '';

  turnoOcupado = false;
  jornadaPendiente = false;
  responsableTurno = '';

  caja: CajaRegistro | null = null;
  resumen: ResumenCaja | null = null;

  movimientos: MovimientoCaja[] = [];
  ventas: VentaCaja[] = [];
  historial: HistorialCajaItem[] = [];

  montoInicial: number | null = null;

  mensajeMontoCaja(
    valor: number | null,
    minimo = 0
  ): string {

    return valor === null
      ? ''
      : mensajeImporte(valor, minimo, MAXIMO_CAJA);
  }

  mostrarFormularioMovimiento = false;

  tipoMovimiento: TipoMovimiento = 'EGRESO';

  conceptoMovimiento = '';
  observacionMovimiento = '';
  montoMovimiento: number | null = null;

  mostrarCierre = false;

  efectivoContado: number | null = null;
  motivoCierre = '';

  ngOnInit(): void {
    this.cargarCaja();
  }

  get esAdministrador(): boolean {
    return this.authService.esAdministrador();
  }

  get cajaAbierta(): boolean {

    return (
      this.caja !== null &&
      this.caja.estado_caja.toUpperCase() === 'ABIERTA'
    );
  }

  get esResponsable(): boolean {

    const usuario = this.authService.getUsuario();

    return Boolean(
      usuario &&
      this.caja &&
      Number(usuario.id_usuario) ===
        Number(this.caja.id_usuario_apertura)
    );
  }

  get cierreExcepcional(): boolean {

    return (
      this.cajaAbierta &&
      this.esAdministrador &&
      !this.esResponsable
    );
  }

  get puedeCerrar(): boolean {

    return (
      this.cajaAbierta &&
      !this.turnoOcupado &&
      (this.esResponsable || this.esAdministrador)
    );
  }

  get puedeRegistrarIngreso(): boolean {

    return (
      this.cajaAbierta &&
      !this.turnoOcupado &&
      !this.jornadaPendiente &&
      (this.esAdministrador || this.esResponsable)
    );
  }

  get puedeRegistrarEgreso(): boolean {

    return (
      this.cajaAbierta &&
      !this.turnoOcupado &&
      !this.jornadaPendiente &&
      (this.esAdministrador || this.esResponsable)
    );
  }

  get puedeRegistrarMovimiento(): boolean {

    return this.tipoMovimiento === 'INGRESO'
      ? this.puedeRegistrarIngreso
      : this.puedeRegistrarEgreso;
  }

  get puedeAbrir(): boolean {

    return (
      !this.cargando &&
      !this.errorCarga &&
      !this.turnoOcupado &&
      !this.cajaAbierta
    );
  }

  cargarCaja(): void {

    this.cargando = true;
    this.errorCarga = false;

    this.actualizarVista();

    this.cajaService.obtenerActual()
      .pipe(
        timeout(10000),

        finalize(() => {
          this.cargando = false;
          this.actualizarVista();
        })
      )
      .subscribe({

        next: response => {

          this.aplicarRespuesta(response);

          this.cargarHistorial();

          this.actualizarVista();
        },

        error: error => {

          this.errorCarga = true;

          this.mensajeErrorCarga =
            obtenerMensajeErrorComun(
              error,
              ''
            );

          this.caja = null;
          this.resumen = null;
          this.movimientos = [];
          this.ventas = [];
          this.historial = [];

          this.turnoOcupado = false;
          this.jornadaPendiente = false;

          this.mostrarError(
            error,
            'No se pudo cargar la caja.'
          );
        }
      });
  }

  abrirCaja(): void {

    if (this.procesando || !this.puedeAbrir) {
      return;
    }

    if (
      mensajeImporte(
        this.montoInicial,
        0,
        MAXIMO_CAJA
      )
    ) {

      this.mostrarMensaje(
        mensajeImporte(
          this.montoInicial,
          0,
          MAXIMO_CAJA
        ),
        true
      );

      return;
    }

    this.procesando = true;

    this.cajaService.abrir({
      monto_inicial: Number(this.montoInicial)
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

          this.aplicarRespuesta(response);

          this.montoInicial = null;

          this.mostrarMensaje(response.mensaje);

          this.cargarHistorial();
        },

        error: error => {

          this.mostrarError(
            error,
            'No se pudo abrir la caja.'
          );

          this.cargarCaja();
        }
      });
  }

  abrirMovimiento(tipo: TipoMovimiento): void {

    const permitido = tipo === 'INGRESO'
      ? this.puedeRegistrarIngreso
      : this.puedeRegistrarEgreso;

    if (!permitido) {
      return;
    }

    this.tipoMovimiento = tipo;
    this.conceptoMovimiento = '';
    this.observacionMovimiento = '';
    this.montoMovimiento = null;

    this.mostrarFormularioMovimiento = true;
  }

  cerrarFormularioMovimiento(): void {

    if (!this.procesando) {
      this.mostrarFormularioMovimiento = false;
    }
  }

  registrarMovimiento(): void {

    if (
      this.procesando ||
      !this.puedeRegistrarMovimiento
    ) {
      return;
    }

    if (!this.conceptoMovimiento.trim()) {

      this.mostrarMensaje(
        'Ingrese el concepto del movimiento.',
        true
      );

      return;
    }

    if (
      mensajeImporte(
        this.montoMovimiento,
        0.01,
        MAXIMO_CAJA
      )
    ) {

      this.mostrarMensaje(
        mensajeImporte(
          this.montoMovimiento,
          0.01,
          MAXIMO_CAJA
        ),
        true
      );

      return;
    }

    if (
      this.tipoMovimiento === 'EGRESO' &&
      this.resumen &&
      Math.round(Number(this.montoMovimiento) * 100) >
      Math.round(Number(this.resumen.efectivo_esperado) * 100)
    ) {

      const disponible = Math.max(
        0,
        Number(this.resumen.efectivo_esperado)
      );

      this.mostrarMensaje(
        `Efectivo insuficiente. Disponible: ${this.formatearMoneda(disponible)}.`,
        true
      );

      return;
    }

    this.procesando = true;

    this.cajaService.registrarMovimiento({

      tipo_movimiento: this.tipoMovimiento,

      concepto_movimiento:
        this.conceptoMovimiento.trim(),

      observacion_movimiento:
        this.observacionMovimiento.trim() || null,

      monto_movimiento:
        Number(this.montoMovimiento)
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

          this.aplicarRespuesta(response);

          this.mostrarFormularioMovimiento = false;

          this.mostrarMensaje(response.mensaje);

          this.cargarHistorial();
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

    if (!this.puedeCerrar) {
      return;
    }

    this.efectivoContado = null;
    this.motivoCierre = '';

    this.mostrarCierre = true;
  }

  cancelarCierre(): void {

    if (!this.procesando) {
      this.mostrarCierre = false;
    }
  }

  cerrarCaja(): void {

    if (
      this.procesando ||
      !this.puedeCerrar
    ) {
      return;
    }

    if (
      mensajeImporte(
        this.efectivoContado,
        0,
        MAXIMO_CAJA
      )
    ) {

      this.mostrarMensaje(
        mensajeImporte(
          this.efectivoContado,
          0,
          MAXIMO_CAJA
        ),
        true
      );

      return;
    }

    if (
      this.cierreExcepcional &&
      !this.motivoCierre.trim()
    ) {

      this.mostrarMensaje(
        'Ingrese el motivo del cierre excepcional.',
        true
      );

      return;
    }

    this.procesando = true;

    this.cajaService.cerrar({

      efectivo_contado:
        Number(this.efectivoContado),

      motivo_cierre:
        this.motivoCierre.trim() || null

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

          const resumen = response.resumen;

          let mensaje =
            'Caja cerrada correctamente.';

          if (resumen) {

            switch (resumen.resultado_cierre) {

              case 'CUADRADA':

                mensaje +=
                  ' La caja quedo cuadrada.';

                break;

              case 'SOBRANTE':

                mensaje +=
                  ` Sobrante: ${this.formatearMoneda(
                    Math.abs(Number(resumen.diferencia ?? 0))
                  )}.`;

                break;

              case 'FALTANTE':

                mensaje +=
                  ` Faltante: ${this.formatearMoneda(
                    Math.abs(Number(resumen.diferencia ?? 0))
                  )}.`;

                break;
            }
          }

          this.mostrarCierre = false;

          this.efectivoContado = null;
          this.motivoCierre = '';

          this.mostrarMensaje(mensaje);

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

    /*
     * El vendedor no consulta el endpoint
     * administrativo de historial.
     */

    if (!this.esAdministrador) {

      this.historial = [];
      return;
    }

    if (this.cargandoHistorial) {
      return;
    }

    this.cargandoHistorial = true;

    this.errorHistorial = '';

    this.actualizarVista();

    this.cajaService.obtenerHistorial(20)
      .pipe(
        timeout(10000),
        finalize(() => {
          this.cargandoHistorial = false;
          this.actualizarVista();
        })
      )
      .subscribe({

        next: response => {

          this.historial =
            response.historial ?? [];

          this.actualizarVista();
        },

        error: error => {

          this.historial = [];

          this.errorHistorial =
            obtenerMensajeErrorComun(
              error,
              ''
            );

          this.actualizarVista();
        }
      });
  }

  formatearMoneda(
    valor: number | string | null | undefined
  ): string {

    return new Intl.NumberFormat('es-PE', {
      style: 'currency',
      currency: 'PEN',
      minimumFractionDigits: 2
    }).format(Number(valor ?? 0));
  }

  formatearFechaHora(
    fecha: string | null | undefined
  ): string {

    if (!fecha) {
      return '-';
    }

    const valor = new Date(fecha);

    if (Number.isNaN(valor.getTime())) {
      return fecha;
    }

    return new Intl.DateTimeFormat('es-PE', {
      dateStyle: 'short',
      timeStyle: 'short',
      timeZone: 'America/Lima'
    }).format(valor);
  }

  nombreUsuarioCaja(
    caja: CajaRegistro
  ): string {

    const usuario = caja.usuario_apertura;

    if (!usuario) {
      return 'Usuario';
    }

    const nombre = [
      usuario.personal?.nombre_personal,
      usuario.personal?.apellido_personal
    ]
      .filter(Boolean)
      .join(' ')
      .trim();

    return (
      nombre ||
      usuario.nombre_usuario ||
      'Usuario'
    );
  }

  claseResultado(
    resultado: string | null | undefined
  ): string {

    const estado =
      String(resultado ?? '').toUpperCase();

    switch (estado) {

      case 'CUADRADA':
        return 'cuadrada';

      case 'SOBRANTE':
        return 'sobrante';

      case 'FALTANTE':
        return 'faltante';

      default:
        return '';
    }
  }

  calcularDiferenciaPrevia(): number {

    if (
      this.efectivoContado === null ||
      !this.resumen
    ) {
      return 0;
    }

    return Number(
      (
        Number(this.efectivoContado) -
        Number(this.resumen.efectivo_esperado)
      ).toFixed(2)
    );
  }

  textoDiferenciaPrevia(): string {

    if (this.efectivoContado === null) {
      return 'Pendiente de conteo';
    }

    const diferencia =
      this.calcularDiferenciaPrevia();

    if (Math.abs(diferencia) < 0.01) {
      return 'Caja cuadrada';
    }

    if (diferencia > 0) {

      return `Sobrante ${this.formatearMoneda(
        diferencia
      )}`;
    }

    return `Faltante ${this.formatearMoneda(
      Math.abs(diferencia)
    )}`;
  }

  private aplicarRespuesta(
    response: CajaActualResponse
  ): void {

    this.turnoOcupado =
      response.turno_ocupado ?? false;

    this.jornadaPendiente =
      response.jornada_pendiente ?? false;

    this.responsableTurno =
      response.responsable_turno ?? '';

    this.caja = response.caja;
    this.resumen = response.resumen;

    this.movimientos =
      response.movimientos ?? [];

    this.ventas =
      response.ventas ?? [];

    this.actualizarVista();
  }

  private actualizarVista(): void {

    try {

      this.cdr.detectChanges();

    } catch {
      // El componente puede haber sido destruido.
    }
  }

  private mostrarError(
    error: unknown,
    mensajePredeterminado: string
  ): void {

    this.mostrarMensaje(

      obtenerMensajeErrorComun(
        error,
        mensajePredeterminado
      ),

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
        duration: 6000,
        horizontalPosition: 'right',
        verticalPosition: 'bottom',

        panelClass: [
          esError
            ? 'notificacion-error'
            : 'notificacion-exito'
        ]
      }
    );
  }
}