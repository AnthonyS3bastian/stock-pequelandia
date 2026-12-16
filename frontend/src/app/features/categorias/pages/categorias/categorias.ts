import { textoObligatorio } from '../../../../core/utils/validaciones';

import { aplicarErroresFormulario, mensajeCampo } from '../../../../core/utils/validaciones';

import { MatButtonModule } from '@angular/material/button';

import {
  Component,
  ChangeDetectorRef,
  DestroyRef,
  ElementRef,
  OnInit,
  ViewChild,
  inject
} from '@angular/core';

import { CommonModule } from '@angular/common';

import {
  FormBuilder,
  ReactiveFormsModule,
  Validators
} from '@angular/forms';

import {
  A11yModule
} from '@angular/cdk/a11y';

import {
  MatIconModule
} from '@angular/material/icon';

import {
  MatFormFieldModule
} from '@angular/material/form-field';

import {
  MatInputModule
} from '@angular/material/input';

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
  EstadoVistaComponent
} from '../../../../shared/components/estado-vista/estado-vista';

import {
  ConfirmacionService
} from '../../../../core/services/confirmacion.service';

import {
  NotificacionService
} from '../../../../core/services/notificacion.service';

import {
  obtenerMensajeErrorComun
} from '../../../../core/utils/errores';

import {
  Categoria,
  CategoriaPayload
} from '../../../inventario/interfaces/categoria.interface';

import {
  CategoriaService
} from '../../../inventario/services/categoria';

type FiltroEstado =
  | 'todos'
  | 'activas'
  | 'inactivas';

type VistaDrawer =
  | 'nuevo'
  | 'detalle'
  | 'editar';

@Component({
  selector: 'app-categorias',

  standalone: true,

  imports: [
    MatButtonModule,
    CommonModule,
    ReactiveFormsModule,
    A11yModule,
    MatIconModule,
    MatFormFieldModule,
    MatInputModule,
    MatProgressSpinnerModule,
    EstadoVistaComponent
  ],

  templateUrl: './categorias.html',

  styleUrl: './categorias.scss'
})
export class CategoriasComponent
implements OnInit {

  private readonly fb =
    inject(FormBuilder);

  private readonly servicio =
    inject(CategoriaService);

  private readonly confirmacion =
    inject(ConfirmacionService);

  private readonly notificacion =
    inject(NotificacionService);

  private readonly cdr =
    inject(ChangeDetectorRef);

  private readonly destroyRef =
    inject(DestroyRef);

  @ViewChild('nombreCategoriaInput')
  nombreCategoriaInput?:
    ElementRef<HTMLInputElement>;

  categorias: Categoria[] = [];

  textoBusqueda = '';

  filtroEstado: FiltroEstado = 'todos';

  cargando = false;

  errorCarga = false;

  mensajeErrorCarga = '';

  errorOperacion = '';

  drawerAbierto = false;

  vistaDrawer: VistaDrawer = 'nuevo';

  categoriaSeleccionada: Categoria | null = null;

  guardando = false;

  cambiandoEstado = false;

  eliminando = false;

  confirmando = false;

  private estadoInicial = '';

  readonly mensajeCampo = mensajeCampo;

  readonly categoriaForm =
    this.fb.nonNullable.group({

      nombre_categoria: [
        '',
        [
          textoObligatorio,
          Validators.maxLength(100)
        ]
      ],

      descripcion_categoria: [
        '',
        Validators.maxLength(255)
      ],

      estado: [
        true,
        Validators.required
      ]
    });

  ngOnInit(): void {

    this.obtenerCategorias();
  }

  get ocupado(): boolean {

    return (
      this.guardando
      || this.cambiandoEstado
      || this.eliminando
      || this.confirmando
    );
  }

  get categoriasFiltradas(): Categoria[] {

    const texto =
      this.normalizarTexto(this.textoBusqueda);

    return this.categorias.filter(categoria => {

      const coincideTexto =
        !texto
        || this.normalizarTexto(
          categoria.nombre_categoria
        ).includes(texto)
        || this.normalizarTexto(
          categoria.descripcion_categoria ?? ''
        ).includes(texto);

      const coincideEstado =
        this.filtroEstado === 'todos'
        || (
          this.filtroEstado === 'activas'
          && categoria.estado
        )
        || (
          this.filtroEstado === 'inactivas'
          && !categoria.estado
        );

      return coincideTexto && coincideEstado;
    });
  }

  get totalCategorias(): number {

    return this.categorias.length;
  }

  get totalActivas(): number {

    return this.categorias.filter(
      categoria => categoria.estado
    ).length;
  }

  get totalInactivas(): number {

    return this.categorias.filter(
      categoria => !categoria.estado
    ).length;
  }

  get totalProductosAsociados(): number {

    return this.categorias.reduce(
      (total, categoria) =>
        total + Number(categoria.productos_count ?? 0),
      0
    );
  }

  get cantidadProductosSeleccionados(): number | null {

    const cantidad =
      this.categoriaSeleccionada?.productos_count;

    return cantidad == null
      ? null
      : Number(cantidad);
  }

  get puedeEliminar(): boolean {

    return (
      this.categoriaSeleccionada !== null
      && this.cantidadProductosSeleccionados === 0
      && !this.ocupado
      && !this.cargando
      && !this.errorCarga
    );
  }

  obtenerCategorias(): void {

    if (this.cargando) {
      return;
    }

    this.cargando = true;

    this.errorCarga = false;

    this.mensajeErrorCarga = '';

    this.servicio.listar()
      .pipe(
        timeout(15000),
        takeUntilDestroyed(this.destroyRef),
        finalize(() => {

          this.cargando = false;

          this.cdr.markForCheck();
        })
      )
      .subscribe({

        next: respuesta => {

          this.categorias = respuesta.data ?? [];

          if (
            this.drawerAbierto
            && this.vistaDrawer === 'detalle'
            && this.categoriaSeleccionada
          ) {

            const actualizada = this.categorias.find(
              categoria =>
                categoria.id_categoria
                === this.categoriaSeleccionada?.id_categoria
            );

            if (actualizada) {

              this.categoriaSeleccionada = actualizada;

            } else {

              this.cerrarDirectamente();
            }
          }
        },

        error: error => {

          this.errorCarga = true;

          this.mensajeErrorCarga =
            obtenerMensajeErrorComun(
              error,
              'No se pudieron cargar las categorías.'
            );
        }
      });
  }

  actualizarBusqueda(evento: Event): void {

    this.textoBusqueda =
      (evento.target as HTMLInputElement).value;
  }

  actualizarFiltro(evento: Event): void {

    this.filtroEstado =
      (evento.target as HTMLSelectElement)
        .value as FiltroEstado;
  }

  limpiarFiltros(): void {

    this.textoBusqueda = '';

    this.filtroEstado = 'todos';
  }

  resolverEstadoVacio(): void {

    if (this.totalCategorias === 0) {

      this.abrirNuevaCategoria();

    } else {

      this.limpiarFiltros();
    }
  }

  verInformacion(categoria: Categoria): void {

    if (this.drawerAbierto || this.ocupado) {
      return;
    }

    this.categoriaSeleccionada = categoria;

    this.errorOperacion = '';

    this.vistaDrawer = 'detalle';

    this.drawerAbierto = true;
  }

  abrirNuevaCategoria(): void {

    if (
      this.drawerAbierto
      || this.ocupado
      || this.errorCarga
      || this.cargando
    ) {
      return;
    }

    this.categoriaSeleccionada = null;

    this.errorOperacion = '';

    this.categoriaForm.reset({

      nombre_categoria: '',

      descripcion_categoria: '',

      estado: true
    });

    this.estadoInicial =
      this.obtenerEstadoFormulario();

    this.vistaDrawer = 'nuevo';

    this.drawerAbierto = true;

    this.enfocarNombreCategoria();
  }

  abrirEditarCategoria(): void {

    const categoria = this.categoriaSeleccionada;

    if (!categoria || this.ocupado) {
      return;
    }

    this.errorOperacion = '';

    this.categoriaForm.reset({

      nombre_categoria:
        categoria.nombre_categoria,

      descripcion_categoria:
        categoria.descripcion_categoria ?? '',

      estado:
        categoria.estado
    });

    this.estadoInicial =
      this.obtenerEstadoFormulario();

    this.vistaDrawer = 'editar';

    this.enfocarNombreCategoria();
  }

  private obtenerEstadoFormulario(): string {

    return JSON.stringify(
      this.categoriaForm.getRawValue()
    );
  }

  private tieneCambios(): boolean {

    return (
      this.vistaDrawer !== 'detalle'
      && this.obtenerEstadoFormulario()
        !== this.estadoInicial
    );
  }

  async solicitarSalida(
    destino: 'volver' | 'cerrar'
  ): Promise<void> {

    if (this.ocupado) {
      return;
    }

    if (this.tieneCambios()) {

      this.confirmando = true;

      let confirmado = false;

      try {

        confirmado =
          await this.confirmacion.confirmar({

            titulo: 'Cambios sin guardar',

            descripcion:
              'Has modificado los datos de la categoría. ¿Deseas salir sin guardar?',

            aviso:
              'Los cambios realizados serán descartados.',

            textoConfirmar:
              'Salir sin guardar',

            textoCancelar:
              'Seguir editando',

            tipo: 'advertencia',

            icono: 'warning_amber'
          });

      } finally {

        this.confirmando = false;

        this.cdr.markForCheck();
      }

      if (!confirmado) {
        return;
      }
    }

    if (
      destino === 'volver'
      && this.vistaDrawer === 'editar'
      && this.categoriaSeleccionada
    ) {

      this.errorOperacion = '';

      this.vistaDrawer = 'detalle';

      this.cdr.markForCheck();

      return;
    }

    this.cerrarDirectamente();
  }

  private cerrarDirectamente(): void {

    this.drawerAbierto = false;

    this.categoriaSeleccionada = null;

    this.errorOperacion = '';

    this.vistaDrawer = 'nuevo';

    this.categoriaForm.reset({

      nombre_categoria: '',

      descripcion_categoria: '',

      estado: true
    });

    this.estadoInicial =
      this.obtenerEstadoFormulario();

    this.cdr.markForCheck();
  }

  manejarEnterNombre(evento: Event): void {

    evento.preventDefault();

    evento.stopPropagation();
  }

  guardarCategoria(): void {

    if (
      this.ocupado
      || this.vistaDrawer === 'detalle'
    ) {
      return;
    }

    const nombre =
      this.categoriaForm.controls.nombre_categoria;

    if (!nombre.value.trim()) {

      nombre.setErrors({

        required: true
      });
    }

    if (this.categoriaForm.invalid) {

      this.categoriaForm.markAllAsTouched();

      this.notificacion.advertencia(
        'Revisa los campos marcados en el formulario.'
      );

      return;
    }

    const valores = this.categoriaForm.getRawValue();

    const editando = this.vistaDrawer === 'editar';

    const categoria = this.categoriaSeleccionada;

    if (editando && !categoria) {
      return;
    }

    const datos: CategoriaPayload = {

      nombre_categoria:
        valores.nombre_categoria.trim(),

      descripcion_categoria:
        valores.descripcion_categoria.trim() || null,

      estado: editando && categoria
        ? categoria.estado
        : valores.estado
    };

    this.guardando = true;

    this.errorOperacion = '';

    const solicitud = editando && categoria

      ? this.servicio.actualizar(
          categoria.id_categoria,
          datos
        )

      : this.servicio.crear(datos);

    solicitud
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => {

          this.guardando = false;

          this.cdr.markForCheck();
        })
      )
      .subscribe({

        next: respuesta => {

          this.notificacion.exito(
            respuesta.mensaje
            || (
              editando
                ? 'Categoría actualizada correctamente.'
                : 'Categoría registrada correctamente.'
            )
          );

          this.cerrarDirectamente();

          this.obtenerCategorias();
        },

        error: error => {

          aplicarErroresFormulario(
            this.categoriaForm,
            error
          );

          this.mostrarError(
            error,
            'No se pudo guardar la categoría.'
          );
        }
      });
  }

  async cambiarEstado(): Promise<void> {

    const categoria = this.categoriaSeleccionada;

    if (
      !categoria
      || this.ocupado
      || this.vistaDrawer !== 'detalle'
      || this.cargando
      || this.errorCarga
    ) {
      return;
    }

    const desactivar = categoria.estado;

    this.confirmando = true;

    let confirmado = false;

    try {

      confirmado =
        await this.confirmacion.confirmar({

          titulo: desactivar
            ? 'Desactivar categoría'
            : 'Activar categoría',

          descripcion:
            `¿Deseas ${desactivar ? 'desactivar' : 'activar'} la categoría ${categoria.nombre_categoria}?`,

          aviso:
            'Se modificará el estado de la categoría sin eliminar sus productos asociados.',

          textoConfirmar: desactivar
            ? 'Desactivar'
            : 'Activar',

          textoCancelar: 'Cancelar',

          tipo: desactivar
            ? 'advertencia'
            : 'normal',

          icono: desactivar
            ? 'block'
            : 'check_circle'
        });

    } finally {

      this.confirmando = false;

      this.cdr.markForCheck();
    }

    if (!confirmado || this.ocupado) {
      return;
    }

    this.cambiandoEstado = true;

    this.errorOperacion = '';

    this.cdr.markForCheck();

    this.servicio.actualizar(
      categoria.id_categoria,
      {
        nombre_categoria:
          categoria.nombre_categoria,

        descripcion_categoria:
          categoria.descripcion_categoria,

        estado:
          !categoria.estado
      }
    )
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => {

          this.cambiandoEstado = false;

          this.cdr.markForCheck();
        })
      )
      .subscribe({

        next: respuesta => {

          this.reemplazarCategoria(respuesta.data);

          this.notificacion.exito(
            respuesta.data.estado
              ? 'Categoría activada correctamente.'
              : 'Categoría desactivada correctamente.'
          );
        },

        error: error => {

          this.mostrarError(
            error,
            'No se pudo cambiar el estado de la categoría.'
          );
        }
      });
  }

  async solicitarEliminar(): Promise<void> {

    const categoria = this.categoriaSeleccionada;

    if (!categoria || !this.puedeEliminar) {
      return;
    }

    this.confirmando = true;

    let confirmado = false;

    try {

      confirmado =
        await this.confirmacion.confirmar({

          titulo: 'Eliminar categoría',

          descripcion:
            `¿Deseas eliminar la categoría ${categoria.nombre_categoria}?`,

          aviso:
            'Esta acción es permanente y no se puede deshacer. Solo se pueden eliminar categorías sin productos asociados.',

          textoConfirmar:
            'Eliminar',

          textoCancelar:
            'Cancelar',

          tipo: 'peligro',

          icono: 'delete_forever'
        });

    } finally {

      this.confirmando = false;

      this.cdr.markForCheck();
    }

    if (!confirmado || !this.puedeEliminar) {
      return;
    }

    this.eliminando = true;

    this.errorOperacion = '';

    this.cdr.markForCheck();

    this.servicio.eliminar(categoria.id_categoria)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => {

          this.eliminando = false;

          this.cdr.markForCheck();
        })
      )
      .subscribe({

        next: respuesta => {

          this.categorias =
            this.categorias.filter(
              item =>
                item.id_categoria
                !== categoria.id_categoria
            );

          this.notificacion.exito(
            respuesta.mensaje
            || 'Categoría eliminada correctamente.'
          );

          this.cerrarDirectamente();
        },

        error: error => {

          this.mostrarError(
            error,
            'No se pudo eliminar la categoría.'
          );

          this.obtenerCategorias();
        }
      });
  }

  obtenerTextoProductos(categoria: Categoria): string {

    if (categoria.productos_count == null) {
      return 'No disponible';
    }

    const cantidad = Number(categoria.productos_count);

    return cantidad === 1
      ? '1 producto'
      : `${cantidad} productos`;
  }

  formatearFecha(fecha: string): string {

    if (!fecha) {
      return 'Sin fecha';
    }

    const valor = new Date(fecha);

    if (Number.isNaN(valor.getTime())) {
      return 'Sin fecha';
    }

    return new Intl.DateTimeFormat(
      'es-PE',
      {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        timeZone: 'America/Lima'
      }
    ).format(valor);
  }

  private reemplazarCategoria(
    actualizada: Categoria
  ): void {

    this.categorias =
      this.categorias.map(
        categoria =>
          categoria.id_categoria
          === actualizada.id_categoria
            ? actualizada
            : categoria
      );

    if (
      this.categoriaSeleccionada?.id_categoria
      === actualizada.id_categoria
    ) {

      this.categoriaSeleccionada = actualizada;
    }

    this.cdr.markForCheck();
  }

  private mostrarError(
    error: unknown,
    contexto: string
  ): void {

    this.errorOperacion =
      obtenerMensajeErrorComun(error, contexto);

    this.notificacion.error(this.errorOperacion);

    this.cdr.markForCheck();
  }

  private enfocarNombreCategoria(): void {

    this.cdr.markForCheck();

    setTimeout(() => {

      this.nombreCategoriaInput?.nativeElement.focus();

    }, 100);
  }

  private normalizarTexto(valor: string): string {

    return valor
      .trim()
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');
  }
}