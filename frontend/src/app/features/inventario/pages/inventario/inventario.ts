import { EstadoVistaComponent } from '../../../../shared/components/estado-vista/estado-vista';

import { ValorizacionComponent } from '../../components/valorizacion/valorizacion';

import { ActivatedRoute } from '@angular/router';

import {
  ConfirmacionService
} from '../../../../core/services/confirmacion.service';

import { obtenerMensajeErrorComun } from '../../../../core/utils/errores';

import { NotificacionService } from '../../../../core/services/notificacion.service';

import {
  ChangeDetectorRef,
  Component,
  OnInit,
  inject
} from '@angular/core';

import {
  CommonModule
} from '@angular/common';

import {
  FormsModule
} from '@angular/forms';

import {
  MatSidenavModule
} from '@angular/material/sidenav';

import {
  MatIconModule
} from '@angular/material/icon';

import {
  MatProgressSpinnerModule
} from '@angular/material/progress-spinner';

import {
  MatSnackBarModule
} from '@angular/material/snack-bar';

import {
  finalize
} from 'rxjs';

import {
  Categoria
} from '../../interfaces/categoria.interface';

import {
  Producto
} from '../../interfaces/producto.interface';

import {
  resumirCaducidad
} from '../../utils/caducidad';

import {
  CategoriaService
} from '../../services/categoria';

import {
  ProductoService
} from '../../services/producto';

import {
  AuthService
} from '../../../../core/services/auth.service';

import {
  DrawerProductoComponent
} from '../../components/drawer-producto/drawer-producto';

import {
  DetalleProductoComponent
} from '../../components/detalle-producto/detalle-producto';

import {
  AbastecerProductosComponent
} from '../../components/abastecer-productos/abastecer-productos';

import {
  EtiquetaProductoComponent
} from '../../components/etiqueta-producto/etiqueta-producto';

type VistaInventario =
  | 'productos'
  | 'alertas'
  | 'valorizacion';

type FiltroDisponibilidad =
  | 'todos'
  | 'disponible'
  | 'stock_bajo'
  | 'agotado'
  | 'urgente'
  | 'por_vencer'
  | 'proximo'
  | 'vencido'
  | 'inactivo';

type ContenidoDrawer =
  | 'nuevo'
  | 'detalle'
  | 'editar'
  | 'abastecimiento'
  | 'etiqueta';

@Component({
  selector: 'app-inventario',
  standalone: true,
  imports: [
    EstadoVistaComponent,
    CommonModule,
    FormsModule,
    MatSidenavModule,
    MatIconModule,
    MatProgressSpinnerModule,
    MatSnackBarModule,
    DrawerProductoComponent,
    DetalleProductoComponent,
    AbastecerProductosComponent,
    EtiquetaProductoComponent,
    ValorizacionComponent
  ],
  templateUrl: './inventario.html',
  styleUrl: './inventario.scss'
})
export class InventarioComponent
implements OnInit {

  private readonly categoriaService =
    inject(CategoriaService);

  private readonly productoService =
    inject(ProductoService);

  private readonly authService =
    inject(AuthService);

  private readonly confirmacion =
    inject(ConfirmacionService);

  private readonly snackBar =
    inject(NotificacionService);

  private readonly cdr =
    inject(ChangeDetectorRef);

  categorias: Categoria[] = [];

  productos: Producto[] = [];

  productoSeleccionado:
    Producto | null = null;

  cargando = false;

  cargandoCategorias = false;

  cargandoDetalle = false;

  buscandoCodigo = false;

  cambiandoEstadoId:
    number | null = null;

  errorCarga = false;

  mensajeErrorCarga = '';

  textoBusqueda = '';

  categoriaSeleccionada = 0;

  estadoSeleccionado = 'todos';

  vistaActual: VistaInventario =
    'productos';

  filtroDisponibilidad:
    FiltroDisponibilidad = 'todos';

  drawerAbierto = false;

  nuevoDesdeAbastecimiento = false;

  productoOrigenAbastecimiento:
    Producto | null = null;

  contenidoDrawer:
    ContenidoDrawer = 'nuevo';

  private readonly rutaActual =
    inject(ActivatedRoute);

  private abrirAbastecimientoInicial = false;

  ngOnInit(): void {

    const parametros =
      this.rutaActual.snapshot.queryParamMap;

    if (parametros.get('vista') === 'alertas') {

      this.vistaActual = 'alertas';

      const filtro = parametros.get('filtro');

      const permitidos: FiltroDisponibilidad[] = [
        'todos',
        'stock_bajo',
        'agotado',
        'urgente',
        'proximo',
        'por_vencer',
        'vencido'
      ];

      if (
        filtro
        && permitidos.includes(
          filtro as FiltroDisponibilidad
        )
      ) {

        this.filtroDisponibilidad =
          filtro as FiltroDisponibilidad;
      }
    }

    this.abrirAbastecimientoInicial =
      parametros.get('accion') === 'abastecer';

    this.obtenerCategorias();

    this.obtenerProductos();

  }

  obtenerCategorias(): void {

    this.cargandoCategorias = true;

    this.categoriaService
      .listar()
      .subscribe({

        next: response => {

          this.categorias =
            response.data ?? [];

          this.cargandoCategorias =
            false;

          this.cdr.detectChanges();

        },

        error: error => {

          console.error(
            'Error al obtener categorías:',
            error
          );

          this.categorias = [];

          this.cargandoCategorias =
            false;

          this.cdr.detectChanges();

        }

      });

  }

  obtenerProductos(): void {

    if (this.cargando) {
      return;
    }

    this.cargando = true;

    this.errorCarga = false;

    this.productoService
      .listar()
      .subscribe({

        next: response => {

          this.productos =
            response.data ?? [];

          this.cargando = false;

          this.errorCarga = false;

          if (this.abrirAbastecimientoInicial) {

            this.abrirAbastecimientoInicial = false;

            this.abrirAbastecimiento();
          }

          this.cdr.detectChanges();

        },

        error: error => {

          console.error(
            'Error al obtener productos:',
            error
          );

          this.productos = [];

          this.cargando = false;

          this.errorCarga = true;

          this.mensajeErrorCarga =
            obtenerMensajeErrorComun(
              error,
              ''
            );

          this.cdr.detectChanges();

        }

      });

  }

  actualizarInventario(): void {

    this.obtenerCategorias();

    this.obtenerProductos();

  }

  get productosFiltrados():
    Producto[] {

    const texto =
      this.normalizarTexto(
        this.textoBusqueda
      );

    return this.productos.filter(
      producto => {

        const nombreProducto =
          this.normalizarTexto(
            producto.nombre_producto
          );

        const codigoProducto =
          this.normalizarTexto(
            producto.codigo_producto
          );

        const codigosBarraProducto =
          this.obtenerCodigosBarraActivos(
            producto
          )
            .map(
              codigo =>
                this.normalizarTexto(
                  codigo
                )
            );

        const nombreCategoria =
          this.normalizarTexto(
            producto.categoria
              ?.nombre_categoria
            ?? ''
          );

        const coincideTexto =
          texto.length === 0
          || nombreProducto.includes(
            texto
          )
          || codigoProducto.includes(
            texto
          )
          || codigosBarraProducto
            .some(
              codigo =>
                codigo.includes(
                  texto
                )
            )
          || nombreCategoria.includes(
            texto
          );

        const coincideCategoria =
          Number(
            this.categoriaSeleccionada
          ) === 0
          || producto.id_categoria
            === Number(
              this.categoriaSeleccionada
            );

        const coincideEstado =
          this.estadoSeleccionado
            === 'todos'
          || (
            this.estadoSeleccionado
              === 'activos'
            && producto.estado
          )
          || (
            this.estadoSeleccionado
              === 'inactivos'
            && !producto.estado
          );

        const coincideVista =
          this.vistaActual
            === 'productos'
          || this.tieneAlerta(
            producto
          );

        const coincideDisponibilidad =
          this.coincideFiltroDisponibilidad(
            producto
          );

        return (
          coincideTexto
          && coincideCategoria
          && coincideEstado
          && coincideVista
          && coincideDisponibilidad
        );

      }
    );

  }

  get esAdministrador(): boolean {

    return this.authService
      .esAdministrador();

  }

  get categoriasDisponibles():
    Categoria[] {

    const idCategoriaActual =
      this.productoSeleccionado
        ?.id_categoria
      ?? null;

    return this.categorias.filter(
      categoria =>
        categoria.estado
        || categoria.id_categoria
          === idCategoriaActual
    );

  }

  get totalProductos(): number {

    return this.productos.length;

  }

  get totalStockBajo(): number {

    return this.productos.filter(
      producto =>
        this.esStockBajo(
          producto
        )
    ).length;

  }

  get totalAgotados(): number {

    return this.productos.filter(
      producto =>
        this.esAgotado(
          producto
        )
    ).length;

  }

  get totalPorVencer(): number {

    return this.productos.filter(
      producto =>
        this.estaProximoAVencer(
          producto
        )
    ).length;

  }

  get totalVencidos(): number {

    return this.productos.filter(
      producto =>
        this.estaVencido(
          producto
        )
    ).length;

  }

  get totalInactivos(): number {

    return this.productos.filter(
      producto =>
        !producto.estado
    ).length;

  }

  get totalAlertas(): number {

    return this.productos.filter(
      producto =>
        this.tieneAlerta(
          producto
        )
    ).length;

  }

  obtenerCodigosBarraActivos(
    producto: Producto
  ): string[] {

    const codigos =
      producto.codigos_barra
      ?? producto.codigosBarra
      ?? [];

    return codigos
      .filter(
        codigo =>
          codigo.estado
          && String(
            codigo.codigo_barra
            ?? ''
          ).trim() !== ''
      )
      .map(
        codigo =>
          String(
            codigo.codigo_barra
          ).trim()
      );

  }

  obtenerCodigoBarraPrincipal(
    producto: Producto
  ): string {

    return (
      this.obtenerCodigosBarraActivos(
        producto
      )[0]
      ?? 'Sin código'
    );

  }

  obtenerCantidadCodigosAdicionales(
    producto: Producto
  ): number {

    return Math.max(
      this.obtenerCodigosBarraActivos(
        producto
      ).length - 1,
      0
    );

  }

  buscarProducto(): void {

    if (
      this.textoBusqueda
        .trim()
        .length === 0
    ) {

      this.filtroDisponibilidad =
        'todos';

    }

  }

  buscarProductoPorCodigoExacto(
    event: Event
  ): void {

    event.preventDefault();

    event.stopPropagation();

    const codigo =
      this.textoBusqueda.trim();

    if (
      codigo.length === 0
      || this.buscandoCodigo
      || this.cargandoDetalle
    ) {
      return;
    }

    this.buscandoCodigo =
      true;

    this.productoService
      .buscarPorCodigo(
        codigo
      )
      .pipe(
        finalize(
          () => {

            this.buscandoCodigo =
              false;

            this.cdr
              .detectChanges();

          }
        )
      )
      .subscribe({

        next: response => {

          const producto =
            response.data;

          if (!producto) {

            this.mostrarMensaje(
              'No se encontró un producto con ese código.'
            );

            return;

          }

          this.textoBusqueda =
            codigo;

          this.vistaActual =
            'productos';

          this.filtroDisponibilidad =
            'todos';

          this.categoriaSeleccionada =
            0;

          this.estadoSeleccionado =
            'todos';

          this.productoSeleccionado =
            producto;

          this.contenidoDrawer =
            'detalle';

          this.drawerAbierto =
            true;

          this.cdr.detectChanges();

        },

        error: error => {

          console.error(
            'Error al buscar producto por código:',
            error
          );

          if (
            error?.status === 404
          ) {

            this.mostrarMensaje(
              'No se encontró un producto con ese código.'
            );

            return;

          }

          this.mostrarMensaje(
            this.obtenerMensajeError(
              error,
              'No se pudo buscar el producto.'
            )
          );

        }

      });

  }

  limpiarBusqueda(): void {

    this.textoBusqueda = '';

  }

  cambiarVista(
    vista: VistaInventario
  ): void {

    this.vistaActual =
      vista;

    this.filtroDisponibilidad =
      'todos';

    this.textoBusqueda = '';

    this.categoriaSeleccionada =
      0;

    this.estadoSeleccionado =
      'todos';

  }

  filtrarPorTarjeta(
    filtro: FiltroDisponibilidad
  ): void {

    this.vistaActual =
      'productos';

    this.filtroDisponibilidad =
      filtro;

  }

  cambiarFiltroDisponibilidad(
    filtro: FiltroDisponibilidad
  ): void {

    this.filtroDisponibilidad =
      filtro;

  }

  limpiarFiltros(): void {

    this.textoBusqueda = '';

    this.categoriaSeleccionada =
      0;

    this.estadoSeleccionado =
      'todos';

    this.filtroDisponibilidad =
      'todos';

  }

  abrirDrawer(): void {

    if (!this.esAdministrador) {

      this.mostrarMensaje(
        'Solo la administradora puede registrar productos.'
      );

      return;

    }

    this.nuevoDesdeAbastecimiento = false;

    this.productoOrigenAbastecimiento = null;

    this.productoSeleccionado =
      null;

    this.contenidoDrawer =
      'nuevo';

    this.drawerAbierto =
      true;

  }

  abrirAbastecimiento(
    producto?: Producto
  ): void {

    if (!this.esAdministrador) {

      this.mostrarMensaje(
        'Solo la administradora puede registrar abastecimientos.'
      );

      return;

    }

    this.nuevoDesdeAbastecimiento = false;

    this.productoOrigenAbastecimiento =
      producto ?? null;

    this.productoSeleccionado =
      producto ?? null;

    this.contenidoDrawer =
      'abastecimiento';

    this.drawerAbierto =
      true;

    this.cdr.detectChanges();

  }

  verInformacion(
    producto: Producto
  ): void {

    if (
      !producto.id_producto
      || this.cargandoDetalle
    ) {
      return;
    }

    this.cargandoDetalle =
      true;

    this.productoService
      .obtenerPorId(
        producto.id_producto
      )
      .subscribe({

        next: response => {

          this.productoSeleccionado =
            response.data;

          this.contenidoDrawer =
            'detalle';

          this.drawerAbierto =
            true;

          this.cargandoDetalle =
            false;

          this.cdr.detectChanges();

        },

        error: error => {

          console.error(
            'Error al obtener producto:',
            error
          );

          this.cargandoDetalle =
            false;

          this.mostrarMensaje(
            'No se pudo obtener la información del producto.'
          );

          this.cdr.detectChanges();

        }

      });

  }

  editarProducto(
    producto: Producto
  ): void {

    if (!this.esAdministrador) {

      this.mostrarMensaje(
        'Solo la administradora puede editar productos.'
      );

      return;

    }

    this.productoSeleccionado =
      producto;

    this.contenidoDrawer =
      'editar';

    this.drawerAbierto =
      true;

    this.cdr.detectChanges();

  }

  abrirEtiquetaProducto(
    producto: Producto
  ): void {

    if (!this.esAdministrador) {

      this.mostrarMensaje(
        'Solo la administradora puede imprimir etiquetas.'
      );

      return;

    }

    this.productoSeleccionado =
      producto;

    this.contenidoDrawer =
      'etiqueta';

    this.drawerAbierto =
      true;

    this.cdr.detectChanges();

  }

  abrirNuevoDesdeAbastecimiento(): void {

    if (
      !this.esAdministrador
      || this.contenidoDrawer !== 'abastecimiento'
    ) {
      return;
    }

    this.nuevoDesdeAbastecimiento = true;

    this.productoSeleccionado = null;

    this.contenidoDrawer = 'nuevo';

    this.drawerAbierto = true;

    this.cdr.detectChanges();
  }

  volverDesdeFormulario(): void {

    if (
      this.contenidoDrawer === 'editar'
      && this.productoSeleccionado
    ) {

      this.contenidoDrawer = 'detalle';

    } else if (
      this.contenidoDrawer === 'nuevo'
      && this.nuevoDesdeAbastecimiento
    ) {

      this.nuevoDesdeAbastecimiento = false;

      this.productoSeleccionado = null;

      this.contenidoDrawer = 'abastecimiento';

    } else {

      return;
    }

    this.drawerAbierto = true;

    this.cdr.detectChanges();
  }

  volverDesdeAbastecimiento(): void {

    if (
      this.contenidoDrawer !== 'abastecimiento'
      || !this.productoOrigenAbastecimiento
    ) {
      return;
    }

    this.productoSeleccionado =
      this.productoOrigenAbastecimiento;

    this.productoOrigenAbastecimiento = null;

    this.contenidoDrawer = 'detalle';

    this.drawerAbierto = true;

    this.cdr.detectChanges();
  }

  volverDesdeEtiqueta(): void {

    if (
      this.contenidoDrawer !== 'etiqueta'
      || !this.productoSeleccionado
    ) {
      return;
    }

    this.contenidoDrawer = 'detalle';

    this.drawerAbierto = true;

    this.cdr.detectChanges();
  }

  productoGuardado(): void {

    this.cerrarDrawer();

    this.obtenerProductos();

  }

  abastecimientoRegistrado(
    producto: Producto
  ): void {

    this.actualizarProductoEnLista(
      producto
    );

    this.cerrarDrawer();

    this.obtenerProductos();

  }

  async cambiarEstadoProducto(
    producto: Producto
  ): Promise<void> {

    if (!this.esAdministrador) {

      this.mostrarMensaje(
        'Solo la administradora puede cambiar el estado del producto.'
      );

      return;

    }

    const idProducto =
      producto.id_producto;

    if (
      !idProducto
      || this.cambiandoEstadoId
        !== null
    ) {
      return;
    }

    const desactivar = producto.estado;

    const confirmado =
      await this.confirmacion.confirmar({

        titulo: desactivar
          ? 'Desactivar producto'
          : 'Activar producto',

        descripcion:
          `¿Deseas ${desactivar ? 'desactivar' : 'activar'} `
          + `${producto.nombre_producto}?`,

        aviso: desactivar
          ? 'El producto dejará de estar disponible para nuevas ventas. Se conservarán sus existencias y su historial.'
          : 'El producto volverá a estar habilitado para la venta, sujeto a su stock y caducidad.',

        textoConfirmar: desactivar
          ? 'Desactivar'
          : 'Activar',

        tipo: desactivar
          ? 'advertencia'
          : 'normal',

        icono: desactivar
          ? 'block'
          : 'inventory_2'
      });

    if (
      !confirmado
      || !this.esAdministrador
      || this.cambiandoEstadoId !== null
    ) {
      return;
    }

    this.cambiandoEstadoId =
      idProducto;

    this.productoService
      .cambiarEstado(
        idProducto
      )
      .pipe(
        finalize(
          () => {

            this.cambiandoEstadoId =
              null;

            this.cdr
              .detectChanges();

          }
        )
      )
      .subscribe({

        next: response => {

          this.actualizarProductoEnLista(
            response.data
          );

          this.productoSeleccionado =
            response.data;

          this.drawerAbierto =
            false;

          this.mostrarMensaje(
            response.mensaje
          );

          this.obtenerProductos();

        },

        error: error => {

          console.error(
            'Error al cambiar estado:',
            error
          );

          this.mostrarMensaje(
            this.obtenerMensajeError(
              error,
              'No se pudo cambiar el estado del producto.'
            )
          );

        }

      });

  }

  cerrarDrawer(): void {

    this.drawerAbierto = false;

    this.productoSeleccionado = null;

    this.productoOrigenAbastecimiento = null;

    this.nuevoDesdeAbastecimiento = false;

    this.cdr.markForCheck();
  }

  tieneAlerta(
    producto: Producto
  ): boolean {

    return (
      producto.estado
      && (
        this.esStockBajo(
          producto
        )
        || this.esAgotado(
          producto
        )
        || this.estaProximoAVencer(
          producto
        )
        || this.estaVencido(
          producto
        )
      )
    );

  }

  esStockBajo(
    producto: Producto
  ): boolean {

    return (
      producto.estado
      && producto.stock_producto > 0
      && producto
        .stock_minimo_producto > 0
      && producto
        .stock_producto
        <= producto
          .stock_minimo_producto
    );

  }

  esAgotado(
    producto: Producto
  ): boolean {

    return (
      producto.estado
      && producto
        .stock_producto === 0
    );

  }

  estaDisponible(
    producto: Producto
  ): boolean {

    return (
      producto.estado
      && producto.stock_producto > 0
      && !this.esStockBajo(
        producto
      )
      && !this.estaVencido(
        producto
      )
      && !this.estaProximoAVencer(
        producto
      )
    );

  }

  estaUrgente(producto: Producto): boolean {

    return producto.estado
      && resumirCaducidad(producto).urgentes > 0;
  }

  estaProximoAVencer(producto: Producto): boolean {

    if (!producto.estado) {
      return false;
    }

    const resumen = resumirCaducidad(producto);

    return resumen.urgentes
      + resumen.porVencer > 0;
  }

  estaVencido(producto: Producto): boolean {

    return producto.estado
      && resumirCaducidad(producto).vencidas > 0;
  }

  obtenerFechaCaducidad(
    producto: Producto
  ): string {

    const fecha = resumirCaducidad(
      producto
    ).fechaMasProxima;

    if (!fecha) {
      return 'No registrada';
    }

    const partes = fecha.split('-');

    return `${partes[2]}/${partes[1]}/${partes[0]}`;
  }

  obtenerTextoAlerta(
    producto: Producto
  ): string {

    const resumen = resumirCaducidad(producto);

    const mensajes: string[] = [];

    if (resumen.vencidas > 0) {

      mensajes.push(
        `Unidades vencidas: ${resumen.vencidas}.`
      );
    }

    if (resumen.urgentes > 0) {

      mensajes.push(
        `${resumen.urgentes} unidades vencen en 7 días o menos.`
      );
    }

    if (resumen.porVencer > 0) {

      mensajes.push(
        `${resumen.porVencer} unidades vencen entre 8 y 30 días.`
      );
    }

    if (this.esAgotado(producto)) {

      mensajes.push(
        'El producto no tiene existencias.'
      );

    } else if (this.esStockBajo(producto)) {

      mensajes.push(
        `Stock actual: ${producto.stock_producto}. `
        + `Mínimo: ${producto.stock_minimo_producto}.`
      );
    }

    return mensajes.join(' ')
      || 'El producto requiere revisión.';
  }

  obtenerTituloAlerta(
    producto: Producto
  ): string {

    if (this.estaVencido(producto)) {
      return 'Lotes vencidos';
    }

    if (this.estaUrgente(producto)) {
      return 'Vencimiento próximo';
    }

    if (this.estaProximoAVencer(producto)) {
      return 'Lotes por vencer';
    }

    if (this.esAgotado(producto)) {
      return 'Producto agotado';
    }

    if (this.esStockBajo(producto)) {
      return 'Stock bajo';
    }

    return 'Alerta de inventario';
  }

  obtenerClaseAlerta(
    producto: Producto
  ): string {

    if (this.estaVencido(producto)) {
      return 'alerta-vencido';
    }

    if (this.estaUrgente(producto)) {
      return 'alerta-urgente';
    }

    if (this.estaProximoAVencer(producto)) {
      return 'alerta-por-vencer';
    }

    if (this.esAgotado(producto)) {
      return 'alerta-agotado';
    }

    if (this.esStockBajo(producto)) {
      return 'alerta-stock-bajo';
    }

    return 'alerta-general';
  }

  obtenerIconoAlerta(
    producto: Producto
  ): string {

    if (this.estaVencido(producto)) {
      return 'event_busy';
    }

    if (this.estaUrgente(producto)) {
      return 'notification_important';
    }

    if (this.estaProximoAVencer(producto)) {
      return 'schedule';
    }

    if (this.esAgotado(producto)) {
      return 'remove_shopping_cart';
    }

    if (this.esStockBajo(producto)) {
      return 'warning';
    }

    return 'notifications';
  }

  obtenerTextoDisponibilidad(
    producto: Producto
  ): string {

    if (!producto.estado) {
      return 'Inactivo';
    }

    if (this.estaVencido(producto)) {
      return 'Lotes vencidos';
    }

    if (this.estaUrgente(producto)) {
      return 'Vence pronto';
    }

    if (this.estaProximoAVencer(producto)) {
      return 'Por vencer';
    }

    if (this.esAgotado(producto)) {
      return 'Agotado';
    }

    if (this.esStockBajo(producto)) {
      return 'Stock bajo';
    }

    return 'Disponible';
  }

  obtenerClaseDisponibilidad(
    producto: Producto
  ): string {

    if (!producto.estado) {
      return 'inactivo';
    }

    if (this.estaVencido(producto)) {
      return 'vencido';
    }

    if (this.estaUrgente(producto)) {
      return 'urgente';
    }

    if (this.estaProximoAVencer(producto)) {
      return 'por-vencer';
    }

    if (this.esAgotado(producto)) {
      return 'agotado';
    }

    if (this.esStockBajo(producto)) {
      return 'stock-bajo';
    }

    return 'disponible';
  }

  obtenerIconoDisponibilidad(
    producto: Producto
  ): string {

    if (!producto.estado) {
      return 'block';
    }

    if (this.tieneAlerta(producto)) {
      return this.obtenerIconoAlerta(producto);
    }

    return 'check_circle';
  }

  formatearPrecio(
    valor: number
  ): string {

    return new Intl.NumberFormat(
      'es-PE',
      {
        style: 'currency',
        currency: 'PEN',
        minimumFractionDigits: 2
      }
    ).format(
      Number(
        valor ?? 0
      )
    );

  }

  private actualizarProductoEnLista(
    productoActualizado: Producto
  ): void {

    this.productos =
      this.productos.map(
        producto => {

          if (
            producto.id_producto
            === productoActualizado
              .id_producto
          ) {

            return productoActualizado;

          }

          return producto;

        }
      );

  }

  private obtenerMensajeError(
    error: any,
    mensajeDefecto: string
  ): string {

    return obtenerMensajeErrorComun(error, mensajeDefecto);

  }

  private mostrarMensaje(
    mensaje: string
  ): void {

    this.snackBar.open(
      mensaje,
      'Cerrar',
      {
        duration: 5000,
        horizontalPosition: 'end',
        verticalPosition: 'top'
      }
    );

  }

  private coincideFiltroDisponibilidad(
    producto: Producto
  ): boolean {

    switch (
      this.filtroDisponibilidad
    ) {

      case 'disponible':

        return this.estaDisponible(
          producto
        );

      case 'stock_bajo':

        return this.esStockBajo(
          producto
        );

      case 'agotado':

        return this.esAgotado(
          producto
        );

      case 'urgente':

        return this.estaUrgente(producto);

      case 'proximo':

        return producto.estado
          && resumirCaducidad(producto).porVencer > 0;

      case 'por_vencer':

        return this.estaProximoAVencer(
          producto
        );

      case 'vencido':

        return this.estaVencido(
          producto
        );

      case 'inactivo':

        return !producto.estado;

      default:

        return true;

    }

  }

  private normalizarTexto(
    valor: string
  ): string {

    return valor
      .trim()
      .toLowerCase()
      .normalize(
        'NFD'
      )
      .replace(
        /[\u0300-\u036f]/g,
        ''
      );

  }

}