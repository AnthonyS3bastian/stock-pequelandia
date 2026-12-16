import {
  Injectable,
  inject
} from '@angular/core';

import {
  HttpClient,
  HttpHeaders
} from '@angular/common/http';

import { Observable } from 'rxjs';

import {
  environment
} from '../../../../environments/environment';

import {
  AuthService
} from '../../../core/services/auth.service';

export type TipoAlerta =
  | 'vencido'
  | 'urgente'
  | 'proximo'
  | 'agotado'
  | 'stock_bajo';

export interface LoteAlertaDashboard {
  id_lote_producto: number;
  fecha_caducidad: string;
  cantidad: number;
  dias_restantes: number;
  tipo: TipoAlerta;
}

export interface AlertaDashboard {
  id_producto: number;
  codigo_producto: string;
  nombre_producto: string;
  stock_producto: number;
  stock_minimo_producto: number;
  tipos: TipoAlerta[];
  cantidades: Record<
    'vencido' | 'urgente' | 'proximo',
    number
  >;
  lotes: LoteAlertaDashboard[];
  prioridad: number;
}

export interface ResumenDashboard {
  total_vendido_hoy: number;
  ventas_realizadas_hoy: number;
  productos_vendidos_hoy: number;
  productos_con_alertas: number;
}

export interface MetaDiariaDashboard {
  meta: number;
  vendido_hoy: number;
  porcentaje: number;
  cumplida: boolean;
}

export interface VentaSemanaDashboard {
  fecha: string;
  dia: string;
  total_vendido: number;
  numero_ventas: number;
}

export interface UltimaVentaDashboard {
  id_venta: number;
  numero_comprobante: string;
  fecha: string;
  hora: string;
  productos: string;
  cantidad_productos: number;
  usuario: string;
  total: number;
  estado: string;
  anulada: boolean;
}

export interface CajaDashboard {
  estado: 'ABIERTA' | 'CERRADA' | 'PENDIENTE';
  responsable: string | null;
  fecha_apertura: string | null;
  es_responsable: boolean;
}

export interface Dashboard {
  fecha: string;
  inicio_semana: string;
  fin_semana: string;
  rol_usuario: string;
  es_administrador: boolean;
  resumen: ResumenDashboard;
  resumen_alertas: Record<TipoAlerta, number>;
  alertas: AlertaDashboard[];
  caja: CajaDashboard;
  meta_diaria: MetaDiariaDashboard | null;
  ventas_semana: VentaSemanaDashboard[];
  ultimas_ventas: UltimaVentaDashboard[];
}

export interface DashboardResponse {
  ok: boolean;
  mensaje: string;
  dashboard: Dashboard;
}

@Injectable({
  providedIn: 'root'
})
export class DashboardService {

  private readonly http = inject(HttpClient);

  private readonly auth = inject(AuthService);

  obtenerDashboard(): Observable<DashboardResponse> {

    const token = this.auth.getToken();

    const headers = new HttpHeaders(
      token
        ? {
            Accept: 'application/json',
            Authorization: `Bearer ${token}`
          }
        : {
            Accept: 'application/json'
          }
    );

    return this.http.get<DashboardResponse>(
      `${environment.apiUrl}/dashboard`,
      { headers }
    );
  }
}