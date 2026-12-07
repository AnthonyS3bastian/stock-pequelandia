import { EstadoVistaComponent } from '../../../../shared/components/estado-vista/estado-vista';

import {
  Component,
  DestroyRef,
  OnInit,
  computed,
  inject,
  signal
} from '@angular/core';

import { CommonModule } from '@angular/common';

import { FormsModule } from '@angular/forms';

import {
  MatIconModule
} from '@angular/material/icon';

import {
  MatProgressSpinnerModule
} from '@angular/material/progress-spinner';

import {
  takeUntilDestroyed
} from '@angular/core/rxjs-interop';

import {
  finalize,
  timeout
} from 'rxjs';

import {
  ProductoValorizado,
  ResumenValorizacion,
  ValorizacionService
} from '../../services/valorizacion.service';

import {
  obtenerMensajeErrorComun
} from '../../../../core/utils/errores';

type OrdenValorizacion =
  | 'valor_venta_total'
  | 'valor_costo_total'
  | 'ganancia_potencial'
  | 'costo_vencido';

type FiltroProducto =
  | 'todos'
  | 'activos'
  | 'inactivos'
  | 'vencidos'
  | 'inconsistencias';

@Component({
  selector: 'app-valorizacion',

  standalone: true,

  imports: [
    EstadoVistaComponent,
    CommonModule,
    FormsModule,
    MatIconModule,
    MatProgressSpinnerModule
  ],

  templateUrl: './valorizacion.html',

  styleUrl: './valorizacion.scss'
})
export class ValorizacionComponent
implements OnInit {

  private readonly servicio =
    inject(ValorizacionService);

  private readonly destroyRef =
    inject(DestroyRef);

  readonly datos =
    signal<ResumenValorizacion | null>(null);

  readonly cargando = signal(false);

  readonly error = signal('');

  readonly busqueda = signal('');

  readonly orden =
    signal<OrdenValorizacion>('valor_venta_total');

  readonly filtro =
    signal<FiltroProducto>('todos');

  readonly pagina = signal(1);

  readonly filasPorPagina = signal(15);

  readonly productos = computed(() => {

    const texto = this.normalizar(
      this.busqueda()
    );

    const criterio = this.orden();

    const filtro = this.filtro();

    return (
      this.datos()?.ranking_productos ?? []
    )
      .filter(producto => {

        const coincideTexto =
          !texto
          || this.normalizar(
            producto.nombre_producto
          ).includes(texto)
          || this.normalizar(
            producto.codigo_producto
          ).includes(texto);

        const coincideFiltro =

          filtro === 'todos'

          || (
            filtro === 'activos'
            && producto.estado === 'Activo'
          )

          || (
            filtro === 'inactivos'
            && producto.estado === 'Inactivo'
          )

          || (
            filtro === 'vencidos'
            && producto.unidades_vencidas > 0
          )

          || (
            filtro === 'inconsistencias'
            && producto.inconsistencia
          );

        return coincideTexto && coincideFiltro;
      })
      .sort((a, b) =>
        b[criterio] - a[criterio]
        || a.nombre_producto.localeCompare(
          b.nombre_producto,
          'es'
        )
      );
  });

  readonly totalPaginas = computed(() =>

    Math.max(
      1,
      Math.ceil(
        this.productos().length
        / this.filasPorPagina()
      )
    )
  );

  readonly paginaActual = computed(() =>

    Math.min(
      this.pagina(),
      this.totalPaginas()
    )
  );

  readonly productosPagina = computed(() => {

    const inicio =
      (this.paginaActual() - 1)
      * this.filasPorPagina();

    return this.productos().slice(
      inicio,
      inicio + this.filasPorPagina()
    );
  });

  ngOnInit(): void {

    this.cargar();
  }

  cargar(): void {

    if (this.cargando()) {
      return;
    }

    this.cargando.set(true);

    this.error.set('');

    this.servicio.obtener()
      .pipe(

        timeout(20000),

        takeUntilDestroyed(this.destroyRef),

        finalize(
          () => this.cargando.set(false)
        )
      )
      .subscribe({

        next: respuesta => {

          this.datos.set(respuesta.reporte);
        },

        error: error => {

          this.error.set(
            obtenerMensajeErrorComun(
              error,
              'No se pudo calcular la valorización.'
            )
          );
        }
      });
  }

  buscar(texto: string): void {

    this.busqueda.set(texto);

    this.pagina.set(1);
  }

  cambiarOrden(orden: OrdenValorizacion): void {

    this.orden.set(orden);

    this.pagina.set(1);
  }

  cambiarFiltro(filtro: FiltroProducto): void {

    this.filtro.set(filtro);

    this.pagina.set(1);
  }

  cambiarFilas(cantidad: number): void {

    this.filasPorPagina.set(Number(cantidad));

    this.pagina.set(1);
  }

  cambiarPagina(direccion: number): void {

    this.pagina.set(
      Math.max(
        1,
        Math.min(
          this.paginaActual() + direccion,
          this.totalPaginas()
        )
      )
    );
  }

  porcentaje(
    cantidad: number,
    total: number
  ): number {

    return total > 0
      ? cantidad / total * 100
      : 0;
  }

  puesto(indice: number): number {

    return (
      (this.paginaActual() - 1)
      * this.filasPorPagina()
    ) + indice + 1;
  }

  moneda(valor: number): string {

    return new Intl.NumberFormat(
      'es-PE',
      {
        style: 'currency',
        currency: 'PEN',
        minimumFractionDigits: 2
      }
    ).format(valor ?? 0);
  }

  private normalizar(texto: string): string {

    return String(texto ?? '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .trim();
  }
}