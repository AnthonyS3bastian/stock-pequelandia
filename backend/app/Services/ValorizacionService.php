<?php

namespace App\Services;

use App\Models\Producto;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\DB;

class ValorizacionService
{
    public function obtener(): array
    {
        return DB::transaction(function (): array {

            $ahora = CarbonImmutable::now(
                'America/Lima'
            );

            $hoy = $ahora->toDateString();

            $productos = Producto::query()
                ->with([
                    'lotes' => function ($consulta) {

                        $consulta
                            ->where(
                                'cantidad_disponible',
                                '>',
                                0
                            )
                            ->select([
                                'id_lote_producto',
                                'id_producto',
                                'cantidad_disponible',
                                'costo_unitario',
                                'fecha_caducidad',
                                'estado',
                            ]);
                    },
                ])
                ->get([
                    'id_producto',
                    'codigo_producto',
                    'nombre_producto',
                    'precio_producto',
                    'stock_producto',
                    'estado',
                ]);

            $totales = [
                'costo' => 0,
                'costo_vendible' => 0,
                'venta' => 0,
                'vencido' => 0,
                'bloqueado' => 0,
                'unidades' => 0,
                'unidades_lotes' => 0,
                'vendibles' => 0,
                'vencidas' => 0,
                'bloqueadas' => 0,
                'inconsistencias' => 0,
                'productos_con_stock' => 0,
            ];

            $ranking = [];

            foreach ($productos as $producto) {

                $stock = (int) $producto->stock_producto;

                $stockLotes = (int) $producto
                    ->lotes
                    ->sum('cantidad_disponible');

                if ($stock <= 0 && $stockLotes <= 0) {
                    continue;
                }

                $inconsistencia = $stock !== $stockLotes;

                $precio = $this->centimos(
                    $producto->precio_producto
                );

                $costoTotal = 0;

                $costoVendible = 0;

                $costoVencido = 0;

                $costoBloqueado = 0;

                $unidadesVendibles = 0;

                $unidadesVencidas = 0;

                $unidadesBloqueadas = 0;

                foreach ($producto->lotes as $lote) {

                    $cantidad = (int)
                        $lote->cantidad_disponible;

                    $costo = $cantidad * $this->centimos(
                        $lote->costo_unitario
                    );

                    $costoTotal += $costo;

                    $fecha = $lote
                        ->fecha_caducidad
                        ?->toDateString();

                    /*
                     * Un lote que vence hoy sigue
                     * la regla actual de ventas.
                     */

                    $vencido =
                        $fecha !== null
                        && $fecha < $hoy;

                    if ($vencido) {

                        $unidadesVencidas += $cantidad;

                        $costoVencido += $costo;

                    } elseif (
                        !$producto->estado
                        || !$lote->estado
                        || $inconsistencia
                    ) {

                        $unidadesBloqueadas += $cantidad;

                        $costoBloqueado += $costo;

                    } else {

                        $unidadesVendibles += $cantidad;

                        $costoVendible += $costo;
                    }
                }

                $ventaPotencial =
                    $precio * $unidadesVendibles;

                $ganancia =
                    $ventaPotencial - $costoVendible;

                $totales['costo'] += $costoTotal;

                $totales['costo_vendible'] +=
                    $costoVendible;

                $totales['venta'] += $ventaPotencial;

                $totales['vencido'] += $costoVencido;

                $totales['bloqueado'] += $costoBloqueado;

                $totales['unidades'] += $stock;

                $totales['unidades_lotes'] += $stockLotes;

                $totales['vendibles'] += $unidadesVendibles;

                $totales['vencidas'] += $unidadesVencidas;

                $totales['bloqueadas'] += $unidadesBloqueadas;

                if ($stock > 0) {
                    $totales['productos_con_stock']++;
                }

                if ($inconsistencia) {
                    $totales['inconsistencias']++;
                }

                $ranking[] = [

                    'id_producto' =>
                        (int) $producto->id_producto,

                    'codigo_producto' =>
                        (string) $producto->codigo_producto,

                    'nombre_producto' =>
                        $producto->nombre_producto,

                    'estado' =>
                        $producto->estado
                            ? 'Activo'
                            : 'Inactivo',

                    'stock_producto' => $stock,

                    'stock_lotes' => $stockLotes,

                    'unidades_vendibles' =>
                        $unidadesVendibles,

                    'unidades_vencidas' =>
                        $unidadesVencidas,

                    'unidades_bloqueadas' =>
                        $unidadesBloqueadas,

                    'inconsistencia' =>
                        $inconsistencia,

                    'costo_unitario' => $stockLotes > 0
                        ? round(
                            $costoTotal / $stockLotes / 100,
                            2
                        )
                        : 0,

                    'precio_venta' =>
                        $precio / 100,

                    'valor_costo_total' =>
                        $costoTotal / 100,

                    'costo_vendible' =>
                        $costoVendible / 100,

                    'valor_venta_total' =>
                        $ventaPotencial / 100,

                    'ganancia_potencial' =>
                        $ganancia / 100,

                    'costo_vencido' =>
                        $costoVencido / 100,

                    'costo_bloqueado' =>
                        $costoBloqueado / 100,

                    'margen_ganancia' =>
                        $costoVendible > 0
                            ? round(
                                $ganancia / $costoVendible * 100,
                                2
                            )
                            : null,
                ];
            }

            usort(
                $ranking,
                fn ($a, $b) =>
                    (
                        $b['valor_venta_total']
                        <=> $a['valor_venta_total']
                    )
                    ?: strcasecmp(
                        $a['nombre_producto'],
                        $b['nombre_producto']
                    )
            );

            foreach ($ranking as $indice => &$producto) {

                $producto['puesto'] = $indice + 1;
            }

            unset($producto);

            return [

                'fecha_calculo' =>
                    $ahora->toIso8601String(),

                'valor_inventario_costo' =>
                    $totales['costo'] / 100,

                'valor_potencial_venta' =>
                    $totales['venta'] / 100,

                'valor_comercial_inventario' =>
                    $totales['venta'] / 100,

                'costo_vendible' =>
                    $totales['costo_vendible'] / 100,

                'ganancia_potencial_inventario' =>
                    (
                        $totales['venta']
                        - $totales['costo_vendible']
                    ) / 100,

                'costo_vencido' =>
                    $totales['vencido'] / 100,

                'costo_bloqueado' =>
                    $totales['bloqueado'] / 100,

                'total_unidades' =>
                    $totales['unidades'],

                'total_unidades_lotes' =>
                    $totales['unidades_lotes'],

                'unidades_vendibles' =>
                    $totales['vendibles'],

                'unidades_vencidas' =>
                    $totales['vencidas'],

                'unidades_bloqueadas' =>
                    $totales['bloqueadas'],

                'productos_con_inconsistencias' =>
                    $totales['inconsistencias'],

                'productos_con_stock' =>
                    $totales['productos_con_stock'],

                'total_productos' =>
                    $productos->count(),

                'ranking_productos' =>
                    $ranking,
            ];

        });
    }

    private function centimos(
        mixed $importe
    ): int {

        return (int) round(
            (float) $importe * 100
        );
    }
}