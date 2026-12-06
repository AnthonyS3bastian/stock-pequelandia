export function fechaUTC(iso: string): Date {
  const [anio, mes, dia] = iso.split('-').map(Number);
  return new Date(Date.UTC(anio, mes - 1, dia, 12));
}

export function sumarDiasISO(
  iso: string, cantidad: number
): string {
  const fecha = fechaUTC(iso);
  fecha.setUTCDate(fecha.getUTCDate() + cantidad);
  return fecha.toISOString().slice(0, 10);
}

export function sumarMesesISO(
  iso: string, cantidad: number
): string {
  const [anio, mes] = iso.split('-').map(Number);

  return new Date(
    Date.UTC(anio, mes - 1 + cantidad, 1, 12)
  ).toISOString().slice(0, 7);
}

export function lunesISO(iso: string): string {
  const dia = fechaUTC(iso).getUTCDay();
  return sumarDiasISO(iso, -((dia + 6) % 7));
}

export function ultimoDiaMesISO(mes: string): string {
  const [anio, numeroMes] = mes.split('-').map(Number);

  return new Date(
    Date.UTC(anio, numeroMes, 0, 12)
  ).toISOString().slice(0, 10);
}
