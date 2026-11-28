<?php

namespace App\Services;

use App\Models\CodigoBarra;
use App\Models\LoteProducto;
use App\Models\Producto;
use App\Models\Usuario;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class AbastecimientoService
{
    public function __construct(
        private readonly CajaService
            $cajaService
    ) {
    }

    public function listar():
        Collection
    {
        return LoteProducto::query()
            ->with([
                'producto.categoria',
                'producto.codigosBarra',
            ])
            ->orderByDesc(
                'fecha_ingreso'
            )
            ->orderByDesc(
                'id_lote_producto'
            )
            ->get();
    }

    public function registrar(
        array $datos,
        Usuario $usuario
    ): LoteProducto {
        return DB::transaction(
            function () use (
                $datos,
                $usuario
            ): LoteProducto {

                $producto =
                    Producto::query()
                        ->where(
                            'id_producto',
                            $datos[
                                'id_producto'
                            ]
                        )
                        ->lockForUpdate()
                        ->first();

                if (!$producto) {
                    throw ValidationException
                        ::withMessages([
                            'id_producto' => [
                                'El producto seleccionado no existe.',
                            ],
                        ]);
                }

                if (
                    !Boolean(
                        $producto->estado
                    )
                ) {
                    throw ValidationException
                        ::withMessages([
                            'id_producto' => [
                                'No se puede abastecer un producto inactivo.',
                            ],
                        ]);
                }

                $cantidad =
                    (int)
                    $datos[
                        'cantidad'
                    ];

                $costoUnitario =
                    round(
                        (float)
                        $datos[
                            'costo_unitario'
                        ],
                        2
                    );

                $fechaCaducidad =
                    $datos[
                        'fecha_caducidad'
                    ]
                    ?? null;

                $codigoBarra =
                    trim(
                        (string)
                        (
                            $datos[
                                'codigo_barra'
                            ]
                            ?? ''
                        )
                    );

                /*
                 * Si se envio un nuevo codigo
                 * de barras, se asocia al mismo
                 * producto.
                 */
                if (
                    $codigoBarra !== ''
                ) {
                    $codigoExistente =
                        CodigoBarra::query()
                            ->where(
                                'codigo_barra',
                                $codigoBarra
                            )
                            ->lockForUpdate()
                            ->first();

                    if (
                        $codigoExistente
                        &&
                        (int)
                        $codigoExistente
                            ->id_producto
                        !==
                        (int)
                        $producto
                            ->id_producto
                    ) {
                        throw ValidationException
                            ::withMessages([
                                'codigo_barra' => [
                                    'El codigo de barras ya pertenece a otro producto.',
                                ],
                            ]);
                    }

                    if ($codigoExistente) {
                        $codigoExistente
                            ->estado = true;

                        $codigoExistente
                            ->save();
                    } else {
                        CodigoBarra::create([
                            'codigo_barra' =>
                                $codigoBarra,

                            'id_producto' =>
                                $producto
                                    ->id_producto,

                            'estado' =>
                                true,
                        ]);
                    }
                }

                /*
                 * Cada abastecimiento genera
                 * un lote independiente.
                 */
                $lote =
                    LoteProducto::create([
                        'id_producto' =>
                            $producto
                                ->id_producto,

                        'cantidad_inicial' =>
                            $cantidad,

                        'cantidad_disponible' =>
                            $cantidad,

                        'costo_unitario' =>
                            $costoUnitario,

                        'fecha_ingreso' =>
                            now(
                                'America/Lima'
                            )
                                ->toDateString(),

                        'fecha_caducidad' =>
                            $fechaCaducidad,

                        'estado' =>
                            true,
                    ]);

                /*
                 * El stock general sigue siendo
                 * el total disponible mostrado
                 * por Inventario.
                 */
                $producto->stock_producto =
                    (int)
                    $producto->stock_producto
                    +
                    $cantidad;

                /*
                 * El costo actual del producto
                 * pasa a ser el costo del ultimo
                 * abastecimiento.
                 */
                $producto->costo_producto =
                    $costoUnitario;

                /*
                 * El precio solo cambia cuando
                 * el usuario eligio cambiarlo.
                 */
                if (
                    array_key_exists(
                        'precio_venta',
                        $datos
                    )
                    &&
                    $datos[
                        'precio_venta'
                    ] !== null
                    &&
                    $datos[
                        'precio_venta'
                    ] !== ''
                ) {
                    $producto->precio_producto =
                        round(
                            (float)
                            $datos[
                                'precio_venta'
                            ],
                            2
                        );
                }

                /*
                 * La fecha mostrada en Producto
                 * representa la caducidad mas
                 * cercana entre lotes disponibles.
                 */
                $proximaCaducidad =
                    LoteProducto::query()
                        ->where(
                            'id_producto',
                            $producto
                                ->id_producto
                        )
                        ->where(
                            'estado',
                            true
                        )
                        ->where(
                            'cantidad_disponible',
                            '>',
                            0
                        )
                        ->whereNotNull(
                            'fecha_caducidad'
                        )
                        ->min(
                            'fecha_caducidad'
                        );

                $producto->fecha_caducidad =
                    $proximaCaducidad;

                $producto->save();

                /*
                 * CONEXION CON CAJA
                 *
                 * Si existe una Caja ABIERTA,
                 * el costo total del abastecimiento
                 * se registra automaticamente como
                 * EGRESO.
                 *
                 * Si no existe Caja abierta,
                 * el abastecimiento continua
                 * normalmente.
                 */
                $costoTotal =
                    round(
                        $cantidad
                        *
                        $costoUnitario,
                        2
                    );

                $this->cajaService
                    ->registrarEgresoAbastecimiento(
                        $usuario,
                        (int)
                        $lote
                            ->id_lote_producto,
                        (string)
                        $producto
                            ->nombre_producto,
                        $costoTotal
                    );

                return $lote->load([
                    'producto.categoria',
                    'producto.codigosBarra',
                ]);
            }
        );
    }
}