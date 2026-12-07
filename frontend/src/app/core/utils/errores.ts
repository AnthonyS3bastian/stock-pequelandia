import {
  HttpErrorResponse
} from '@angular/common/http';

type DatosError = Record<string, unknown>;

function obtenerDatos(
  error: HttpErrorResponse
): DatosError {

  const datos = error.error;

  return datos
    && typeof datos === 'object'
    && !Array.isArray(datos)
      ? datos as DatosError
      : {};
}

function textoSeguro(valor: unknown): string {

  if (typeof valor !== 'string') {
    return '';
  }

  const texto = valor.trim();

  if (
    !texto
    || /SQLSTATE|stack trace|Http failure response|Unexpected token/i.test(texto)
    || /^(Server Error|Internal Server Error|The given data was invalid\.?|Validation Error)$/i.test(texto)
  ) {
    return '';
  }

  return texto;
}

export function obtenerErroresValidacion(
  error: HttpErrorResponse
): Record<string, string[]> {

  const datos = obtenerDatos(error);

  const origen =
    datos['errors']
    ?? datos['errores'];

  if (
    !origen
    || typeof origen !== 'object'
    || Array.isArray(origen)
  ) {
    return {};
  }

  const resultado: Record<string, string[]> = {};

  for (
    const [campo, valores]
    of Object.entries(origen)
  ) {

    const mensajes = (
      Array.isArray(valores)
        ? valores
        : [valores]
    )
      .map(textoSeguro)
      .filter(Boolean);

    if (mensajes.length) {
      resultado[campo] = mensajes;
    }
  }

  return resultado;
}

export function detalleErrorHttp(
  error: HttpErrorResponse,
  esLogin = false
): string {

  const datos = obtenerDatos(error);

  const mensajeBackend =
    textoSeguro(datos['mensaje'])
    || textoSeguro(datos['message']);

  if (error.status === 0) {

    return 'No se pudo conectar con el servidor. '
      + 'Verifica tu conexión y que el sistema esté disponible.';
  }

  if (error.status >= 500) {

    const referencia = textoSeguro(
      datos['referencia']
    );

    const mensaje = error.status === 503
      ? 'El servicio no está disponible temporalmente.'
      : 'El servidor no pudo completar la operación. '
        + 'Comunica esta incidencia al responsable del sistema.';

    return referencia
      && /^[a-zA-Z0-9-]{6,64}$/.test(referencia)

      ? `${mensaje}\nReferencia: ${referencia}`

      : mensaje;
  }

  if (error.status === 401) {

    return esLogin
      ? (
          mensajeBackend
          || 'Usuario o contraseña incorrectos.'
        )
      : 'Tu sesión ha vencido. Vuelve a iniciar sesión.';
  }

  const errores = obtenerErroresValidacion(error);

  const mensajes = [
    ...new Set(
      Object.values(errores).flat()
    )
  ];

  if (mensajes.length > 0) {
    return mensajes.join('\n');
  }

  if (mensajeBackend) {
    return mensajeBackend;
  }

  switch (error.status) {

    case 400:
      return 'La solicitud contiene datos incorrectos. Revísalos e inténtalo nuevamente.';

    case 403:
      return 'No tienes permiso para realizar esta operación.';

    case 404:
      return 'No se encontró el registro solicitado.';

    case 409:
      return 'La operación entra en conflicto con el estado actual del registro. Actualiza los datos.';

    case 419:
      return 'La sesión ha caducado. Vuelve a iniciar sesión.';

    case 422:
      return 'Los datos enviados no son válidos. Revisa los campos del formulario.';

    case 429:
      return 'Se realizaron demasiados intentos. Inténtalo más tarde.';

    default:
      return `No se pudo completar la solicitud. Código HTTP: ${error.status}.`;
  }
}

export function obtenerMensajeErrorComun(
  error: unknown,
  contexto = 'No se pudo completar la operación.'
): string {

  if (error instanceof HttpErrorResponse) {

    const detalle = detalleErrorHttp(error);

    return contexto
      ? `${contexto}\n${detalle}`
      : detalle;
  }

  if (error instanceof Error) {

    if (error.name === 'TimeoutError') {

      return `${contexto}\n`
        + 'El servidor está tardando demasiado en responder.';
    }

    if (error.name === 'NotFoundError') {

      return `${contexto}\n`
        + 'No se seleccionó o no se encontró el dispositivo solicitado.';
    }

    if (error.name === 'NotAllowedError') {

      return `${contexto}\n`
        + 'El navegador no concedió el permiso solicitado.';
    }

    if (
      !(error instanceof TypeError)
      && !(error instanceof ReferenceError)
      && !(error instanceof SyntaxError)
    ) {

      const mensaje = textoSeguro(error.message);

      if (mensaje) {
        return `${contexto}\n${mensaje}`;
      }
    }
  }

  return contexto
    + '\nOcurrió una incidencia inesperada. '
    + 'Si el problema continúa, comunícalo al responsable del sistema.';
}