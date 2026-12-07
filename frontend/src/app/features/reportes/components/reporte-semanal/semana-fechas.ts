/**
 * Utilidades de fechas calendario.
 * Se usa UTC para evitar errores por zona horaria
 * al sumar dias o cruzar meses.
 */

export function fechaDesdeISO(iso: string): Date {
  const [anio, mes, dia] = iso.split('-').map(Number);
  return new Date(Date.UTC(anio, mes - 1, dia, 12));
}

export function sumarDiasISO(
  iso: string,
  cantidad: number
): string {
  const fecha = fechaDesdeISO(iso);
  fecha.setUTCDate(fecha.getUTCDate() + cantidad);
  return fecha.toISOString().slice(0, 10);
}

export function inicioSemanaISO(iso: string): string {
  const fecha = fechaDesdeISO(iso);
  const desplazamiento = (fecha.getUTCDay() + 6) % 7;
  return sumarDiasISO(iso, -desplazamiento);
}

export function finSemanaISO(iso: string): string {
  return sumarDiasISO(inicioSemanaISO(iso), 6);
}
