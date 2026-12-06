import { obtenerMensajeErrorComun } from '../../../../core/utils/errores';

import {
    fechaDesdeISO,
    sumarDiasISO,
    inicioSemanaISO,
    finSemanaISO
} from './semana-fechas';

interface DiaCalendarioSemanal {
    fecha: string;
    numero: number;
    fueraMes: boolean;
    futuro: boolean;
    enSemana: boolean;
    inicioSemana: boolean;
    finSemana: boolean;
    hoy: boolean;
    etiqueta: string;
}

import { EstadoVistaComponent } from '../../../../shared/components/estado-vista/estado-vista';

import { NotificacionService } from '../../../../core/services/notificacion.service';

import {
    CommonModule
} from '@angular/common';

import {
    ChangeDetectorRef,
    Component,
    OnInit,
    inject
} from '@angular/core';


import {
    finalize
} from 'rxjs';

import {
    MatCardModule
} from '@angular/material/card';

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
    MatTableModule
} from '@angular/material/table';

import {
    DetalleVentaReporteComponent
} from '../detalle-venta-reporte/detalle-venta-reporte';

import {
    RankingProductosComponent
} from '../ranking-productos/ranking-productos';

import {
    AccionesReporteComponent
} from '../acciones-reporte/acciones-reporte';

import {
    ReporteExportable
} from '../../services/reporte-exportacion.service';

import {
    GraficoVentasComponent,
    PuntoGraficoVentas
} from '../grafico-ventas/grafico-ventas';

import {
    MejorDiaReporte,
    ProductoRankingReporte,
    ReporteService,
    UltimaVentaReporte,
    VentaPorDiaReporte,
    VentaPorUsuarioReporte
} from '../../services/reporte.service';

@Component({
    selector: 'app-reporte-semanal',
    standalone: true,
    imports: [
    EstadoVistaComponent,
        CommonModule,
        MatCardModule,
        MatIconModule,
        MatProgressSpinnerModule,
        MatSnackBarModule,
        MatTableModule,
        GraficoVentasComponent,
        DetalleVentaReporteComponent,
        RankingProductosComponent,
        AccionesReporteComponent
    ],
    templateUrl: './reporte-semanal.html',
    styleUrl: './reporte-semanal.scss'
})
export class ReporteSemanalComponent
implements OnInit {

    private readonly reporteService =
        inject(ReporteService);

    private readonly snackBar =
        inject(NotificacionService);

    private readonly changeDetectorRef =
        inject(ChangeDetectorRef);

    fechaSeleccionada = '';
    fechaMaxima = '';

    calendarioAbierto = false;
    mesCalendario = '';
    tituloMesCalendario = '';

    readonly nombresDias = [
        'Lun', 'Mar', 'Mie', 'Jue', 'Vie', 'Sab', 'Dom'
    ];

    semanasCalendario: DiaCalendarioSemanal[][] = [];
    inicioSemana = '';
    finSemana = '';

    totalVendido = 0;
    costoEstimado = 0;
    gananciaEstimada = 0;
    ventasRealizadas = 0;
    productosVendidos = 0;
    ticketPromedio = 0;

    metaDiaria = 100;
    metaSemanal = 700;
    porcentajeMeta = 0;
    metaCumplida = false;
    diasMetaCumplida = 0;

    mejorDia:
        MejorDiaReporte | null =
            null;

    rankingProductos:
        ProductoRankingReporte[] = [];

    ventasPorUsuario:
        VentaPorUsuarioReporte[] = [];

    ventasPorDia:
        VentaPorDiaReporte[] = [];

    ultimasVentas:
        UltimaVentaReporte[] = [];

    datosGrafico:
        PuntoGraficoVentas[] = [];

    ventaSeleccionada:
        UltimaVentaReporte | null =
            null;

    cargando = false;

    errorCargaReporte = '';

    reporteExportable: ReporteExportable | null = null;

    columnasDias: string[] = [
        'dia',
        'fecha',
        'ventas',
        'productos',
        'total',
        'meta'
    ];

    columnasVentas: string[] = [
        'fecha',
        'hora',
        'venta',
        'productos',
        'usuario',
        'estado',
        'total'
    ];

    ngOnInit(): void {
        const fechaActualPeru =
            this.obtenerFechaActualPeru();

        this.fechaSeleccionada =
            fechaActualPeru;

        this.fechaMaxima =
            fechaActualPeru;

        this.mesCalendario = fechaActualPeru.slice(0, 7);
        this.construirCalendario();

        this.cargarReporteSemanal();
    }

    get etiquetaSemana(): string {
        if (!this.fechaSeleccionada) {
            return 'Selecciona una semana';
        }

        const formato = new Intl.DateTimeFormat('es-PE', {
            day: 'numeric',
            month: 'short',
            year: 'numeric',
            timeZone: 'UTC'
        });

        const inicio = inicioSemanaISO(this.fechaSeleccionada);
        const fin = finSemanaISO(this.fechaSeleccionada);

        return `${formato.format(fechaDesdeISO(inicio))} — ${formato.format(fechaDesdeISO(fin))}`;
    }

    get esSemanaActual(): boolean {
        return Boolean(
            this.fechaSeleccionada &&
            inicioSemanaISO(this.fechaSeleccionada) ===
            inicioSemanaISO(this.fechaMaxima)
        );
    }

    get puedeAvanzarSemana(): boolean {
        return Boolean(
            this.fechaSeleccionada &&
            sumarDiasISO(
                inicioSemanaISO(this.fechaSeleccionada), 7
            ) <= this.fechaMaxima
        );
    }

    get puedeAvanzarMes(): boolean {
        return this.mesCalendario < this.fechaMaxima.slice(0, 7);
    }

    alternarCalendario(): void {
        if (this.cargando) {
            return;
        }

        this.calendarioAbierto = !this.calendarioAbierto;

        if (this.calendarioAbierto) {
            this.mesCalendario = this.fechaSeleccionada.slice(0, 7);
            this.construirCalendario();
        }
    }

    cerrarCalendario(): void {
        this.calendarioAbierto = false;
    }

    cambiarSemana(desplazamiento: number): void {
        if (this.cargando || !this.fechaSeleccionada) {
            return;
        }

        const nuevaFecha = sumarDiasISO(
            inicioSemanaISO(this.fechaSeleccionada),
            desplazamiento * 7
        );

        this.seleccionarFechaSemana(nuevaFecha);
    }

    seleccionarSemanaActual(): void {
        this.seleccionarFechaSemana(this.fechaMaxima);
    }

    seleccionarDiaCalendario(fecha: string): void {
        this.seleccionarFechaSemana(fecha);
    }

    private seleccionarFechaSemana(fecha: string): void {
        if (!fecha || this.cargando) {
            return;
        }

        if (fecha > this.fechaMaxima) {
            this.mostrarMensaje(
                'No se pueden consultar fechas futuras.'
            );
            return;
        }

        const semanaAnterior = this.fechaSeleccionada
            ? inicioSemanaISO(this.fechaSeleccionada)
            : '';

        const semanaNueva = inicioSemanaISO(fecha);

        this.fechaSeleccionada = fecha;
        this.mesCalendario = fecha.slice(0, 7);
        this.calendarioAbierto = false;

        this.construirCalendario();

        if (
            semanaAnterior !== semanaNueva ||
            this.errorCargaReporte
        ) {
            this.cargarReporteSemanal();
        }
    }

    cambiarMesCalendario(desplazamiento: number): void {
        if (
            this.cargando ||
            (desplazamiento > 0 && !this.puedeAvanzarMes)
        ) {
            return;
        }

        const [anio, mes] = this.mesCalendario
            .split('-')
            .map(Number);

        const nuevoMes = new Date(
            Date.UTC(anio, mes - 1 + desplazamiento, 1, 12)
        );

        this.mesCalendario = nuevoMes
            .toISOString()
            .slice(0, 7);

        this.construirCalendario();
    }

    private construirCalendario(): void {
        if (!this.mesCalendario) {
            return;
        }

        const [anio, mes] = this.mesCalendario
            .split('-')
            .map(Number);

        const primerDia = `${this.mesCalendario}-01`;

        const ultimoDia = new Date(
            Date.UTC(anio, mes, 0, 12)
        ).toISOString().slice(0, 10);

        const fechaMes = fechaDesdeISO(primerDia);

        const nombreMes = new Intl.DateTimeFormat('es-PE', {
            month: 'long',
            year: 'numeric',
            timeZone: 'UTC'
        }).format(fechaMes);

        this.tituloMesCalendario =
            nombreMes.charAt(0).toUpperCase() +
            nombreMes.slice(1);

        const inicioSeleccion = inicioSemanaISO(
            this.fechaSeleccionada
        );

        const finSeleccion = finSemanaISO(
            this.fechaSeleccionada
        );

        const formatoDia = new Intl.DateTimeFormat('es-PE', {
            weekday: 'long',
            day: 'numeric',
            month: 'long',
            year: 'numeric',
            timeZone: 'UTC'
        });

        this.semanasCalendario = [];

        let lunes = inicioSemanaISO(primerDia);

        while (lunes <= ultimoDia) {
            const fila: DiaCalendarioSemanal[] = [];

            for (let indice = 0; indice < 7; indice++) {
                const fecha = sumarDiasISO(lunes, indice);

                fila.push({
                    fecha,
                    numero: Number(fecha.slice(8, 10)),
                    fueraMes: fecha.slice(0, 7) !== this.mesCalendario,
                    futuro: fecha > this.fechaMaxima,
                    enSemana:
                        fecha >= inicioSeleccion &&
                        fecha <= finSeleccion,
                    inicioSemana: fecha === inicioSeleccion,
                    finSemana: fecha === finSeleccion,
                    hoy: fecha === this.fechaMaxima,
                    etiqueta: formatoDia.format(fechaDesdeISO(fecha))
                });
            }

            this.semanasCalendario.push(fila);
            lunes = sumarDiasISO(lunes, 7);
        }
    }

    cargarReporteSemanal(): void {
        if (
            !this.fechaSeleccionada
            || this.cargando
        ) {
            return;
        }

        this.errorCargaReporte = '';

        this.reporteExportable = null;

        this.cargando = true;

        this.changeDetectorRef
            .detectChanges();

        this.reporteService
            .obtenerReporteSemanal(
                this.fechaSeleccionada
            )
            .pipe(
                finalize(() => {
                    this.cargando = false;

                    this.changeDetectorRef
                        .detectChanges();
                })
            )
            .subscribe({
                next: response => {
                    const reporte =
                        response.reporte;

                    this.inicioSemana =
                        reporte.inicio_semana;

                    this.finSemana =
                        reporte.fin_semana;

                    this.totalVendido =
                        reporte.total_vendido;

                    this.costoEstimado =
                        reporte.costo_estimado;

                    this.gananciaEstimada =
                        reporte.ganancia_estimada;

                    this.ventasRealizadas =
                        reporte.numero_ventas;

                    this.productosVendidos =
                        reporte.productos_vendidos;

                    this.ticketPromedio =
                        reporte.ticket_promedio;

                    this.metaDiaria =
                        reporte.meta_diaria;

                    this.metaSemanal =
                        reporte.meta_semanal;

                    this.porcentajeMeta =
                        reporte.porcentaje_meta;

                    this.metaCumplida =
                        reporte.meta_cumplida;

                    this.diasMetaCumplida =
                        reporte.dias_meta_cumplida;

                    this.mejorDia =
                        reporte.mejor_dia;

                    this.rankingProductos =
                        reporte.ranking_productos ?? [];

                    this.ventasPorUsuario =
                        reporte.ventas_por_usuario;

                    this.ventasPorDia =
                        reporte.ventas_por_dia;

                    this.ultimasVentas =
                        reporte.ultimas_ventas;

                    this.datosGrafico =
                        reporte.ventas_por_dia.map(
                            item => ({
                                etiqueta:
                                    item.dia.substring(
                                        0,
                                        3
                                    ),

                                valor:
                                    item.total_vendido,

                                detalle:
                                    `${item.numero_ventas} ventas`
                            })
                        );

                    this.ventaSeleccionada =
                        null;

                    this.reporteExportable = reporte;

                    this.changeDetectorRef
                        .detectChanges();
                },

                error: error => {
                    this.limpiarReporte();

                    this.errorCargaReporte =
                        obtenerMensajeErrorComun(
                            error,
                            ''
                        );

                    this.changeDetectorRef
                        .detectChanges();
                }
            });
    }

    verVenta(
        venta: UltimaVentaReporte
    ): void {
        this.ventaSeleccionada =
            venta;
    }

    cerrarDetalleVenta(): void {
        this.ventaSeleccionada =
            null;
    }

    private limpiarReporte(): void {

        this.reporteExportable = null;
        this.inicioSemana = '';
        this.finSemana = '';
        this.totalVendido = 0;
        this.costoEstimado = 0;
        this.gananciaEstimada = 0;
        this.ventasRealizadas = 0;
        this.productosVendidos = 0;
        this.ticketPromedio = 0;
        this.porcentajeMeta = 0;
        this.metaCumplida = false;
        this.diasMetaCumplida = 0;
        this.mejorDia = null;
        this.rankingProductos = [];
        this.ventasPorUsuario = [];
        this.ventasPorDia = [];
        this.ultimasVentas = [];
        this.datosGrafico = [];
        this.ventaSeleccionada = null;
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

    private obtenerFechaActualPeru():
        string {
        return new Intl.DateTimeFormat(
            'en-CA',
            {
                timeZone:
                    'America/Lima',

                year:
                    'numeric',

                month:
                    '2-digit',

                day:
                    '2-digit'
            }
        ).format(
            new Date()
        );
    }
}
