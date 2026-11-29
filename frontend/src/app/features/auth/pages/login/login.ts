import { textoObligatorio } from '../../../../core/utils/validaciones';

import { CommonModule } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';

import { AuthService } from '../../../../core/services/auth.service';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    MatIconModule
  ],
  templateUrl: './login.html',
  styleUrl: './login.scss'
})
export class Login {

  private fb = inject(FormBuilder);
  private router = inject(Router);
  private authService = inject(AuthService);

  ocultarPassword = signal(true);
  cargando = signal(false);

  errorLogin = signal('');

  loginForm = this.fb.nonNullable.group({

    nombre_usuario: [
      '',
      [
        textoObligatorio,
        Validators.minLength(3),
        Validators.maxLength(50)
      ]
    ],

    password: [
      '',
      [
        Validators.required,
        Validators.minLength(6),
        Validators.maxLength(100)
      ]
    ]

  });

  cambiarVisibilidad(): void {

    this.ocultarPassword.update(valor => !valor);

  }

  iniciarSesion(): void {

    if (this.cargando()) {
      return;
    }

    this.errorLogin.set('');

    if (this.loginForm.invalid) {

      this.loginForm.markAllAsTouched();

      return;

    }

    this.cargando.set(true);

    const datos = this.loginForm.getRawValue();

    this.authService.login({

      ...datos,

      nombre_usuario: datos.nombre_usuario.trim()

    }).subscribe({

      next: () => {



        this.cargando.set(false);

        this.router.navigate(['/dashboard']);

      },

      error: (error) => {

        this.cargando.set(false);

        this.errorLogin.set(
          error.error?.mensaje
          ?? 'No se pudo iniciar sesión. Inténtalo nuevamente.'
        );

      }

    });

  }

  get usuario() {

    return this.loginForm.controls.nombre_usuario;

  }

  get password() {

    return this.loginForm.controls.password;

  }

}
