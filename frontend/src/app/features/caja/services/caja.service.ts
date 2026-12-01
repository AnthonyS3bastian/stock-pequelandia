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

import {
  AbrirCajaRequest,
  CajaActualResponse,
  CerrarCajaRequest,
  HistorialCajaResponse,
  RegistrarMovimientoCajaRequest
} from '../interfaces/caja.interface';

@Injectable({
  providedIn: 'root'
})
export class CajaService {

  private readonly http =
    inject(HttpClient);

  private readonly authService =
    inject(AuthService);

  private readonly apiUrl =
    `${environment.apiUrl}/caja`;

  obtenerActual():
    Observable<CajaActualResponse> {

    return this.http.get<CajaActualResponse>(
      `${this.apiUrl}/actual`,
      {
        headers:
          this.obtenerHeaders()
      }
    );
  }

  abrir(
    datos: AbrirCajaRequest
  ): Observable<CajaActualResponse> {

    return this.http.post<CajaActualResponse>(
      `${this.apiUrl}/abrir`,
      datos,
      {
        headers:
          this.obtenerHeaders()
      }
    );
  }

  registrarMovimiento(
    datos:
      RegistrarMovimientoCajaRequest
  ): Observable<CajaActualResponse> {

    return this.http.post<CajaActualResponse>(
      `${this.apiUrl}/movimientos`,
      datos,
      {
        headers:
          this.obtenerHeaders()
      }
    );
  }

  cerrar(
    datos: CerrarCajaRequest
  ): Observable<CajaActualResponse> {

    return this.http.post<CajaActualResponse>(
      `${this.apiUrl}/cerrar`,
      datos,
      {
        headers:
          this.obtenerHeaders()
      }
    );
  }

  obtenerHistorial(
    limite = 20
  ): Observable<HistorialCajaResponse> {

    return this.http.get<HistorialCajaResponse>(
      `${this.apiUrl}/historial`,
      {
        headers:
          this.obtenerHeaders(),

        params: {
          limite:
            limite.toString()
        }
      }
    );
  }

  private obtenerHeaders():
    HttpHeaders {

    const token =
      this.authService.getToken();

    const headers:
      Record<string, string> = {
        Accept:
          'application/json'
      };

    if (token) {
      headers['Authorization'] =
        `Bearer ${token}`;
    }

    return new HttpHeaders(
      headers
    );
  }
}