<?php

namespace App\Services;

use App\Models\Caja;
use App\Models\Producto;
use App\Models\Usuario;
use App\Models\Venta;
use Carbon\CarbonImmutable;

class DashboardService
{
    private const META_DIARIA = 100.00;

    private const ZONA_HORARIA = 'America/Lima';

    public function obtenerDashboard(
        Usuario $usuario
    ): array {

        $hoy = CarbonImmutable::now(
            self::ZONA_HORARIA
        )->startOfDay();

        $inicioSemana = $hoy->startOfWeek();

        $rol = strtoupper(
            trim((string) $usuario->rol_usuario)
        );

        $administrador = $rol === 'ADMINISTRADOR';

        $consulta = Venta::query()
            ->where(
                'fecha_venta',
                '>=',
                $hoy->toDateTimeString()
            )
            ->where(
                'fecha_venta',
                '<',
                $hoy->addDay()->toDateTimeString()
            );

        if (!$administrador) {
            $consulta->where(
                'id_usuario',
                $usuario->id_usuario
            );
        }

        $ventas = $consulta
            ->with([
                'usuario:id_usuario,nombre_usuario,id_personal',
                'usuario.personal:id_personal,nombre_personal,apellido_personal',
                'detalleVentas:id_detalle_venta,id_venta,id_producto,cantidad_detalle_venta',
                'detalleVentas.producto:id_producto,nombre_producto',
            ])
            ->orderByDesc('fecha_venta')
            ->orderByDesc('id_venta')
            ->get();

        $validas = $ventas->filter(
            fn (Venta $venta) => $venta->estaRegistrada()
        );

        $total = round(
            (float) $validas->sum('total_venta'),
            2
        );

        $unidades = (int) $validas
            ->flatMap(
                fn (Venta $venta) => $venta->detalleVentas
            )
            ->sum('cantidad_detalle_venta');

        $alertas = $this->obtenerAlertas($hoy);

        return [

            'fecha' => $hoy->toDateString(),

            'inicio_semana' =>
                $inicioSemana->toDateString(),

            'fin_semana' =>
                $inicioSemana->addDays(6)->toDateString(),

            'rol_usuario' => $rol,

            'es_administrador' => $administrador,

            'resumen' => [

                'total_vendido_hoy' => $total,

                'ventas_realizadas_hoy' =>
                    $validas->count(),

                'productos_vendidos_hoy' =>
                    $unidades,

                'productos_con_alertas' =>
                    count($alertas['productos']),
            ],

            'resumen_alertas' => $alertas['resumen'],

            'alertas' => $alertas['productos'],

            'caja' => $this->obtenerEstadoCaja(
                $usuario,
                $hoy
            ),

            'meta_diaria' => $administrador
                ? [
                    'meta' => self::META_DIARIA,
                    'vendido_hoy' => $total,
                    'porcentaje' => round(
                        $total / self::META_DIARIA * 100,
                        2
                    ),
                    'cumplida' =>
                        $total >= self::META_DIARIA,
                ]
                : null,

            'ventas_semana' => $administrador
                ? $this->obtenerSemana(
                    $inicioSemana
                )
                : [],

            'ultimas_ventas' => $ventas
                ->take(5)
                ->map(
                    fn (Venta $venta) =>
                        $this->resumirVenta($venta)
                )
                ->values()
                ->all(),
        ];
    }

    private function obtenerAlertas(
        CarbonImmutable $hoy
    ): array {

        $fechaHoy = $hoy->toDateString();

        $limiteUrgente = $hoy
            ->addDays(7)
            ->toDateString();

        $limiteProximo = $hoy
            ->addDays(30)
            ->toDateString();

        $productos = Producto::query()
            ->where('estado', true)
            ->where(function ($consulta) use (
                $limiteProximo
            ) {

                $consulta
                    ->where('stock_producto', '<=', 0)
                    ->orWhereColumn(
                        'stock_producto',
                        '<=',
                        'stock_minimo_producto'
                    )
                    ->orWhereHas(
                        'lotes',
                        function ($lotes) use (
                            $limiteProximo
                        ) {
                            $lotes
                                ->where('estado', true)
                                ->where(
                                    'cantidad_disponible',
                                    '>',
                                    0
                                )
                                ->whereNotNull(
                                    'fecha_caducidad'
                                )
                                ->where(
                                    'fecha_caducidad',
                                    '<=',
                                    $limiteProximo
                                );
                        }
                    );
            })
            ->with([
                'lotes' => function ($consulta) use (
                    $limiteProximo
                ) {

                    $consulta
                        ->select([
                            'id_lote_producto',
                            'id_producto',
                            'cantidad_disponible',
                            'fecha_caducidad',
                        ])
                        ->where('estado', true)
                        ->where(
                            'cantidad_disponible',
                            '>',
                            0
                        )
                        ->whereNotNull(
                            'fecha_caducidad'
                        )
                        ->where(
                            'fecha_caducidad',
                            '<=',
                            $limiteProximo
                        )
                        ->orderBy('fecha_caducidad')
                        ->orderBy('id_lote_producto');
                },
            ])
            ->orderBy('nombre_producto')
            ->get([
                'id_producto',
                'codigo_producto',
                'nombre_producto',
                'stock_producto',
                'stock_minimo_producto',
            ]);

        $resumen = [
            'vencido' => 0,
            'urgente' => 0,
            'proximo' => 0,
            'agotado' => 0,
            'stock_bajo' => 0,
        ];

        $resultado = [];

        $prioridades = [
            'vencido' => 1,
            'urgente' => 2,
            'proximo' => 3,
            'agotado' => 4,
            'stock_bajo' => 5,
        ];

        foreach ($productos as $producto) {

            $tipos = [];

            $lotes = [];

            $cantidades = [
                'vencido' => 0,
                'urgente' => 0,
                'proximo' => 0,
            ];

            $stock = (int) $producto->stock_producto;

            $minimo = (int) $producto->stock_minimo_producto;

            foreach ($producto->lotes as $lote) {

                $fecha = $lote
                    ->fecha_caducidad
                    ->toDateString();

                $tipo = $fecha < $fechaHoy
                    ? 'vencido'
                    : (
                        $fecha <= $limiteUrgente
                            ? 'urgente'
                            : 'proximo'
                    );

                $dias = (int) $hoy->diffInDays(
                    CarbonImmutable::parse(
                        $fecha,
                        self::ZONA_HORARIA
                    )->startOfDay(),
                    false
                );

                $cantidad = (int)
                    $lote->cantidad_disponible;

                $cantidades[$tipo] += $cantidad;

                $lotes[] = [
                    'id_lote_producto' =>
                        (int) $lote->id_lote_producto,

                    'fecha_caducidad' => $fecha,

                    'cantidad' => $cantidad,

                    'dias_restantes' => $dias,

                    'tipo' => $tipo,
                ];
            }

            foreach ($cantidades as $tipo => $cantidad) {

                if ($cantidad > 0) {
                    $tipos[] = $tipo;
                }
            }

            if ($stock <= 0) {

                $tipos[] = 'agotado';

            } elseif (
                $minimo > 0
                && $stock <= $minimo
            ) {

                $tipos[] = 'stock_bajo';
            }

            if (empty($tipos)) {
                continue;
            }

            foreach ($tipos as $tipo) {
                $resumen[$tipo]++;
            }

            $resultado[] = [

                'id_producto' =>
                    (int) $producto->id_producto,

                'codigo_producto' =>
                    $producto->codigo_producto,

                'nombre_producto' =>
                    $producto->nombre_producto,

                'stock_producto' => $stock,

                'stock_minimo_producto' => $minimo,

                'tipos' => $tipos,

                'cantidades' => $cantidades,

                'lotes' => $lotes,

                'prioridad' => min(
                    array_map(
                        fn ($tipo) =>
                            $prioridades[$tipo],
                        $tipos
                    )
                ),
            ];
        }

        usort(
            $resultado,
            fn ($a, $b) =>
                ($a['prioridad'] <=> $b['prioridad'])
                ?: strcasecmp(
                    $a['nombre_producto'],
                    $b['nombre_producto']
                )
        );

        return [
            'resumen' => $resumen,
            'productos' => $resultado,
        ];
    }

    private function obtenerEstadoCaja(
        Usuario $usuario,
        CarbonImmutable $hoy
    ): array {

        $caja = Caja::query()
            ->where('estado_caja', 'ABIERTA')
            ->with([
                'usuarioApertura:id_usuario,nombre_usuario,id_personal',
                'usuarioApertura.personal:id_personal,nombre_personal,apellido_personal',
            ])
            ->latest('fecha_apertura')
            ->first();

        if (!$caja) {

            return [
                'estado' => 'CERRADA',
                'responsable' => null,
                'fecha_apertura' => null,
                'es_responsable' => false,
            ];
        }

        $fecha = substr(
            (string) $caja->getRawOriginal(
                'fecha_apertura'
            ),
            0,
            10
        );

        $pendiente = $fecha !== $hoy->toDateString();

        return [

            'estado' => $pendiente
                ? 'PENDIENTE'
                : 'ABIERTA',

            'responsable' =>
                $this->nombreUsuario(
                    $caja->usuarioApertura
                ),

            'fecha_apertura' => $fecha,

            'es_responsable' =>
                (int) $caja->id_usuario_apertura
                === (int) $usuario->id_usuario,
        ];
    }

    private function obtenerSemana(
        CarbonImmutable $inicio
    ): array {

        $agrupadas = Venta::query()
            ->where('estado_venta', 'REGISTRADA')
            ->where(
                'fecha_venta',
                '>=',
                $inicio->toDateTimeString()
            )
            ->where(
                'fecha_venta',
                '<',
                $inicio->addDays(7)->toDateTimeString()
            )
            ->selectRaw(
                'DATE(fecha_venta) as fecha, '
                . 'SUM(total_venta) as total, '
                . 'COUNT(*) as cantidad'
            )
            ->groupByRaw('DATE(fecha_venta)')
            ->get()
            ->keyBy('fecha');

        $dias = [
            'Lun', 'Mar', 'Mié', 'Jue',
            'Vie', 'Sáb', 'Dom',
        ];

        $resultado = [];

        for ($i = 0; $i < 7; $i++) {

            $fecha = $inicio
                ->addDays($i)
                ->toDateString();

            $registro = $agrupadas->get($fecha);

            $resultado[] = [

                'fecha' => $fecha,

                'dia' => $dias[$i],

                'total_vendido' => round(
                    (float) ($registro->total ?? 0),
                    2
                ),

                'numero_ventas' =>
                    (int) ($registro->cantidad ?? 0),
            ];
        }

        return $resultado;
    }

    private function resumirVenta(
        Venta $venta
    ): array {

        $detalles = $venta->detalleVentas;

        $productos = $detalles
            ->take(3)
            ->map(function ($detalle) {

                $nombre = $detalle
                    ->producto
                    ?->nombre_producto
                    ?? 'Producto no disponible';

                return $nombre
                    . ' x'
                    . $detalle->cantidad_detalle_venta;
            })
            ->implode(', ');

        if ($detalles->count() > 3) {

            $productos .= ' y '
                . ($detalles->count() - 3)
                . ' más';
        }

        $fecha = CarbonImmutable::parse(
            $venta->fecha_venta
        )->setTimezone(self::ZONA_HORARIA);

        return [
            'id_venta' => (int) $venta->id_venta,

            'numero_comprobante' =>
                $venta->numero_comprobante,

            'fecha' => $fecha->toDateString(),

            'hora' => $fecha->format('H:i'),

            'productos' =>
                $productos ?: 'Sin productos',

            'cantidad_productos' =>
                (int) $detalles->sum(
                    'cantidad_detalle_venta'
                ),

            'usuario' =>
                $this->nombreUsuario($venta->usuario),

            'total' =>
                round((float) $venta->total_venta, 2),

            'estado' =>
                $venta->estado_venta,

            'anulada' =>
                $venta->estaAnulada(),
        ];
    }

    private function nombreUsuario(
        ?Usuario $usuario
    ): string {

        if (!$usuario) {
            return 'Usuario no disponible';
        }

        $nombre = trim(
            ($usuario->personal?->nombre_personal ?? '')
            . ' '
            . ($usuario->personal?->apellido_personal ?? '')
        );

        return $nombre !== ''
            ? $nombre
            : $usuario->nombre_usuario;
    }
}