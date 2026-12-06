<?php

namespace App\Services;

use App\Models\Caja;
use App\Models\MovimientoCaja;
use App\Models\Usuario;
use App\Models\Venta;
use Carbon\CarbonImmutable;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class CajaService
{
    private const ZONA_HORARIA = 'America/Lima';

    private const ESTADO_ABIERTA = 'ABIERTA';
    private const ESTADO_CERRADA = 'CERRADA';

    private const TIPO_INGRESO = 'INGRESO';
    private const TIPO_EGRESO = 'EGRESO';

    private const ORIGEN_MANUAL = 'MANUAL';
    private const ORIGEN_ABASTECIMIENTO = 'ABASTECIMIENTO';

    public function obtenerEstadoActual(): array
    {
        $caja = Caja::query()
            ->where('estado_caja', self::ESTADO_ABIERTA)
            ->latest('fecha_apertura')
            ->first();

        if (!$caja) {
            return [
                'caja' => null,
                'resumen' => null,
                'movimientos' => [],
                'ventas' => [],
                'jornada_pendiente' => false,
            ];
        }

        return $this->construirDetalleCaja($caja);
    }

    public function abrirCaja(
        Usuario $usuario,
        float $montoInicial
    ): array {

        return DB::transaction(function () use (
            $usuario,
            $montoInicial
        ): array {

            $this->validarUsuario($usuario);

            $cajas = Caja::query()
                ->where('estado_caja', self::ESTADO_ABIERTA)
                ->lockForUpdate()
                ->get();

            if ($cajas->isNotEmpty()) {

                throw ValidationException::withMessages([
                    'caja' => [
                        'Ya existe una caja abierta. Debe finalizar el turno anterior.',
                    ],
                ]);
            }

            $caja = Caja::create([
                'fecha_apertura' => $this->ahora(),
                'monto_inicial' => round($montoInicial, 2),
                'estado_caja' => self::ESTADO_ABIERTA,
                'id_usuario_apertura' => $usuario->id_usuario,
            ]);

            return $this->construirDetalleCaja($caja);

        }, 3);
    }

    public function registrarMovimiento(
        Usuario $usuario,
        array $datos
    ): array {

        return DB::transaction(function () use (
            $usuario,
            $datos
        ): array {

            $this->validarUsuario($usuario);



            $caja = $this->obtenerCajaAbiertaBloqueada();

            $this->validarJornadaActual($caja);

            $tipo = strtoupper(
                trim((string) $datos['tipo_movimiento'])
            );

            if (!in_array(
                $tipo,
                [self::TIPO_INGRESO, self::TIPO_EGRESO],
                true
            )) {
                throw ValidationException::withMessages([
                    'tipo_movimiento' => [
                        'El tipo de movimiento no es valido.',
                    ],
                ]);
            }

            /*
             * El vendedor opera exclusivamente su turno.
             * El administrador mantiene la supervision.
             */
            if (
                !$this->esAdministrador($usuario)
                && (int) $caja->id_usuario_apertura
                    !== (int) $usuario->id_usuario
            ) {
                throw ValidationException::withMessages([
                    'caja' => [
                        'Solo puedes registrar movimientos en tu propia caja.',
                    ],
                ]);
            }

            $monto = round(
                (float) $datos['monto_movimiento'],
                2
            );

            if ($monto <= 0) {

                throw ValidationException::withMessages([
                    'monto_movimiento' => [
                        'El monto debe ser mayor a cero.',
                    ],
                ]);
            }

            if ($tipo === self::TIPO_EGRESO) {

                $resumen = $this->calcularResumenDinamico($caja);

                $disponibleCentavos = (int) round(
                    (float) $resumen['efectivo_esperado'] * 100
                );

                $egresoCentavos = (int) round(
                    $monto * 100
                );

                if ($egresoCentavos > $disponibleCentavos) {

                    $disponibleTexto = number_format(
                        max(0, $disponibleCentavos) / 100,
                        2,
                        '.',
                        ','
                    );

                    throw ValidationException::withMessages([
                        'monto_movimiento' => [
                            'Efectivo insuficiente. Disponible: S/ '
                            . $disponibleTexto . '.',
                        ],
                    ]);
                }
            }

            MovimientoCaja::create([
                'id_caja' => $caja->id_caja,
                'tipo_movimiento' => $tipo,
                'origen_movimiento' => self::ORIGEN_MANUAL,
                'id_referencia' => null,

                'concepto_movimiento' =>
                    trim((string) $datos['concepto_movimiento']),

                'observacion_movimiento' =>
                    isset($datos['observacion_movimiento'])
                        ? trim((string) $datos['observacion_movimiento'])
                        : null,

                'monto_movimiento' => $monto,
                'fecha_movimiento' => $this->ahora(),
                'id_usuario' => $usuario->id_usuario,
            ]);

            return $this->construirDetalleCaja(
                $caja->fresh()
            );

        }, 3);
    }

    public function registrarEgresoAbastecimiento(
        Usuario $usuario,
        int $idLoteProducto,
        string $nombreProducto,
        float $monto
    ): ?MovimientoCaja {

        $caja = Caja::query()
            ->where('estado_caja', self::ESTADO_ABIERTA)
            ->lockForUpdate()
            ->first();

        if (!$caja) {
            return null;
        }

        $this->validarJornadaActual($caja);

        $existente = MovimientoCaja::query()
            ->where('id_caja', $caja->id_caja)
            ->where(
                'origen_movimiento',
                self::ORIGEN_ABASTECIMIENTO
            )
            ->where('id_referencia', $idLoteProducto)
            ->first();

        if ($existente) {
            return $existente;
        }

        $monto = round($monto, 2);

        if ($monto <= 0) {
            return null;
        }

        return MovimientoCaja::create([
            'id_caja' => $caja->id_caja,
            'tipo_movimiento' => self::TIPO_EGRESO,
            'origen_movimiento' => self::ORIGEN_ABASTECIMIENTO,
            'id_referencia' => $idLoteProducto,

            'concepto_movimiento' =>
                'Abastecimiento - ' . trim($nombreProducto),

            'observacion_movimiento' =>
                'Egreso generado al registrar el ingreso de mercaderia.',

            'monto_movimiento' => $monto,
            'fecha_movimiento' => $this->ahora(),
            'id_usuario' => $usuario->id_usuario,
        ]);
    }

    public function cerrarCaja(
        Usuario $usuario,
        float $efectivoContado,
        ?string $motivoCierre = null
    ): array {

        return DB::transaction(function () use (
            $usuario,
            $efectivoContado,
            $motivoCierre
        ): array {

            $this->validarUsuario($usuario);

            $caja = $this->obtenerCajaAbiertaBloqueada();

            $esResponsable =
                (int) $caja->id_usuario_apertura
                === (int) $usuario->id_usuario;

            $motivoCierre = trim((string) $motivoCierre);

            if (!$esResponsable) {

                if (!$this->esAdministrador($usuario)) {

                    throw ValidationException::withMessages([
                        'caja' => [
                            'Solo el responsable puede cerrar este turno de caja.',
                        ],
                    ]);
                }

                if ($motivoCierre === '') {

                    throw ValidationException::withMessages([
                        'motivo_cierre' => [
                            'Ingrese el motivo del cierre excepcional de esta caja.',
                        ],
                    ]);
                }
            }

            $resumen = $this->calcularResumenDinamico($caja);

            $esperado = (float) $resumen['efectivo_esperado'];

            $contado = round($efectivoContado, 2);

            $diferencia = round($contado - $esperado, 2);

            $caja->forceFill([
                'fecha_cierre' => $this->ahora(),

                'total_ventas_cierre' =>
                    $resumen['total_ventas'],

                'total_ingresos_cierre' =>
                    $resumen['otros_ingresos'],

                'total_egresos_cierre' =>
                    $resumen['total_egresos'],

                'efectivo_esperado_cierre' => $esperado,

                'efectivo_contado_cierre' => $contado,

                'diferencia_cierre' => $diferencia,

                'estado_caja' => self::ESTADO_CERRADA,

                'id_usuario_cierre' => $usuario->id_usuario,

                'motivo_cierre' =>
                    $motivoCierre !== ''
                        ? $motivoCierre
                        : null,
            ])->save();

            return $this->construirDetalleCaja(
                $caja->fresh()
            );

        }, 3);
    }

    public function obtenerHistorial(
        int $limite = 30
    ): Collection {

        return Caja::query()
            ->with([
                'usuarioApertura.personal',
                'usuarioCierre.personal',
            ])
            ->orderByDesc('fecha_apertura')
            ->orderByDesc('id_caja')
            ->limit(max(1, min($limite, 100)))
            ->get()
            ->map(fn (Caja $caja): array => [
                'caja' => $caja,
                'resumen' => $this->calcularResumen($caja),
            ]);
    }

    public function obtenerDetalle(
        int $idCaja
    ): array {

        return $this->construirDetalleCaja(
            Caja::query()->findOrFail($idCaja)
        );
    }

    private function obtenerCajaAbiertaBloqueada(): Caja
    {
        $cajas = Caja::query()
            ->where('estado_caja', self::ESTADO_ABIERTA)
            ->lockForUpdate()
            ->get();

        if ($cajas->isEmpty()) {

            throw ValidationException::withMessages([
                'caja' => [
                    'No existe una caja abierta.',
                ],
            ]);
        }

        if ($cajas->count() > 1) {

            throw ValidationException::withMessages([
                'caja' => [
                    'Existe mas de una caja abierta.',
                ],
            ]);
        }

        return $cajas->first();
    }

    private function construirDetalleCaja(
        Caja $caja
    ): array {

        $caja->load([
            'usuarioApertura.personal',
            'usuarioCierre.personal',
        ]);

        $movimientos = MovimientoCaja::query()
            ->with(['usuario.personal'])
            ->where('id_caja', $caja->id_caja)
            ->orderByDesc('fecha_movimiento')
            ->orderByDesc('id_movimiento_caja')
            ->get();

        /*
         * Mostrar todas las ventas del turno,
         * incluso las anuladas.
         */

        $ventasCaja = Venta::query()
            ->with(['usuario', 'usuarioAnulacion'])
            ->where('id_caja', $caja->id_caja)
            ->orderByDesc('fecha_venta')
            ->orderByDesc('id_venta')
            ->get();

        $reembolsos = MovimientoCaja::query()
            ->where('origen_movimiento', 'ANULACION')
            ->whereIn(
                'id_referencia',
                $ventasCaja->pluck('id_venta')
            )
            ->pluck('id_caja', 'id_referencia');

        $ventas = $ventasCaja->map(
            function (Venta $venta) use ($reembolsos): array {

                return [
                    'id_venta' => $venta->id_venta,

                    'numero_comprobante' =>
                        $venta->numero_comprobante,

                    'fecha_venta' => $venta->fecha_venta,

                    'total_venta' => round(
                        (float) $venta->total_venta,
                        2
                    ),

                    'estado_venta' => $venta->estado_venta,

                    'usuario' =>
                        $venta->usuario?->nombre_usuario
                        ?? 'Usuario',

                    'fecha_anulacion' =>
                        $venta->fecha_anulacion,

                    'usuario_anulacion' =>
                        $venta->usuarioAnulacion?->nombre_usuario,

                    'id_caja_reembolso' =>
                        $reembolsos->get($venta->id_venta),
                ];
            }
        )->values();

        return [
            'caja' => $caja,

            'resumen' => $this->calcularResumen($caja),

            'movimientos' => $movimientos,

            'ventas' => $ventas,

            'jornada_pendiente' =>
                $caja->estaAbierta()
                && $this->esJornadaAnterior($caja),
        ];
    }

    private function calcularResumen(
        Caja $caja
    ): array {

        if (
            $caja->estaCerrada()
            && $caja->efectivo_esperado_cierre !== null
        ) {

            $diferencia = round(
                (float) $caja->diferencia_cierre,
                2
            );

            return [
                'monto_inicial' =>
                    round((float) $caja->monto_inicial, 2),

                'total_ventas' =>
                    round((float) $caja->total_ventas_cierre, 2),

                'otros_ingresos' =>
                    round((float) $caja->total_ingresos_cierre, 2),

                'total_egresos' =>
                    round((float) $caja->total_egresos_cierre, 2),

                'efectivo_esperado' =>
                    round((float) $caja->efectivo_esperado_cierre, 2),

                'efectivo_contado' =>
                    round((float) $caja->efectivo_contado_cierre, 2),

                'diferencia' => $diferencia,

                'resultado_cierre' =>
                    $this->resolverResultadoCierre($diferencia),
            ];
        }

        return $this->calcularResumenDinamico($caja);
    }

    public function calcularResumenDinamico(
        Caja $caja
    ): array {

        /*
         * Las ventas cobradas se conservan.
         *
         * Las anulaciones nuevas tienen un egreso
         * independiente asociado a la devolucion.
         *
         * Las anulaciones antiguas sin egreso
         * mantienen su tratamiento original.
         */

        $totalVentas = round(
            (float) Venta::query()
                ->where('id_caja', $caja->id_caja)
                ->where(function ($consulta): void {

                    $consulta
                        ->where('estado_venta', 'REGISTRADA')
                        ->orWhere(function ($anuladas): void {

                            $anuladas
                                ->where('estado_venta', 'ANULADA')
                                ->whereExists(function ($movimiento): void {

                                    $movimiento
                                        ->selectRaw('1')
                                        ->from('movimiento_caja')
                                        ->whereColumn(
                                            'movimiento_caja.id_referencia',
                                            'venta.id_venta'
                                        )
                                        ->where(
                                            'origen_movimiento',
                                            'ANULACION'
                                        )
                                        ->where(
                                            'tipo_movimiento',
                                            'EGRESO'
                                        );
                                });
                        });
                })
                ->sum('total_venta'),
            2
        );

        $movimientos = MovimientoCaja::query()
            ->where('id_caja', $caja->id_caja)
            ->get();

        $otrosIngresos = round(
            (float) $movimientos
                ->where('tipo_movimiento', self::TIPO_INGRESO)
                ->sum('monto_movimiento'),
            2
        );

        $totalEgresos = round(
            (float) $movimientos
                ->where('tipo_movimiento', self::TIPO_EGRESO)
                ->sum('monto_movimiento'),
            2
        );

        $montoInicial = round(
            (float) $caja->monto_inicial,
            2
        );

        $efectivoEsperado = round(
            $montoInicial
            + $totalVentas
            + $otrosIngresos
            - $totalEgresos,
            2
        );

        return [
            'monto_inicial' => $montoInicial,
            'total_ventas' => $totalVentas,
            'otros_ingresos' => $otrosIngresos,
            'total_egresos' => $totalEgresos,
            'efectivo_esperado' => $efectivoEsperado,
            'efectivo_contado' => null,
            'diferencia' => null,
            'resultado_cierre' => 'ABIERTA',
        ];
    }

    private function validarUsuario(
        Usuario $usuario
    ): void {

        if (
            !$usuario->estado_usuario
            || !in_array(
                strtoupper($usuario->rol_usuario),
                ['ADMINISTRADOR', 'EMPLEADO'],
                true
            )
        ) {

            throw ValidationException::withMessages([
                'usuario' => [
                    'No tiene permisos para operar la caja.',
                ],
            ]);
        }
    }

    private function validarJornadaActual(
        Caja $caja
    ): void {

        if ($this->esJornadaAnterior($caja)) {

            throw ValidationException::withMessages([
                'caja' => [
                    'Existe una jornada anterior pendiente de cierre.',
                ],
            ]);
        }
    }

    private function esJornadaAnterior(
        Caja $caja
    ): bool {

        return substr(
            (string) $caja->getRawOriginal('fecha_apertura'),
            0,
            10
        ) !== $this->ahora()->toDateString();
    }

    private function esAdministrador(
        Usuario $usuario
    ): bool {

        return strtoupper(
            $usuario->rol_usuario
        ) === 'ADMINISTRADOR';
    }

    private function resolverResultadoCierre(
        float $diferencia
    ): string {

        if (abs($diferencia) < 0.01) {
            return 'CUADRADA';
        }

        return $diferencia > 0
            ? 'SOBRANTE'
            : 'FALTANTE';
    }

    private function ahora(): CarbonImmutable
    {
        return CarbonImmutable::now(
            self::ZONA_HORARIA
        );
    }
}