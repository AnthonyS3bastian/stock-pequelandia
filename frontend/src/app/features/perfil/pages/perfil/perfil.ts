import { aplicarErroresFormulario, mensajeCampo } from '../../../../core/utils/validaciones';

import { EstadoVistaComponent } from '../../../../shared/components/estado-vista/estado-vista';

import { obtenerMensajeErrorComun } from '../../../../core/utils/errores';

import { NotificacionService } from '../../../../core/services/notificacion.service';

import {
  CommonModule
} from '@angular/common';

import {
  Component,
  inject,
  signal
} from '@angular/core';

import {
  FormBuilder,
  ReactiveFormsModule,
  Validators
} from '@angular/forms';

import {
  HttpErrorResponse
} from '@angular/common/http';

import {
  MatButtonModule
} from '@angular/material/button';

import {
  MatIconModule
} from '@angular/material/icon';

import {
  MatSnackBarModule
} from '@angular/material/snack-bar';

import {
  AuthService
} from '../../../../core/services/auth.service';

import {
  CambiarPasswordRequest,
  Usuario
} from '../../../../core/interfaces/usuario.interface';

@Component({
  selector: 'app-perfil',
  standalone: true,
  imports: [
    EstadoVistaComponent,
    CommonModule,
    ReactiveFormsModule,
    MatButtonModule,
    MatIconModule,
    MatSnackBarModule
  ],
  templateUrl: './perfil.html',
  styleUrl: './perfil.scss'
})
export class PerfilComponent {

  private readonly fb =
    inject(FormBuilder);

  private readonly authService =
    inject(AuthService);

  private readonly snackBar =
    inject(NotificacionService);

  readonly perfil =
    signal<Usuario | null>(
      this.authService.getUsuario()
    );

  readonly cargando =
    signal(true);

  readonly guardando =
    signal(false);

  readonly mostrarActual =
    signal(false);

  readonly mostrarNueva =
    signal(false);

  readonly mostrarConfirmacion =
    signal(false);

  readonly mensajeCampo = mensajeCampo;

  readonly formulario =
    this.fb.nonNullable.group({
      password_actual: [
        '',
        [
          Validators.required
        ]
      ],
      password: [
        '',
        [
          Validators.required,
          Validators.minLength(8),
          Validators.maxLength(100)
        ]
      ],
      password_confirmation: [
        '',
        [
          Validators.required
        ]
      ]
    });

  constructor() {
    this.cargarPerfil();
  }

  alternarPasswordActual(): void {

    this.mostrarActual.update(
      valor => !valor
    );

  }

  alternarPasswordNueva(): void {

    this.mostrarNueva.update(
      valor => !valor
    );

  }

  alternarConfirmacion(): void {

    this.mostrarConfirmacion.update(
      valor => !valor
    );

  }

  cambiarPassword(): void {

    if (this.guardando()) {
      return;
    }

    const confirmacion =
      this.formulario.controls.password_confirmation;

    if (confirmacion.hasError('noCoincide')) {

      confirmacion.updateValueAndValidity();
    }

    const nueva =
      this.formulario.controls.password;

    if (nueva.hasError('mismaPassword')) {

      nueva.updateValueAndValidity();
    }

    if (this.formulario.invalid) {

      this.formulario.markAllAsTouched();

      return;

    }

    const valores =
      this.formulario.getRawValue();

    if (
      valores.password !==
      valores.password_confirmation
    ) {

      this.formulario.controls
        .password_confirmation
        .setErrors({
          noCoincide: true
        });

      this.formulario.controls
        .password_confirmation
        .markAsTouched();

      return;

    }

    if (valores.password === valores.password_actual) {

      this.formulario.controls.password.setErrors({

        mismaPassword: true
      });

      this.formulario.controls.password.markAsTouched();

      return;
    }

    const datos:
      CambiarPasswordRequest =
        valores;

    this.guardando.set(true);

    this.authService
      .cambiarPassword(datos)
      .subscribe({
        next: response => {

          this.guardando.set(false);

          this.formulario.reset();

          this.mostrarMensaje(
            response.mensaje
          );

        },
        error: error => {

          aplicarErroresFormulario(
            this.formulario,
            error
          );

          this.guardando.set(false);

          this.mostrarMensaje(
            this.obtenerMensajeError(
              error
            ),
            true
          );

        }
      });

  }

  nombreCompleto(): string {

    const usuario =
      this.perfil();

    if (!usuario?.personal) {

      return (
        usuario?.nombre_usuario
        ?? 'Usuario'
      );

    }

    return (
      `${usuario.personal.nombre_personal} `
      + `${usuario.personal.apellido_personal}`
    );

  }

  rolFormateado(): string {

    if (
      this.perfil()?.rol_usuario
      === 'ADMINISTRADOR'
    ) {

      return 'Administrador';

    }

    return 'Vendedor';

  }

  iniciales(): string {

    const partes =
      this.nombreCompleto()
        .trim()
        .split(/\s+/)
        .filter(Boolean);

    if (partes.length >= 2) {

      return (
        `${partes[0][0]}`
        + `${partes[1][0]}`
      ).toUpperCase();

    }

    return this.nombreCompleto()
      .substring(0, 2)
      .toUpperCase();

  }

  readonly errorCargaPerfil = signal('');

  cargarPerfil(): void {

    this.errorCargaPerfil.set('');

    this.cargando.set(true);

    this.authService
      .obtenerPerfil()
      .subscribe({
        next: response => {

          this.perfil.set(
            response.perfil
          );

          this.cargando.set(false);

        },
        error: error => {

          this.cargando.set(false);

          this.errorCargaPerfil.set(
            obtenerMensajeErrorComun(
              error,
              ''
            )
          );
        }
      });

  }

  private mostrarMensaje(
    mensaje: string,
    esError = false
  ): void {

    this.snackBar.open(
      mensaje,
      'Cerrar',
      {
        duration: 5000,
        horizontalPosition:
          'end',
        verticalPosition:
          'top',
        panelClass:
          esError
            ? ['snackbar-error']
            : ['snackbar-exito']
      }
    );

  }

  private obtenerMensajeError(
    error: HttpErrorResponse
  ): string {

    return obtenerMensajeErrorComun(error, 'No se pudo actualizar o consultar el perfil.');

  }

}