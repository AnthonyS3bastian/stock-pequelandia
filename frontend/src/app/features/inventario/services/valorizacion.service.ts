import {
  Injectable,
  inject
} from '@angular/core';

import {
  HttpClient,
  HttpHeaders
} from '@angular/common/http';

import {
  Observable
} from 'rxjs';

import {
  environment
} from '../../../../environments/environment';

import {
  AuthService
} from '../../../core/services/auth.service';

export interface ProductoValorizado {

  puesto: number;

  id_producto: number;

  codigo_producto: string;

  nombre_producto: string;

  estado: string;

  stock_producto: number;

  stock_lotes: number;

  unidades_vendibles: number;

  unidades_vencidas: number;

  unidades_bloqueadas: number;

  inconsistencia: boolean;

  costo_unitario: number;

  precio_venta: number;

  valor_costo_total: number;

  costo_vendible: number;

  valor_venta_total: number;

  ganancia_potencial: number;

  costo_vencido: number;

  costo_bloqueado: number;
}

export interface ResumenValorizacion {

  fecha_calculo: string;

  valor_inventario_costo: number;

  valor_potencial_venta: number;

  costo_vendible: number;

  ganancia_potencial_inventario: number;

  costo_vencido: number;

  costo_bloqueado: number;

  total_unidades: number;

  total_unidades_lotes: number;

  unidades_vendibles: number;

  unidades_vencidas: number;

  unidades_bloqueadas: number;

  productos_con_inconsistencias: number;

  productos_con_stock: number;

  total_productos: number;

  ranking_productos: ProductoValorizado[];
}

interface ValorizacionResponse {

  ok: boolean;

  mensaje: string;

  reporte: ResumenValorizacion;
}

@Injectable({
  providedIn: 'root'
})
export class ValorizacionService {

  private readonly http = inject(HttpClient);

  private readonly auth = inject(AuthService);

  obtener(): Observable<ValorizacionResponse> {

    const token = this.auth.getToken();

    const datos: Record<string, string> = {

      Accept: 'application/json',

      'Cache-Control': 'no-cache',

      Pragma: 'no-cache'
    };

    if (token) {

      datos['Authorization'] = `Bearer ${token}`;
    }

    return this.http.get<ValorizacionResponse>(
      `${environment.apiUrl}/inventario/valorizacion`,
      {
        headers: new HttpHeaders(datos),

        params: {
          _t: Date.now().toString()
        }
      }
    );
  }
}