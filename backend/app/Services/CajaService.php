<?php

namespace App\Services;

use App\Models\Caja;
use App\Models\MovimientoCaja;
use App\Models\Usuario;
use App\Models\Venta;
use Carbon\CarbonImmutable;
use Carbon\CarbonInterface;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class CajaService
{
    private const ESTADO_ABIERTA =
        'ABIERTA';

    private const ESTADO_CERRADA =
        'CERRADA';

    private const TIPO_INGRESO =
        'INGRESO';

    private const TIPO_EGRESO =
        'EGRESO';

    private const ORIGEN_MANUAL =
        'MANUAL';

    private const ORIGEN_ABASTECIMIENTO =
        'ABASTECIMIENTO';

    public function obtenerEstadoActual():
        array
    {
        $caja =
            Caja::query()
                ->where(
                    'estado_caja',
                    self::ESTADO_ABIERTA
                )
                ->latest(
                    'fecha_apertura'
                )
                ->first();

        if (!$caja) {
            return [
                'caja' => null,
                'resumen' => null,
                'movimientos' => [],
                'ventas' => [],
            ];
        }

        return $this
            ->construirDetalleCaja(
                $caja
            );
    }

    public function abrirCaja(
        Usuario $usuario,
        float $montoInicial
    ): array {
        return DB::transaction(
            function () use (
                $usuario,
                $montoInicial
            ): array {

                $existeCajaAbierta =
                    Caja::query()
                        ->where(
                            'estado_caja',
                            self::ESTADO_ABIERTA
                        )
                        ->lockForUpdate()
                        ->exists();

                if ($existeCajaAbierta) {
                    throw ValidationException
                        ::withMessages([
                            'caja' => [
                                'Ya existe una caja abierta. Debe cerrarla antes de abrir otra.',
                            ],
                        ]);
                }

                $ahora =
                    CarbonImmutable::now(
                        'America/Lima'
                    );

                $caja =
                    Caja::create([
                        'fecha_apertura' =>
                            $ahora,

                        'monto_inicial' =>
                            round(
                                $montoInicial,
                                2
                            ),

                        'estado_caja' =>
                            self::ESTADO_ABIERTA,

                        'id_usuario_apertura' =>
                            $usuario
                                ->id_usuario,
                    ]);

                return $this
                    ->construirDetalleCaja(
                        $caja
                    );
            }
        );
    }

    public function registrarMovimiento(
        Usuario $usuario,
        array $datos
    ): array {
        return DB::transaction(
            function () use (
                $usuario,
                $datos
            ): array {

                $caja =
                    $this
                        ->obtenerCajaAbiertaBloqueada();

                $tipo =
                    strtoupper(
                        trim(
                            (string)
                            $datos[
                                'tipo_movimiento'
                            ]
                        )
                    );

                if (
                    !in_array(
                        $tipo,
                        [
                            self::TIPO_INGRESO,
                            self::TIPO_EGRESO,
                        ],
                        true
                    )
                ) {
                    throw ValidationException
                        ::withMessages([
                            'tipo_movimiento' => [
                                'El tipo de movimiento no es valido.',
                            ],
                        ]);
                }

                MovimientoCaja::create([
                    'id_caja' =>
                        $caja->id_caja,

                    'tipo_movimiento' =>
                        $tipo,

                    'origen_movimiento' =>
                        self::ORIGEN_MANUAL,

                    'id_referencia' =>
                        null,

                    'concepto_movimiento' =>
                        trim(
                            (string)
                            $datos[
                                'concepto_movimiento'
                            ]
                        ),

                    'observacion_movimiento' =>
                        isset(
                            $datos[
                                'observacion_movimiento'
                            ]
                        )
                            ? trim(
                                (string)
                                $datos[
                                    'observacion_movimiento'
                                ]
                            )
                            : null,

                    'monto_movimiento' =>
                        round(
                            (float)
                            $datos[
                                'monto_movimiento'
                            ],
                            2
                        ),

                    'fecha_movimiento' =>
                        CarbonImmutable::now(
                            'America/Lima'
                        ),

                    'id_usuario' =>
                        $usuario
                            ->id_usuario,
                ]);

                return $this
                    ->construirDetalleCaja(
                        $caja->fresh()
                    );
            }
        );
    }

    public function registrarEgresoAbastecimiento(
        Usuario $usuario,
        int $idLoteProducto,
        string $nombreProducto,
        float $monto
    ): ?MovimientoCaja {
        $caja =
            Caja::query()
                ->where(
                    'estado_caja',
                    self::ESTADO_ABIERTA
                )
                ->lockForUpdate()
                ->first();

        /*
         * Si no existe Caja abierta,
         * el abastecimiento no se bloquea.
         */
        if (!$caja) {
            return null;
        }

        $movimientoExistente =
            MovimientoCaja::query()
                ->where(
                    'id_caja',
                    $caja->id_caja
                )
                ->where(
                    'origen_movimiento',
                    self::ORIGEN_ABASTECIMIENTO
                )
                ->where(
                    'id_referencia',
                    $idLoteProducto
                )
                ->first();

        /*
         * Protección contra duplicados.
         */
        if ($movimientoExistente) {
            return $movimientoExistente;
        }

        $monto =
            round(
                $monto,
                2
            );

        if ($monto <= 0) {
            return null;
        }

        return MovimientoCaja::create([
            'id_caja' =>
                $caja->id_caja,

            'tipo_movimiento' =>
                self::TIPO_EGRESO,

            'origen_movimiento' =>
                self::ORIGEN_ABASTECIMIENTO,

            'id_referencia' =>
                $idLoteProducto,

            'concepto_movimiento' =>
                'Abastecimiento - '
                . trim(
                    $nombreProducto
                ),

            'observacion_movimiento' =>
                'Egreso generado automaticamente al registrar el ingreso de mercaderia.',

            'monto_movimiento' =>
                $monto,

            'fecha_movimiento' =>
                CarbonImmutable::now(
                    'America/Lima'
                ),

            'id_usuario' =>
                $usuario
                    ->id_usuario,
        ]);
    }

    public function cerrarCaja(
        Usuario $usuario,
        float $efectivoContado
    ): array {
        return DB::transaction(
            function () use (
                $usuario,
                $efectivoContado
            ): array {

                $caja =
                    $this
                        ->obtenerCajaAbiertaBloqueada();

                $fechaCierre =
                    CarbonImmutable::now(
                        'America/Lima'
                    );

                $resumen =
                    $this
                        ->calcularResumenDinamico(
                            $caja,
                            $fechaCierre
                        );

                $efectivoEsperado =
                    (float)
                    $resumen[
                        'efectivo_esperado'
                    ];

                $efectivoContado =
                    round(
                        $efectivoContado,
                        2
                    );

                $diferencia =
                    round(
                        $efectivoContado
                        - $efectivoEsperado,
                        2
                    );

                $caja->update([
                    'fecha_cierre' =>
                        $fechaCierre,

                    'total_ventas_cierre' =>
                        $resumen[
                            'total_ventas'
                        ],

                    'total_ingresos_cierre' =>
                        $resumen[
                            'otros_ingresos'
                        ],

                    'total_egresos_cierre' =>
                        $resumen[
                            'total_egresos'
                        ],

                    'efectivo_esperado_cierre' =>
                        $efectivoEsperado,

                    'efectivo_contado_cierre' =>
                        $efectivoContado,

                    'diferencia_cierre' =>
                        $diferencia,

                    'estado_caja' =>
                        self::ESTADO_CERRADA,

                    'id_usuario_cierre' =>
                        $usuario
                            ->id_usuario,
                ]);

                return $this
                    ->construirDetalleCaja(
                        $caja->fresh()
                    );
            }
        );
    }

    public function obtenerHistorial(
        int $limite = 30
    ): Collection {
        $limite =
            max(
                1,
                min(
                    $limite,
                    100
                )
            );

        return Caja::query()
            ->with([
                'usuarioApertura.personal',
                'usuarioCierre.personal',
            ])
            ->orderByDesc(
                'fecha_apertura'
            )
            ->limit(
                $limite
            )
            ->get()
            ->map(
                function (
                    Caja $caja
                ): array {

                    return [
                        'caja' =>
                            $caja,

                        'resumen' =>
                            $this
                                ->calcularResumen(
                                    $caja
                                ),
                    ];
                }
            );
    }

    public function obtenerDetalle(
        int $idCaja
    ): array {
        $caja =
            Caja::query()
                ->findOrFail(
                    $idCaja
                );

        return $this
            ->construirDetalleCaja(
                $caja
            );
    }

    private function obtenerCajaAbiertaBloqueada():
        Caja
    {
        $caja =
            Caja::query()
                ->where(
                    'estado_caja',
                    self::ESTADO_ABIERTA
                )
                ->lockForUpdate()
                ->first();

        if (!$caja) {
            throw ValidationException
                ::withMessages([
                    'caja' => [
                        'No existe una caja abierta.',
                    ],
                ]);
        }

        return $caja;
    }

    private function construirDetalleCaja(
        Caja $caja
    ): array {
        $caja->load([
            'usuarioApertura.personal',
            'usuarioCierre.personal',
        ]);

        $movimientos =
            MovimientoCaja::query()
                ->with([
                    'usuario.personal',
                ])
                ->where(
                    'id_caja',
                    $caja->id_caja
                )
                ->orderByDesc(
                    'fecha_movimiento'
                )
                ->get();

        $hasta =
            $caja->fecha_cierre
            ?? CarbonImmutable::now(
                'America/Lima'
            );

        $ventas =
            $this
                ->consultarVentasValidas(
                    $caja,
                    $hasta
                )
                ->map(
                    function (
                        Venta $venta
                    ): array {

                        return [
                            'id_venta' =>
                                $venta
                                    ->id_venta,

                            'numero_comprobante' =>
                                $venta
                                    ->numero_comprobante,

                            'fecha_venta' =>
                                $venta
                                    ->fecha_venta,

                            'total_venta' =>
                                round(
                                    (float)
                                    $venta
                                        ->total_venta,
                                    2
                                ),

                            'usuario' =>
                                $venta
                                    ->usuario
                                    ?->nombre_usuario
                                ?? 'Usuario',
                        ];
                    }
                )
                ->values();

        return [
            'caja' =>
                $caja,

            'resumen' =>
                $this
                    ->calcularResumen(
                        $caja
                    ),

            'movimientos' =>
                $movimientos,

            'ventas' =>
                $ventas,
        ];
    }

    private function calcularResumen(
        Caja $caja
    ): array {
        if (
            $caja->estaCerrada()
            &&
            $caja
                ->efectivo_esperado_cierre
                !== null
        ) {
            $diferencia =
                round(
                    (float)
                    $caja
                        ->diferencia_cierre,
                    2
                );

            return [
                'monto_inicial' =>
                    round(
                        (float)
                        $caja->monto_inicial,
                        2
                    ),

                'total_ventas' =>
                    round(
                        (float)
                        $caja
                            ->total_ventas_cierre,
                        2
                    ),

                'otros_ingresos' =>
                    round(
                        (float)
                        $caja
                            ->total_ingresos_cierre,
                        2
                    ),

                'total_egresos' =>
                    round(
                        (float)
                        $caja
                            ->total_egresos_cierre,
                        2
                    ),

                'efectivo_esperado' =>
                    round(
                        (float)
                        $caja
                            ->efectivo_esperado_cierre,
                        2
                    ),

                'efectivo_contado' =>
                    round(
                        (float)
                        $caja
                            ->efectivo_contado_cierre,
                        2
                    ),

                'diferencia' =>
                    $diferencia,

                'resultado_cierre' =>
                    $this
                        ->resolverResultadoCierre(
                            $diferencia
                        ),
            ];
        }

        return $this
            ->calcularResumenDinamico(
                $caja,
                CarbonImmutable::now(
                    'America/Lima'
                )
            );
    }

    private function calcularResumenDinamico(
        Caja $caja,
        CarbonInterface $hasta
    ): array {
        $ventas =
            $this
                ->consultarVentasValidas(
                    $caja,
                    $hasta
                );

        $totalVentas =
            round(
                (float)
                $ventas
                    ->sum(
                        'total_venta'
                    ),
                2
            );

        $movimientos =
            MovimientoCaja::query()
                ->where(
                    'id_caja',
                    $caja->id_caja
                )
                ->get();

        $otrosIngresos =
            round(
                (float)
                $movimientos
                    ->where(
                        'tipo_movimiento',
                        self::TIPO_INGRESO
                    )
                    ->sum(
                        'monto_movimiento'
                    ),
                2
            );

        $totalEgresos =
            round(
                (float)
                $movimientos
                    ->where(
                        'tipo_movimiento',
                        self::TIPO_EGRESO
                    )
                    ->sum(
                        'monto_movimiento'
                    ),
                2
            );

        $montoInicial =
            round(
                (float)
                $caja->monto_inicial,
                2
            );

        $efectivoEsperado =
            round(
                $montoInicial
                + $totalVentas
                + $otrosIngresos
                - $totalEgresos,
                2
            );

        return [
            'monto_inicial' =>
                $montoInicial,

            'total_ventas' =>
                $totalVentas,

            'otros_ingresos' =>
                $otrosIngresos,

            'total_egresos' =>
                $totalEgresos,

            'efectivo_esperado' =>
                $efectivoEsperado,

            'efectivo_contado' =>
                null,

            'diferencia' =>
                null,

            'resultado_cierre' =>
                'ABIERTA',
        ];
    }

    private function consultarVentasValidas(
        Caja $caja,
        CarbonInterface $hasta
    ): Collection {
        return Venta::query()
            ->with([
                'usuario',
            ])
            ->whereBetween(
                'fecha_venta',
                [
                    $caja
                        ->fecha_apertura,
                    $hasta,
                ]
            )
            ->where(
                'estado_venta',
                'REGISTRADA'
            )
            ->orderByDesc(
                'fecha_venta'
            )
            ->get();
    }

    private function resolverResultadoCierre(
        float $diferencia
    ): string {
        if (
            abs(
                $diferencia
            ) < 0.01
        ) {
            return 'CUADRADA';
        }

        return $diferencia > 0
            ? 'SOBRANTE'
            : 'FALTANTE';
    }
}