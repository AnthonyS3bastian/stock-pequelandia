import { EstadoVistaComponent } from '../../../../shared/components/estado-vista/estado-vista';

import {
  ConfirmacionService
} from '../../../../core/services/confirmacion.service';

import { obtenerMensajeErrorComun } from '../../../../core/utils/errores';

import { NotificacionService } from '../../../../core/services/notificacion.service';

import {
  ChangeDetectorRef,
  Component,
  ElementRef,
  OnInit,
  ViewChild,
  inject
} from '@angular/core';

import {
  CommonModule
} from '@angular/common';

import {
  FormBuilder,
  ReactiveFormsModule,
  Validators
} from '@angular/forms';

import {
  MatFormFieldModule
} from '@angular/material/form-field';

import {
  MatIconModule
} from '@angular/material/icon';

import {
  MatInputModule
} from '@angular/material/input';

import {
  MatProgressSpinnerModule
} from '@angular/material/progress-spinner';

import {
  MatSelectModule
} from '@angular/material/select';

import {
  MatSnackBarModule
} from '@angular/material/snack-bar';

import {
  finalize
} from 'rxjs';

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

@Component({
  selector: 'app-categorias',
  standalone: true,
  imports: [
    EstadoVistaComponent,
    CommonModule,
    ReactiveFormsModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatProgressSpinnerModule,
    MatSelectModule,
    MatSnackBarModule
  ],
  templateUrl: './categorias.html',
  styleUrl: './categorias.scss'
})
export class CategoriasComponent
implements OnInit {

  @ViewChild(
    'nombreCategoriaInput'
  )
  nombreCategoriaInput?:
    ElementRef<HTMLInputElement>;

  private readonly fb =
    inject(FormBuilder);

  private readonly categoriaService =
    inject(CategoriaService);

  private readonly confirmacion =
    inject(ConfirmacionService);

  private readonly snackBar =
    inject(NotificacionService);

  private readonly cdr =
    inject(ChangeDetectorRef);

  categorias: Categoria[] = [];

  textoBusqueda = '';

  filtroEstado:
    FiltroEstado =
      'todos';

  cargando = false;

  errorCarga = false;

  mensajeErrorCarga = '';

  guardando = false;

  cambiandoEstadoId:
    number | null =
      null;

  eliminandoId:
    number | null =
      null;

  formularioAbierto = false;

  categoriaEditando:
    Categoria | null =
      null;

  categoriaAEliminar:
    Categoria | null =
      null;

  readonly categoriaForm =
    this.fb.nonNullable.group({

      nombre_categoria: [
        '',
        [
          Validators.required,
          Validators.maxLength(100)
        ]
      ],

      descripcion_categoria: [
        '',
        [
          Validators.maxLength(255)
        ]
      ],

      estado: [
        true,
        [
          Validators.required
        ]
      ]

    });

  ngOnInit(): void {

    this.obtenerCategorias();

  }

  get categoriasFiltradas():
    Categoria[] {

    const texto =
      this.normalizarTexto(
        this.textoBusqueda
      );

    return this.categorias.filter(
      categoria => {

        const coincideTexto =
          texto.length === 0
          || this.normalizarTexto(
            categoria.nombre_categoria
          ).includes(texto)
          || this.normalizarTexto(
            categoria.descripcion_categoria
              ?? ''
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

        return (
          coincideTexto
          && coincideEstado
        );

      }
    );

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

  get totalProductosAsociados():
    number {

    return this.categorias.reduce(
      (
        total,
        categoria
      ) =>
        total
        + Number(
          categoria.productos_count
          ?? 0
        ),
      0
    );

  }

  obtenerCategorias(): void {

    if (this.cargando) {

      return;

    }

    this.cargando = true;

    this.errorCarga = false;

    this.categoriaService
      .listar()
      .pipe(
        finalize(() => {

          this.cargando = false;

          this.cdr.detectChanges();

        })
      )
      .subscribe({

        next: response => {

          this.categorias =
            response.data ?? [];

          this.errorCarga = false;

        },

        error: error => {

          console.error(
            'Error al obtener categorias:',
            error
          );

          this.categorias = [];

          this.errorCarga = true;

          this.mensajeErrorCarga =
            obtenerMensajeErrorComun(
              error,
              ''
            );

          this.mostrarMensaje(
            this.obtenerMensajeError(
              error,
              'No se pudieron cargar las categorias.'
            )
          );

        }

      });

  }

  actualizarBusqueda(
    evento: Event
  ): void {

    const input =
      evento.target as
        HTMLInputElement;

    this.textoBusqueda =
      input.value;

  }

  actualizarFiltro(
    evento: Event
  ): void {

    const select =
      evento.target as
        HTMLSelectElement;

    this.filtroEstado =
      select.value as
        FiltroEstado;

  }

  limpiarFiltros(): void {

    this.textoBusqueda = '';

    this.filtroEstado =
      'todos';

  }

  abrirNuevaCategoria(): void {

    this.categoriaEditando =
      null;

    this.categoriaForm.reset({
      nombre_categoria: '',
      descripcion_categoria: '',
      estado: true
    });

    this.categoriaForm
      .markAsPristine();

    this.categoriaForm
      .markAsUntouched();

    this.formularioAbierto =
      true;

    this.enfocarNombreCategoria();

  }

  abrirEditarCategoria(
    categoria: Categoria
  ): void {

    this.categoriaEditando =
      categoria;

    this.categoriaForm.reset({
      nombre_categoria:
        categoria.nombre_categoria,

      descripcion_categoria:
        categoria.descripcion_categoria
        ?? '',

      estado:
        categoria.estado
    });

    this.categoriaForm
      .markAsPristine();

    this.categoriaForm
      .markAsUntouched();

    this.formularioAbierto =
      true;

    this.enfocarNombreCategoria();

  }

  cerrarFormulario(
    forzar = false
  ): void {

    if (
      this.guardando
      && !forzar
    ) {

      return;

    }

    this.formularioAbierto =
      false;

    this.categoriaEditando =
      null;

    this.categoriaForm.reset({
      nombre_categoria: '',
      descripcion_categoria: '',
      estado: true
    });

    this.categoriaForm
      .markAsPristine();

    this.categoriaForm
      .markAsUntouched();

  }

  manejarEnterNombre(
    evento: Event
  ): void {

    evento.preventDefault();

    evento.stopPropagation();

  }

  guardarCategoria(): void {

    if (this.guardando) {

      return;

    }

    const controlNombre =
      this.categoriaForm.controls
        .nombre_categoria;

    if (
      controlNombre.value.trim()
        .length === 0
    ) {

      controlNombre.setErrors({
        required: true
      });

    }

    if (
      this.categoriaForm.invalid
    ) {

      this.categoriaForm
        .markAllAsTouched();

      return;

    }

    const valores =
      this.categoriaForm
        .getRawValue();

    const datos:
      CategoriaPayload = {

        nombre_categoria:
          valores.nombre_categoria
            .trim(),

        descripcion_categoria:
          valores.descripcion_categoria
            .trim()
          || null,

        estado:
          valores.estado

      };

    this.guardando = true;

    const solicitud =
      this.categoriaEditando
      ? this.categoriaService
          .actualizar(
            this.categoriaEditando
              .id_categoria,
            datos
          )
      : this.categoriaService
          .crear(datos);

    solicitud
      .pipe(
        finalize(() => {

          this.guardando = false;

          this.cdr.detectChanges();

        })
      )
      .subscribe({

        next: response => {

          this.cerrarFormulario(true);

          this.mostrarMensaje(
            response.mensaje
          );

          this.obtenerCategorias();

        },

        error: error => {

          console.error(
            'Error al guardar categoria:',
            error
          );

          this.mostrarMensaje(
            this.obtenerMensajeError(
              error,
              'No se pudo guardar la categoria.'
            )
          );

        }

      });

  }

  async cambiarEstado(
    categoria: Categoria
  ): Promise<void> {

    if (
      this.cambiandoEstadoId
        !== null
    ) {

      return;

    }

    if (this.eliminandoId !== null) {
      return;
    }

    const desactivar = categoria.estado;

    const confirmado =
      await this.confirmacion.confirmar({

        titulo: desactivar
          ? 'Desactivar categoría'
          : 'Activar categoría',

        descripcion:
          `¿Deseas ${desactivar ? 'desactivar' : 'activar'} `
          + `la categoría ${categoria.nombre_categoria}?`,

        aviso:
          'Esta operación cambia el estado de la categoría '
          + 'sin eliminar sus productos asociados.',

        textoConfirmar: desactivar
          ? 'Desactivar'
          : 'Activar',

        tipo: desactivar
          ? 'advertencia'
          : 'normal',

        icono: 'category'
      });

    if (
      !confirmado
      || this.cambiandoEstadoId !== null
      || this.eliminandoId !== null
    ) {
      return;
    }

    this.cambiandoEstadoId =
      categoria.id_categoria;

    const datos:
      CategoriaPayload = {

        nombre_categoria:
          categoria.nombre_categoria,

        descripcion_categoria:
          categoria.descripcion_categoria,

        estado:
          !categoria.estado

      };

    this.categoriaService
      .actualizar(
        categoria.id_categoria,
        datos
      )
      .pipe(
        finalize(() => {

          this.cambiandoEstadoId =
            null;

          this.cdr.detectChanges();

        })
      )
      .subscribe({

        next: response => {

          this.reemplazarCategoria(
            response.data
          );

          this.mostrarMensaje(
            response.data.estado
            ? 'Categoria activada correctamente.'
            : 'Categoria desactivada correctamente.'
          );

        },

        error: error => {

          console.error(
            'Error al cambiar estado:',
            error
          );

          this.mostrarMensaje(
            this.obtenerMensajeError(
              error,
              'No se pudo cambiar el estado de la categoria.'
            )
          );

        }

      });

  }

  async solicitarEliminar(
    categoria: Categoria
  ): Promise<void> {

    if (
      this.eliminandoId !== null
      || this.cambiandoEstadoId !== null
    ) {
      return;
    }

    const cantidadProductos =
      Number(
        categoria.productos_count
        ?? 0
      );

    if (
      cantidadProductos > 0
    ) {

      this.snackBar.advertencia(
        'No se puede eliminar la categoría porque tiene '
        + cantidadProductos
        + ' producto(s) asociado(s).'
      );

      return;

    }

    const confirmado =
      await this.confirmacion.confirmar({

        titulo: 'Eliminar categoría',

        descripcion:
          `¿Deseas eliminar la categoría `
          + `${categoria.nombre_categoria}?`,

        aviso:
          'Esta acción es permanente y no se puede deshacer. '
          + 'Solo se permite eliminar categorías sin productos asociados.',

        textoConfirmar: 'Eliminar',

        tipo: 'peligro',

        icono: 'delete_forever'
      });

    if (
      !confirmado
      || this.eliminandoId !== null
      || this.cambiandoEstadoId !== null
    ) {
      return;
    }

    this.categoriaAEliminar =
      categoria;

    this.confirmarEliminacion();

  }

  confirmarEliminacion(): void {

    const categoria =
      this.categoriaAEliminar;

    if (
      !categoria
      || this.eliminandoId
        !== null
    ) {

      return;

    }

    this.eliminandoId =
      categoria.id_categoria;

    this.categoriaService
      .eliminar(
        categoria.id_categoria
      )
      .pipe(
        finalize(() => {

          this.eliminandoId =
            null;

          this.cdr.detectChanges();

        })
      )
      .subscribe({

        next: response => {

          this.categorias =
            this.categorias.filter(
              item =>
                item.id_categoria
                !== categoria
                  .id_categoria
            );

          this.categoriaAEliminar =
            null;

          this.mostrarMensaje(
            response.mensaje
          );

        },

        error: error => {

          console.error(
            'Error al eliminar categoria:',
            error
          );

          this.categoriaAEliminar =
            null;

          this.mostrarMensaje(
            this.obtenerMensajeError(
              error,
              'No se pudo eliminar la categoria.'
            )
          );

          this.obtenerCategorias();

        }

      });

  }

  obtenerTextoProductos(
    categoria: Categoria
  ): string {

    const cantidad =
      Number(
        categoria.productos_count
        ?? 0
      );

    if (cantidad === 1) {

      return '1 producto';

    }

    return `${cantidad} productos`;

  }

  formatearFecha(
    fecha: string
  ): string {

    if (!fecha) {

      return 'Sin fecha';

    }

    const valor =
      new Date(fecha);

    if (
      Number.isNaN(
        valor.getTime()
      )
    ) {

      return 'Sin fecha';

    }

    return new Intl.DateTimeFormat(
      'es-PE',
      {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        timeZone:
          'America/Lima'
      }
    )
      .format(valor)
      .replace(/\./g, '');

  }

  private enfocarNombreCategoria():
    void {

    setTimeout(
      () => {

        this.nombreCategoriaInput
          ?.nativeElement
          .focus();

      },
      100
    );

  }

  private reemplazarCategoria(
    categoriaActualizada:
      Categoria
  ): void {

    this.categorias =
      this.categorias.map(
        categoria =>
          categoria.id_categoria
            === categoriaActualizada
              .id_categoria
          ? categoriaActualizada
          : categoria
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

  private normalizarTexto(
    valor: string
  ): string {

    return valor
      .trim()
      .toLowerCase()
      .normalize('NFD')
      .replace(
        /[\u0300-\u036f]/g,
        ''
      );

  }

}