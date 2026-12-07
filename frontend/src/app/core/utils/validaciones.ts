import {
  AbstractControl,
  ValidationErrors,
  ValidatorFn
} from '@angular/forms';

import {
  HttpErrorResponse
} from '@angular/common/http';

import {
  obtenerErroresValidacion
} from './errores';

export const MAXIMO_IMPORTE =
  9999999999.99;

export const MAXIMO_CAJA =
  999999.99;

export const textoObligatorio: ValidatorFn =
  (control: AbstractControl): ValidationErrors | null => {

    return typeof control.value === 'string'
      && control.value.trim().length > 0

      ? null

      : { required: true };
  };

export function mensajeImporte(
  valor: unknown,
  minimo = 0.01,
  maximo = MAXIMO_IMPORTE
): string {

  if (
    valor === null
    || valor === undefined
    || valor === ''
  ) {

    return 'Ingresa un importe.';
  }

  if (
    typeof valor !== 'number'
    || !Number.isFinite(valor)
  ) {

    return 'Ingresa un importe válido.';
  }

  if (valor < minimo) {

    return minimo === 0
      ? 'El importe no puede ser negativo.'
      : 'El importe debe ser mayor que cero.';
  }

  if (valor > maximo) {

    return `El importe máximo permitido es S/ ${
      maximo.toFixed(2)
    }.`;
  }

  if (!/^\d+(\.\d{1,2})?$/.test(String(valor))) {

    return 'Ingresa un importe con máximo dos decimales.';
  }

  return '';
}

export function importe(
  minimo = 0.01,
  maximo = MAXIMO_IMPORTE
): ValidatorFn {

  return control => {

    if (
      control.value === null
      || control.value === undefined
      || control.value === ''
    ) {

      return null;
    }

    const mensaje = mensajeImporte(
      control.value,
      minimo,
      maximo
    );

    return mensaje
      ? { importe: mensaje }
      : null;
  };
}

export const fechaValida: ValidatorFn =
  control => {

    const valor = control.value;

    if (!valor) {
      return null;
    }

    if (
      typeof valor !== 'string'
      || !/^\d{4}-\d{2}-\d{2}$/.test(valor)
    ) {

      return { fechaInvalida: true };
    }

    const fecha = new Date(
      `${valor}T00:00:00Z`
    );

    if (
      Number.isNaN(fecha.getTime())
      || fecha.toISOString().slice(0, 10) !== valor
      || Number(valor.slice(0, 4)) < 1000
    ) {

      return { fechaInvalida: true };
    }

    return null;
  };

export function mensajeCampo(
  control: AbstractControl | null | undefined
): string {

  if (!control?.errors) {
    return '';
  }

  const errores = control.errors;

  if (errores['servidor']) {
    return String(errores['servidor']);
  }

  if (errores['required']) {
    return 'Este campo es obligatorio.';
  }

  if (errores['importe']) {
    return String(errores['importe']);
  }

  if (errores['fechaInvalida']) {
    return 'Ingresa una fecha válida.';
  }

  if (errores['minlength']) {

    return `Ingresa al menos ${
      errores['minlength'].requiredLength
    } caracteres.`;
  }

  if (errores['maxlength']) {

    return `No superes los ${
      errores['maxlength'].requiredLength
    } caracteres.`;
  }

  if (errores['min']) {

    return `El valor mínimo permitido es ${
      errores['min'].min
    }.`;
  }

  if (errores['max']) {

    return `El valor máximo permitido es ${
      errores['max'].max
    }.`;
  }

  if (errores['pattern']) {
    return 'Ingresa un valor con el formato correcto.';
  }

  if (errores['noCoincide']) {
    return 'Las contraseñas no coinciden.';
  }

  if (errores['duplicado']) {
    return 'No se permiten códigos de barras repetidos.';
  }

  return 'Revisa el valor ingresado.';
}

export function aplicarErroresFormulario(
  formulario: AbstractControl,
  error: unknown,
  equivalencias: Record<string, string> = {}
): number {

  if (
    !(error instanceof HttpErrorResponse)
    || error.status !== 422
  ) {

    return 0;
  }

  const errores =
    obtenerErroresValidacion(error);

  let cantidad = 0;

  for (const [campo, mensajes] of Object.entries(errores)) {

    const destino = equivalencias[campo] ?? campo;

    const control = formulario.get(destino);

    if (!control || !mensajes.length) {
      continue;
    }

    control.setErrors({

      ...control.errors,

      servidor: mensajes.join(' ')
    });

    control.markAsTouched();

    cantidad++;
  }

  return cantidad;
}