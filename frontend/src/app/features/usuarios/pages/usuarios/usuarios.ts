import { textoObligatorio } from '../../../../core/utils/validaciones';

import { aplicarErroresFormulario, mensajeCampo } from '../../../../core/utils/validaciones';

import { EstadoVistaComponent } from '../../../../shared/components/estado-vista/estado-vista';

import {
  ConfirmacionService
} from '../../../../core/services/confirmacion.service';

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
  Usuario
} from '../../../../core/interfaces/usuario.interface';

import {
  CrearEmpleadoRequest
} from '../../interfaces/usuario-gestion.interface';

import {
  UsuarioService
} from '../../services/usuario.service';

@Component({
  selector: 'app-usuarios',
  standalone: true,
  imports: [
    EstadoVistaComponent,
    CommonModule,
    ReactiveFormsModule,
    MatButtonModule,
    MatIconModule,
    MatSnackBarModule
  ],
  templateUrl: './usuarios.html',
  styleUrl: './usuarios.scss'
})
export class UsuariosComponent {

  private readonly fb =
    inject(FormBuilder);

  private readonly usuarioService =
    inject(UsuarioService);

  private readonly confirmacion =
    inject(ConfirmacionService);

  private readonly snackBar =
    inject(NotificacionService);

  readonly usuarios =
    signal<Usuario[]>([]);

  readonly cargando =
    signal(true);

  readonly guardando =
    signal(false);

  readonly mostrarFormulario =
    signal(false);

  readonly procesandoId =
    signal<number | null>(null);

  readonly mensajeCampo = mensajeCampo;

  readonly formulario =
    this.fb.nonNullable.group({
      dni_personal: [
        '',
        [
          Validators.required,
          Validators.pattern(/^\d{8}$/)
        ]
      ],

      nombre_personal: [
        '',
        [
          textoObligatorio,
          Validators.maxLength(50)
        ]
      ],

      apellido_personal: [
        '',
        [
          textoObligatorio,
          Validators.maxLength(50)
        ]
      ],

      tel_personal: [
        '',
        [
          Validators.pattern(/^9\d{8}$/)
        ]
      ],

      nombre_usuario: [
        '',
        [
          Validators.required,
          Validators.minLength(3),
          Validators.maxLength(50),
          Validators.pattern(
            /^[a-zA-Z0-9_-]+$/
          )
        ]
      ]
    });

  constructor() {
    this.cargarUsuarios();
  }

  abrirFormulario(): void {

    this.formulario.reset();

    this.mostrarFormulario.set(true);

  }

  cerrarFormulario(): void {

    if (this.guardando()) {
      return;
    }

    this.formulario.reset();

    this.mostrarFormulario.set(false);

  }

  crearEmpleado(): void {

    if (this.guardando()) {
      return;
    }

    if (this.formulario.invalid) {

      this.formulario.markAllAsTouched();

      return;

    }

    this.guardando.set(true);

    const valores =
      this.formulario.getRawValue();

    const datos: CrearEmpleadoRequest = {
      ...valores,

      dni_personal:
        valores.dni_personal.trim(),

      nombre_personal:
        valores.nombre_personal.trim(),

      apellido_personal:
        valores.apellido_personal.trim(),

      tel_personal:
        valores.tel_personal.trim() || null,

      nombre_usuario:
        valores.nombre_usuario.trim()
    };

    this.usuarioService
      .crear(datos)
      .subscribe({
        next: response => {

          this.guardando.set(false);

          this.mostrarFormulario.set(false);

          this.formulario.reset();

          this.mostrarMensaje(
            response.mensaje
          );

          this.cargarUsuarios();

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

  async cambiarEstado(
    usuario: Usuario
  ): Promise<void> {

    if (this.procesandoId() !== null) {
      return;
    }

    if (
      usuario.rol_usuario !==
      'EMPLEADO'
    ) {
      return;
    }

    const accion =
      usuario.estado_usuario
        ? 'desactivar'
        : 'activar';

    const desactivar = usuario.estado_usuario;

    const confirmado =
      await this.confirmacion.confirmar({

        titulo: desactivar
          ? 'Desactivar usuario'
          : 'Activar usuario',

        descripcion:
          `¿Deseas ${accion} la cuenta de `
          + `${this.nombreCompleto(usuario)}?`,

        aviso: desactivar
          ? 'El usuario perderá el acceso al sistema. Su historial se conservará.'
          : 'El usuario podrá volver a iniciar sesión.',

        textoConfirmar: desactivar
          ? 'Desactivar'
          : 'Activar',

        tipo: desactivar
          ? 'advertencia'
          : 'normal',

        icono: desactivar
          ? 'person_off'
          : 'person'
      });

    if (
      !confirmado
      || this.procesandoId() !== null
    ) {
      return;
    }

    this.procesandoId.set(
      usuario.id_usuario
    );

    this.usuarioService
      .cambiarEstado(
        usuario.id_usuario
      )
      .subscribe({
        next: response => {

          this.procesandoId.set(null);

          this.mostrarMensaje(
            response.mensaje
          );

          this.reemplazarUsuario(
            response.usuario
          );

        },

        error: error => {

          this.procesandoId.set(null);

          this.mostrarMensaje(
            this.obtenerMensajeError(
              error
            ),
            true
          );

        }
      });

  }

  async restablecerPassword(
    usuario: Usuario
  ): Promise<void> {

    if (this.procesandoId() !== null) {
      return;
    }

    if (
      usuario.rol_usuario !==
      'EMPLEADO'
    ) {
      return;
    }

    const confirmado =
      await this.confirmacion.confirmar({

        titulo: 'Restablecer contraseña',

        descripcion:
          '¿Deseas restablecer la contraseña de '
          + `${this.nombreCompleto(usuario)}?`,

        aviso:
          'La contraseña volverá a ser el DNI del usuario. '
          + 'Se recomienda cambiarla después de iniciar sesión.',

        textoConfirmar: 'Restablecer',

        tipo: 'advertencia',

        icono: 'lock_reset'
      });

    if (
      !confirmado
      || this.procesandoId() !== null
    ) {
      return;
    }

    this.procesandoId.set(
      usuario.id_usuario
    );

    this.usuarioService
      .restablecerPassword(
        usuario.id_usuario
      )
      .subscribe({
        next: response => {

          this.procesandoId.set(null);

          this.mostrarMensaje(
            response.mensaje
          );

        },

        error: error => {

          this.procesandoId.set(null);

          this.mostrarMensaje(
            this.obtenerMensajeError(
              error
            ),
            true
          );

        }
      });

  }

  nombreCompleto(
    usuario: Usuario
  ): string {

    if (!usuario.personal) {
      return usuario.nombre_usuario;
    }

    return `${usuario.personal.nombre_personal} ${usuario.personal.apellido_personal}`;

  }

  readonly errorCargaUsuarios = signal('');

  cargarUsuarios(): void {

    this.errorCargaUsuarios.set('');

    this.cargando.set(true);

    this.usuarioService
      .listar()
      .subscribe({
        next: response => {

          this.usuarios.set(
            response.usuarios
          );

          this.cargando.set(false);

        },

        error: error => {

          this.cargando.set(false);

          this.errorCargaUsuarios.set(
            obtenerMensajeErrorComun(
              error,
              'No se pudieron consultar los usuarios.'
            )
          );
        }
      });

  }

  private reemplazarUsuario(
    usuarioActualizado: Usuario
  ): void {

    this.usuarios.update(
      usuarios =>
        usuarios.map(
          usuario =>
            usuario.id_usuario ===
            usuarioActualizado.id_usuario
              ? usuarioActualizado
              : usuario
        )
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
        duration: 5000,
        horizontalPosition: 'end',
        verticalPosition: 'top',

        panelClass: esError
          ? ['snackbar-error']
          : ['snackbar-exito']
      }
    );

  }

  private obtenerMensajeError(
    error: HttpErrorResponse
  ): string {

    return obtenerMensajeErrorComun(error, 'No se pudo completar la operación.');

  }

}