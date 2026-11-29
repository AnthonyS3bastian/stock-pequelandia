import { EstadoVistaComponent } from '../../../../shared/components/estado-vista/estado-vista';

import {
  Component,
  DestroyRef,
  OnInit,
  OnDestroy,
  TemplateRef,
  computed,
  inject,
  signal
} from '@angular/core';

import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';

import {
  takeUntilDestroyed
} from '@angular/core/rxjs-interop';

import {
  finalize,
  timeout
} from 'rxjs';

import {
  MatIconModule
} from '@angular/material/icon';

import {
  MatButtonModule
} from '@angular/material/button';

import {
  MatDialog,
  MatDialogModule,
  MatDialogRef
} from '@angular/material/dialog';

import {
  MatProgressSpinnerModule
} from '@angular/material/progress-spinner';

import {
  AuthService
} from '../../../../core/services/auth.service';

import {
  NotificacionService
} from '../../../../core/services/notificacion.service';

import {
  obtenerMensajeErrorComun
} from '../../../../core/utils/errores';

import {
  GraficoVentasComponent
} from '../../../reportes/components/grafico-ventas/grafico-ventas';

import {
  Dashboard,
  DashboardService,
  TipoAlerta
} from '../../services/dashboard.service';

type FiltroAlerta = TipoAlerta | 'todos';

@Component({
  selector: 'app-dashboard',
  standalone: true,

  imports: [
    EstadoVistaComponent,
    CommonModule,
    FormsModule,
    MatIconModule,
    MatButtonModule,
    MatDialogModule,
    MatProgressSpinnerModule,
    GraficoVentasComponent
  ],

  templateUrl: './dashboard.html',
  styleUrl: './dashboard.scss'
})
export class DashboardComponent
implements OnInit, OnDestroy {

  private readonly servicio = inject(DashboardService);

  private readonly auth = inject(AuthService);

  private readonly router = inject(Router);

  private readonly dialog = inject(MatDialog);

  private readonly notificacion =
    inject(NotificacionService);

  private readonly destroyRef = inject(DestroyRef);

  private temporizador:
    ReturnType<typeof setInterval> | null = null;

  private dialogo:
    MatDialogRef<unknown> | null = null;

  readonly dashboard = signal<Dashboard | null>(null);

  readonly actualizando = signal(false);

  readonly error = signal('');

  readonly ultimaActualizacion = signal<Date | null>(null);

  readonly filtro = signal<FiltroAlerta>('todos');

  readonly busqueda = signal('');

  readonly categoriasAlertas: {
    tipo: TipoAlerta;
    titulo: string;
    icono: string;
  }[] = [

    {
      tipo: 'vencido',
      titulo: 'Vencidos',
      icono: 'event_busy'
    },
    {
      tipo: 'urgente',
      titulo: 'Vencen en 0–7 días',
      icono: 'warning_amber'
    },
    {
      tipo: 'proximo',
      titulo: 'Vencen en 8–30 días',
      icono: 'event_upcoming'
    },
    {
      tipo: 'agotado',
      titulo: 'Agotados',
      icono: 'inventory_2'
    },
    {
      tipo: 'stock_bajo',
      titulo: 'Stock bajo',
      icono: 'trending_down'
    }
  ];

  readonly esAdministrador = computed(
    () => this.dashboard()?.es_administrador === true
  );

  readonly datosGrafico = computed(
    () => (this.dashboard()?.ventas_semana ?? [])
      .map(dia => ({
        etiqueta: dia.dia,
        valor: dia.total_vendido,
        detalle: `${dia.numero_ventas} ventas`
      }))
  );

  readonly alertasFiltradas = computed(() => {

    const filtro = this.filtro();

    const texto = this.busqueda()
      .trim()
      .toLocaleLowerCase('es-PE');

    return (this.dashboard()?.alertas ?? [])
      .filter(producto => {

        const coincideTipo =
          filtro === 'todos'
          || producto.tipos.includes(filtro);

        const coincideTexto =
          !texto
          || producto.nombre_producto
            .toLocaleLowerCase('es-PE')
            .includes(texto)
          || String(producto.codigo_producto ?? '')
            .toLowerCase()
            .includes(texto);

        return coincideTipo && coincideTexto;
      });
  });

  get nombreUsuario(): string {

    const usuario = this.auth.getUsuario();

    const nombre = [
      usuario?.personal?.nombre_personal,
      usuario?.personal?.apellido_personal
    ].filter(Boolean).join(' ');

    return nombre
      || usuario?.nombre_usuario
      || 'Usuario';
  }

  ngOnInit(): void {

    this.cargar();

    this.temporizador = setInterval(
      () => this.cargar(),
      60000
    );
  }

  ngOnDestroy(): void {

    if (this.temporizador) {
      clearInterval(this.temporizador);
    }

    this.dialogo?.close();
  }

  cargar(manual = false): void {

    if (this.actualizando()) {
      return;
    }

    this.actualizando.set(true);

    this.servicio.obtenerDashboard()
      .pipe(
        timeout(15000),
        takeUntilDestroyed(this.destroyRef),
        finalize(
          () => this.actualizando.set(false)
        )
      )
      .subscribe({

        next: respuesta => {

          this.dashboard.set(respuesta.dashboard);

          this.error.set('');

          this.ultimaActualizacion.set(new Date());
        },

        error: error => {

          const mensaje = obtenerMensajeErrorComun(
            error,
            'No se pudo actualizar Inicio.'
          );

          this.error.set(mensaje);

          if (manual) {
            this.notificacion.error(mensaje);
          }
        }
      });
  }

  irA(ruta: string): void {

    void this.router.navigate([ruta]);
  }

  abastecer(): void {

    if (!this.esAdministrador()) {
      return;
    }

    void this.router.navigate(
      ['/inventario'],
      {
        queryParams: {
          accion: 'abastecer'
        }
      }
    );
  }

  abrirAlertas(
    plantilla: TemplateRef<unknown>,
    filtro: FiltroAlerta = 'todos'
  ): void {

    if (this.dialogo) {
      return;
    }

    this.filtro.set(filtro);
    this.busqueda.set('');

    this.dialogo = this.dialog.open(
      plantilla,
      {
        width: '850px',
        maxWidth: 'calc(100vw - 24px)',
        maxHeight: 'calc(100dvh - 30px)',
        panelClass: 'confirmacion-pequelandia',
        backdropClass: 'fondo-confirmacion-pequelandia',
        ariaLabel: 'Alertas de inventario',
        autoFocus: 'dialog',
        restoreFocus: true
      }
    );

    this.dialogo.afterClosed()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(
        () => this.dialogo = null
      );
  }

  cerrarAlertas(): void {

    this.dialogo?.close();
  }

  irInventario(
    filtro: FiltroAlerta = 'todos'
  ): void {

    if (!this.esAdministrador()) {
      return;
    }

    this.cerrarAlertas();

    void this.router.navigate(
      ['/inventario'],
      {
        queryParams: {
          vista: 'alertas',
          filtro
        }
      }
    );
  }

  tituloAlerta(tipo: TipoAlerta): string {

    return this.categoriasAlertas
      .find(item => item.tipo === tipo)
      ?.titulo ?? tipo;
  }

  textoCaducidad(dias: number): string {

    if (dias < 0) {

      return `Vencido hace ${Math.abs(dias)} d`;
    }

    if (dias === 0) {
      return 'Vence hoy';
    }

    if (dias === 1) {
      return 'Vence mañana';
    }

    return `Vence en ${dias} días`;
  }

  fechaCorta(fecha: string): string {

    const partes = fecha.substring(0, 10).split('-');

    return `${partes[2]}/${partes[1]}/${partes[0]}`;
  }
}