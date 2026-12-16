import {
  Producto,
  LoteProductoInventario
} from '../interfaces/producto.interface';

export type EstadoCaducidad =
  | 'vencido'
  | 'urgente'
  | 'por-vencer'
  | 'vigente'
  | 'sin-caducidad';

export interface LoteConCaducidad {
  lote: LoteProductoInventario;
  diasRestantes: number | null;
  estado: EstadoCaducidad;
  etiqueta: string;
}

export interface ResumenCaducidad {
  vencidas: number;
  urgentes: number;
  porVencer: number;
  vigentes: number;
  sinCaducidad: number;
  noVencidas: number;
  fechaMasProxima: string | null;
}

const MILISEGUNDOS_DIA = 86400000;

const formatoFechaPeru = new Intl.DateTimeFormat(
  'en-CA',
  {
    timeZone: 'America/Lima',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }
);

export function obtenerHoyPeru(): string {

  const partes = formatoFechaPeru.formatToParts(
    new Date()
  );

  const anio = partes.find(
    parte => parte.type === 'year'
  )?.value;

  const mes = partes.find(
    parte => parte.type === 'month'
  )?.value;

  const dia = partes.find(
    parte => parte.type === 'day'
  )?.value;

  return `${anio}-${mes}-${dia}`;
}

export function diasHastaCaducidad(
  fecha: string | null | undefined,
  hoy = obtenerHoyPeru()
): number | null {

  if (!fecha) {
    return null;
  }

  const fechaLote = Date.parse(
    `${fecha.substring(0, 10)}T00:00:00Z`
  );

  const fechaActual = Date.parse(
    `${hoy}T00:00:00Z`
  );

  if (
    !Number.isFinite(fechaLote)
    || !Number.isFinite(fechaActual)
  ) {
    return null;
  }

  return Math.round(
    (fechaLote - fechaActual)
    / MILISEGUNDOS_DIA
  );
}

export function clasificarCaducidad(
  dias: number | null
): EstadoCaducidad {

  if (dias === null) {
    return 'sin-caducidad';
  }

  if (dias < 0) {
    return 'vencido';
  }

  if (dias <= 7) {
    return 'urgente';
  }

  if (dias <= 30) {
    return 'por-vencer';
  }

  return 'vigente';
}

export function textoCaducidad(
  dias: number | null
): string {

  if (dias === null) {
    return 'Sin caducidad';
  }

  if (dias < 0) {

    const cantidad = Math.abs(dias);

    return cantidad === 1
      ? 'Vencido hace 1 día'
      : `Vencido hace ${cantidad} días`;
  }

  if (dias === 0) {
    return 'Vence hoy';
  }

  if (dias === 1) {
    return 'Vence mañana';
  }

  if (dias <= 30) {
    return `Vence en ${dias} días`;
  }

  return `Vigente · ${dias} días`;
}

export function obtenerLotesConCaducidad(
  producto: Producto
): LoteConCaducidad[] {

  const hoy = obtenerHoyPeru();

  return (producto.lotes ?? [])

    .filter(
      lote =>
        lote.estado
        && Number(lote.cantidad_disponible) > 0
    )

    .map(lote => {

      const dias = diasHastaCaducidad(
        lote.fecha_caducidad,
        hoy
      );

      return {
        lote,
        diasRestantes: dias,
        estado: clasificarCaducidad(dias),
        etiqueta: textoCaducidad(dias)
      };
    })

    .sort((a, b) => {

      const diasA = a.diasRestantes
        ?? Number.MAX_SAFE_INTEGER;

      const diasB = b.diasRestantes
        ?? Number.MAX_SAFE_INTEGER;

      return diasA - diasB
        || a.lote.id_lote_producto
          - b.lote.id_lote_producto;
    });
}

export function resumirCaducidad(
  producto: Producto
): ResumenCaducidad {

  const resumen: ResumenCaducidad = {
    vencidas: 0,
    urgentes: 0,
    porVencer: 0,
    vigentes: 0,
    sinCaducidad: 0,
    noVencidas: 0,
    fechaMasProxima: null
  };

  for (
    const registro
    of obtenerLotesConCaducidad(producto)
  ) {

    const cantidad = Number(
      registro.lote.cantidad_disponible
    );

    const fecha =
      registro.lote.fecha_caducidad;

    if (
      fecha
      && resumen.fechaMasProxima === null
    ) {

      resumen.fechaMasProxima =
        fecha.substring(0, 10);
    }

    switch (registro.estado) {

      case 'vencido':
        resumen.vencidas += cantidad;
        break;

      case 'urgente':
        resumen.urgentes += cantidad;
        break;

      case 'por-vencer':
        resumen.porVencer += cantidad;
        break;

      case 'vigente':
        resumen.vigentes += cantidad;
        break;

      case 'sin-caducidad':
        resumen.sinCaducidad += cantidad;
        break;
    }
  }

  resumen.noVencidas =
    resumen.urgentes
    + resumen.porVencer
    + resumen.vigentes
    + resumen.sinCaducidad;

  return resumen;
}