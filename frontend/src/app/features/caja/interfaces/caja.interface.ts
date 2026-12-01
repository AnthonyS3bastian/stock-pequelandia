export interface PersonalCaja {
  id_personal?: number;
  nombre_personal?: string;
  apellido_personal?: string;
}

export interface UsuarioCaja {
  id_usuario: number;
  nombre_usuario: string;
  rol_usuario?: string;
  personal?: PersonalCaja | null;
}

export interface CajaRegistro {
  id_caja: number;

  fecha_apertura: string;
  fecha_cierre?: string | null;

  monto_inicial: number | string;

  total_ventas_cierre?: number | string | null;
  total_ingresos_cierre?: number | string | null;
  total_egresos_cierre?: number | string | null;

  efectivo_esperado_cierre?: number | string | null;
  efectivo_contado_cierre?: number | string | null;
  diferencia_cierre?: number | string | null;

  motivo_cierre?: string | null;

  estado_caja: string;

  id_usuario_apertura: number;
  id_usuario_cierre?: number | null;

  usuario_apertura?: UsuarioCaja | null;
  usuario_cierre?: UsuarioCaja | null;
}

export interface ResumenCaja {
  monto_inicial: number;
  total_ventas: number;
  otros_ingresos: number;
  total_egresos: number;
  efectivo_esperado: number;

  efectivo_contado?: number | null;
  diferencia?: number | null;

  resultado_cierre: string;
}

export interface MovimientoCaja {
  id_movimiento_caja: number;
  id_caja: number;

  tipo_movimiento: 'INGRESO' | 'EGRESO';

  origen_movimiento: string;
  id_referencia?: number | null;

  concepto_movimiento: string;
  observacion_movimiento?: string | null;

  monto_movimiento: number | string;

  fecha_movimiento: string;

  id_usuario: number;

  usuario?: UsuarioCaja | null;
}

export interface VentaCaja {
  id_venta: number;

  numero_comprobante: string;

  fecha_venta: string;

  total_venta: number;

  estado_venta: string;

  usuario: string;

  fecha_anulacion?: string | null;

  usuario_anulacion?: string | null;

  id_caja_reembolso?: number | null;
}

export interface CajaActualResponse {
  ok: boolean;
  mensaje: string;

  turno_ocupado?: boolean;
  responsable_turno?: string | null;
  jornada_pendiente?: boolean;

  caja: CajaRegistro | null;
  resumen: ResumenCaja | null;

  movimientos: MovimientoCaja[];
  ventas: VentaCaja[];
}

export interface HistorialCajaItem {
  caja: CajaRegistro;
  resumen: ResumenCaja;
}

export interface HistorialCajaResponse {
  ok: boolean;
  mensaje: string;
  historial: HistorialCajaItem[];
}

export interface AbrirCajaRequest {
  monto_inicial: number;
}

export interface RegistrarMovimientoCajaRequest {
  tipo_movimiento: 'INGRESO' | 'EGRESO';

  concepto_movimiento: string;

  observacion_movimiento?: string | null;

  monto_movimiento: number;
}

export interface CerrarCajaRequest {
  efectivo_contado: number;

  motivo_cierre?: string | null;
}