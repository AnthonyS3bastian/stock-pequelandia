import { EstadoVistaComponent } from '../../../../shared/components/estado-vista/estado-vista';

import {
  Component,
  Input,
  OnChanges
} from '@angular/core';

import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';

import {
  ProductoRankingReporte
} from '../../services/reporte.service';

type OrdenRanking = 'cantidad' | 'total_vendido';

interface FilaRanking extends ProductoRankingReporte {
  posicion: number;
}

@Component({
  selector: 'app-ranking-productos',
  standalone: true,
  imports: [
    EstadoVistaComponent,
    CommonModule,
    FormsModule,
    MatCardModule,
    MatIconModule,
    MatButtonModule
  ],

  template: `
    <mat-card class="ranking">

      <header class="cabecera-ranking">

        <div class="identidad">

          <span class="icono-ranking">
            <mat-icon>leaderboard</mat-icon>
          </span>

          <div>
            <h2>Ranking de productos vendidos</h2>
            <p>
              Conoce los productos con mayor demanda
              durante el periodo seleccionado.
            </p>
          </div>

        </div>

        <span class="contador">
          {{ productos.length }} productos
        </span>

      </header>

      @if (productos.length > 0) {

        <div class="controles-ranking">

          <div class="buscador-ranking">

            <mat-icon>search</mat-icon>

            <input
              type="search"
              aria-label="Buscar producto"
              placeholder="Buscar producto..."
              [ngModel]="busqueda"
              (ngModelChange)="cambiarBusqueda($event)">

          </div>

          <div class="orden-ranking">

            <label for="orden-productos">
              Ordenar por
            </label>

            <select
              id="orden-productos"
              [ngModel]="orden"
              (ngModelChange)="cambiarOrden($event)">

              <option value="cantidad">
                Unidades vendidas
              </option>

              <option value="total_vendido">
                Importe vendido
              </option>

            </select>

          </div>

        </div>

        @if (filasFiltradas.length > 0) {

          <div class="tabla-ranking-contenedor">

            <table class="tabla-ranking">

              <thead>
                <tr>
                  <th>Puesto</th>
                  <th>Producto</th>
                  <th>Unidades</th>
                  <th>Total vendido</th>
                </tr>
              </thead>

              <tbody>

                @for (
                  fila of filasVisibles;
                  track fila.id_producto
                ) {

                  <tr>

                    <td>

                      <span
                        class="puesto"
                        [class.primer-puesto]="fila.posicion === 1">

                        {{ fila.posicion }}

                      </span>

                    </td>

                    <td>

                      <div class="producto-ranking">

                        <strong>
                          {{ fila.nombre_producto }}
                        </strong>

                        <div class="barra-ranking">

                          <div
                            class="progreso-ranking"
                            [style.width.%]="porcentaje(fila)">
                          </div>

                        </div>

                      </div>

                    </td>

                    <td>
                      <strong>{{ fila.cantidad }}</strong>
                    </td>

                    <td class="importe-ranking">
                      S/ {{ fila.total_vendido | number:'1.2-2' }}
                    </td>

                  </tr>

                }

              </tbody>

            </table>

          </div>

          <footer class="pie-ranking">

            <span>
              Mostrando {{ inicioVisible }}-{{ finVisible }}
              de {{ filasFiltradas.length }} productos
            </span>

            <div class="paginacion">

              <button
                mat-icon-button
                type="button"
                aria-label="Pagina anterior"
                [disabled]="pagina <= 1"
                (click)="paginaAnterior()">

                <mat-icon>chevron_left</mat-icon>

              </button>

              <strong>
                {{ pagina }} / {{ totalPaginas }}
              </strong>

              <button
                mat-icon-button
                type="button"
                aria-label="Pagina siguiente"
                [disabled]="pagina >= totalPaginas"
                (click)="paginaSiguiente()">

                <mat-icon>chevron_right</mat-icon>

              </button>

            </div>

          </footer>

        } @else {

          <app-estado-vista
            tipo="vacio"
            titulo="No se encontraron coincidencias"
            descripcion="Prueba con otro nombre de producto."
            [compacto]="true">
          </app-estado-vista>

        }

      } @else {

        <app-estado-vista
          tipo="vacio"
          icono="inventory_2"
          titulo="No hay productos vendidos"
          descripcion="Aquí aparecerán los productos vendidos en este período."
          [compacto]="true">
        </app-estado-vista>

      }

      <p class="nota-ranking">
        No se incluyen las ventas anuladas.
      </p>

    </mat-card>
  `,

  styles: [`
    :host {
      display: block;
      min-width: 0;
    }

    .ranking {
      padding: 20px;
      border: 1px solid #ebeaf6;
      border-radius: 14px;
      background: #ffffff;
      box-shadow: 0 4px 16px rgba(40, 30, 80, .04);
    }

    .cabecera-ranking,
    .identidad {
      display: flex;
      align-items: center;
      gap: 12px;
    }

    .cabecera-ranking {
      justify-content: space-between;
      flex-wrap: wrap;
      margin-bottom: 18px;
    }

    .icono-ranking {
      display: grid;
      place-items: center;
      width: 44px;
      height: 44px;
      flex-shrink: 0;
      border-radius: 12px;
      color: #7c3aed;
      background: #f0eaff;
    }

    h2 {
      font-size: 17px;
      font-weight: 800;
      color: #25253b;
      margin: 0 0 4px;
    }

    p {
      margin: 0;
      color: #7b7c91;
      font-size: 12px;
      line-height: 1.5;
    }

    .contador {
      padding: 7px 11px;
      border-radius: 8px;
      font-size: 11px;
      font-weight: 750;
      background: #f4efff;
      color: #7c3aed;
    }

    .controles-ranking {
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      justify-content: space-between;
      gap: 12px;
      margin-bottom: 16px;
    }

    .buscador-ranking {
      display: flex;
      align-items: center;
      gap: 9px;
      min-width: 180px;
      flex: 1;
      max-width: 360px;
      border: 1px solid #e2e8f0;
      background: #fafafa;
      border-radius: 9px;
      padding: 10px 12px;
      color: #64748b;
    }

    .buscador-ranking input {
      width: 100%;
      min-width: 0;
      outline: none;
      border: 0;
      background: transparent;
      color: #334155;
      font: inherit;
      font-size: 13px;
    }

    .orden-ranking {
      display: flex;
      align-items: center;
      gap: 10px;
    }

    .orden-ranking label {
      font-size: 11px;
      color: #64748b;
      font-weight: 700;
    }

    .orden-ranking select {
      padding: 10px;
      border: 1px solid #e2e8f0;
      border-radius: 8px;
      background: #ffffff;
      color: #334155;
      font: inherit;
      font-size: 12px;
    }

    .tabla-ranking-contenedor {
      overflow-x: auto;
      border: 1px solid #ebeaf6;
      border-radius: 10px;
    }

    .tabla-ranking {
      width: 100%;
      min-width: 460px;
      border-collapse: collapse;
      text-align: left;
    }

    .tabla-ranking th {
      padding: 14px 12px;
      background: #f6f6fb;
      color: #74758b;
      font-size: 10px;
      font-weight: 800;
      text-transform: uppercase;
    }

    .tabla-ranking td {
      padding: 13px 12px;
      border-top: 1px solid #f0eff5;
      color: #334155;
      font-size: 12px;
    }

    .tabla-ranking th:nth-child(3),
    .tabla-ranking th:nth-child(4),
    .tabla-ranking td:nth-child(3),
    .tabla-ranking td:nth-child(4) {
      text-align: right;
      white-space: nowrap;
    }

    .puesto {
      display: inline-grid;
      place-items: center;
      min-width: 28px;
      height: 28px;
      padding: 0 5px;
      border-radius: 8px;
      font-weight: 800;
      color: #64748b;
      background: #f1f5f9;
    }

    .primer-puesto {
      color: #7c3aed;
      background: #ede9fe;
    }

    .producto-ranking {
      min-width: 120px;
      display: flex;
      flex-direction: column;
      gap: 7px;
    }

    .barra-ranking {
      height: 5px;
      max-width: 230px;
      border-radius: 10px;
      background: #f1edff;
      overflow: hidden;
    }

    .progreso-ranking {
      height: 100%;
      border-radius: 10px;
      background: #8b5cf6;
    }

    .tabla-ranking .importe-ranking {
      color: #047857;
      font-weight: 800;
    }

    .pie-ranking {
      display: flex;
      justify-content: space-between;
      align-items: center;
      flex-wrap: wrap;
      gap: 10px;
      margin-top: 10px;
      font-size: 11px;
      color: #64748b;
    }

    .paginacion {
      display: flex;
      align-items: center;
      gap: 5px;
    }

    .ranking-vacio {
      padding: 35px 12px;
      display: flex;
      align-items: center;
      flex-direction: column;
      gap: 10px;
      color: #64748b;
      text-align: center;
      font-size: 12px;
    }

    .ranking-vacio mat-icon {
      font-size: 32px;
      width: 32px;
      height: 32px;
      color: #a0aec0;
    }

    .nota-ranking {
      margin-top: 12px;
      font-size: 11px;
    }

    @media (max-width: 600px) {
      .ranking {
        padding: 14px;
      }

      .buscador-ranking {
        max-width: none;
        flex-basis: 100%;
      }

      .orden-ranking {
        width: 100%;
        justify-content: space-between;
      }

      .cabecera-ranking {
        align-items: flex-start;
      }
    }
  `]
})
export class RankingProductosComponent implements OnChanges {

  @Input()
  productos: ProductoRankingReporte[] = [];

  busqueda = '';

  orden: OrdenRanking = 'cantidad';

  pagina = 1;

  readonly limite = 10;

  ngOnChanges(): void {
    this.pagina = 1;
  }

  get filasOrdenadas(): FilaRanking[] {

    return [...this.productos]
      .sort((a, b) => {

        const diferencia =
          Number(b[this.orden]) -
          Number(a[this.orden]);

        if (diferencia !== 0) {
          return diferencia;
        }

        return a.id_producto - b.id_producto;
      })
      .map((producto, indice) => ({
        ...producto,
        posicion: indice + 1
      }));
  }

  get filasFiltradas(): FilaRanking[] {

    const termino = this.normalizar(
      this.busqueda
    );

    return this.filasOrdenadas.filter(
      producto =>
        this.normalizar(
          producto.nombre_producto
        ).includes(termino)
    );
  }

  get filasVisibles(): FilaRanking[] {

    const inicio =
      (this.pagina - 1) * this.limite;

    return this.filasFiltradas.slice(
      inicio,
      inicio + this.limite
    );
  }

  get totalPaginas(): number {

    return Math.max(
      1,
      Math.ceil(
        this.filasFiltradas.length
        / this.limite
      )
    );
  }

  get inicioVisible(): number {

    return this.filasFiltradas.length > 0
      ? (this.pagina - 1) * this.limite + 1
      : 0;
  }

  get finVisible(): number {

    return Math.min(
      this.pagina * this.limite,
      this.filasFiltradas.length
    );
  }

  cambiarBusqueda(valor: string): void {
    this.busqueda = valor;
    this.pagina = 1;
  }

  cambiarOrden(valor: OrdenRanking): void {

    this.orden = valor === 'total_vendido'
      ? 'total_vendido'
      : 'cantidad';

    this.pagina = 1;
  }

  paginaAnterior(): void {

    if (this.pagina > 1) {
      this.pagina--;
    }
  }

  paginaSiguiente(): void {

    if (this.pagina < this.totalPaginas) {
      this.pagina++;
    }
  }

  porcentaje(producto: FilaRanking): number {

    const maximo = this.productos.reduce(
      (max, item) =>
        Math.max(max, Number(item[this.orden])),
      0
    );

    if (maximo <= 0) {
      return 0;
    }

    return Math.min(
      100,
      Number(producto[this.orden])
        / maximo * 100
    );
  }

  private normalizar(texto: string): string {

    return texto
      .trim()
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');
  }
}