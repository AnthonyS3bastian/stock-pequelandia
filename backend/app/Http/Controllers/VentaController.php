<?php

namespace App\Http\Controllers;

use App\Http\Requests\StoreVentaRequest;
use App\Services\VentaService;
use Illuminate\Http\JsonResponse;
use Illuminate\Validation\ValidationException;
use Throwable;

class VentaController extends Controller
{
    public function __construct(
        private readonly VentaService $ventaService
    ) {
    }

    public function registrar(
        StoreVentaRequest $request
    ): JsonResponse {

        try {

            $resultado = $this->ventaService
                ->registrar($request->validated());

            return response()->json([
                'ok' => true,
                'mensaje' => $resultado['mensaje'],
                'venta' => $this->ventaVisible($resultado['venta']),
            ], 201);

        } catch (ValidationException $e) {

            return $this->respuestaValidacion(
                $e,
                'No se pudo registrar la venta.'
            );

        } catch (Throwable $e) {

            report($e);

            return response()->json([
                'ok' => false,
                'mensaje' =>
                    'Ocurrio un error al registrar la venta. Intente nuevamente.',
            ], 500);
        }
    }

    public function obtenerCopia(
        string $numeroComprobante
    ): JsonResponse {

        $venta = $this->ventaService
            ->obtenerNotaParaCopia(
                $numeroComprobante
            );

        return response()->json([
            'ok' => true,
            'mensaje' => 'Nota disponible para reimpresion.',
            'venta' => $venta,
        ]);
    }

    public function buscarPorComprobante(
        string $numeroComprobante
    ): JsonResponse {

        try {

            $resultado = $this->ventaService
                ->buscarPorNumeroComprobante(
                    $numeroComprobante
                );

            return response()->json([
                'ok' => true,

                'mensaje' =>
                    'Venta encontrada correctamente.',

                'venta' =>
                    $this->ventaVisible($resultado['venta']),

                'puede_anular' =>
                    $resultado['puede_anular'],

                'motivo_bloqueo' =>
                    $resultado['motivo_bloqueo'],
            ]);

        } catch (ValidationException $e) {

            return $this->respuestaValidacion(
                $e,
                'No se encontro la venta.'
            );

        } catch (Throwable $e) {

            report($e);

            return response()->json([
                'ok' => false,
                'mensaje' =>
                    'Ocurrio un error al buscar la venta.',
            ], 500);
        }
    }

    public function anular(
        string $numeroComprobante
    ): JsonResponse {

        try {

            $resultado = $this->ventaService
                ->anular($numeroComprobante);

            return response()->json([
                'ok' => true,
                'mensaje' => $resultado['mensaje'],
                'venta' => $this->ventaVisible($resultado['venta']),
            ]);

        } catch (ValidationException $e) {

            return $this->respuestaValidacion(
                $e,
                'No se pudo anular la venta.'
            );

        } catch (Throwable $e) {

            report($e);

            return response()->json([
                'ok' => false,
                'mensaje' =>
                    'Ocurrio un error al anular la venta.',
            ], 500);
        }
    }

    private function ventaVisible(
        \App\Models\Venta $venta
    ): array {

        $datos = $venta->toArray();

        if (
            strtoupper((string) request()->user()->rol_usuario)
                === 'ADMINISTRADOR'
        ) {
            return $datos;
        }

        $resultado = \Illuminate\Support\Arr::only(
            $datos,
            [
                'id_venta',
                'fecha_venta',
                'fecha_anulacion',
                'numero_comprobante',
                'estado_venta',
                'total_venta',
                'monto_recibido',
                'vuelto',
                'id_usuario',
                'id_usuario_anulacion',
                'id_cliente',
                'usuario',
                'usuario_anulacion',
                'cliente',
                'detalle_ventas',
            ]
        );

        foreach (['usuario', 'usuario_anulacion'] as $clave) {

            if (!isset($resultado[$clave])) {
                continue;
            }

            $resultado[$clave] =
                \Illuminate\Support\Arr::only(
                    $resultado[$clave],
                    [
                        'id_usuario',
                        'nombre_usuario',
                        'rol_usuario',
                        'personal',
                    ]
                );

            if (isset($resultado[$clave]['personal'])) {

                $resultado[$clave]['personal'] =
                    \Illuminate\Support\Arr::only(
                        $resultado[$clave]['personal'],
                        [
                            'id_personal',
                            'nombre_personal',
                            'apellido_personal',
                        ]
                    );
            }
        }

        if (isset($resultado['cliente'])) {

            $resultado['cliente'] =
                \Illuminate\Support\Arr::only(
                    $resultado['cliente'],
                    [
                        'id_cliente',
                        'codigo_cliente',
                        'tipo_cliente',
                        'nombres_cliente',
                        'apellidos_cliente',
                        'razon_social_cliente',
                        'direccion_cliente',
                    ]
                );
        }

        $resultado['detalle_ventas'] = array_map(
            function (array $detalle): array {

                $visible = \Illuminate\Support\Arr::only(
                    $detalle,
                    [
                        'id_detalle_venta',
                        'id_producto',
                        'id_venta',
                        'precio_publico_venta',
                        'cantidad_detalle_venta',
                        'producto',
                    ]
                );

                if (isset($visible['producto'])) {

                    $visible['producto'] =
                        \Illuminate\Support\Arr::only(
                            $visible['producto'],
                            [
                                'id_producto',
                                'codigo_producto',
                                'nombre_producto',
                                'precio_producto',
                                'stock_producto',
                            ]
                        );
                }

                return $visible;
            },
            $resultado['detalle_ventas'] ?? []
        );

        return $resultado;
    }

    private function respuestaValidacion(
        ValidationException $error,
        string $mensajePredeterminado
    ): JsonResponse {

        $errores = $error->errors();

        return response()->json([
            'ok' => false,

            'mensaje' =>
                $this->obtenerPrimerMensaje(
                    $errores,
                    $mensajePredeterminado
                ),

            'errores' => $errores,
        ], 422);
    }

    private function obtenerPrimerMensaje(
        array $errores,
        string $mensajePredeterminado
    ): string {

        foreach ($errores as $mensajes) {

            if (
                is_array($mensajes)
                && isset($mensajes[0])
            ) {
                return (string) $mensajes[0];
            }

            if (is_string($mensajes)) {
                return $mensajes;
            }
        }

        return $mensajePredeterminado;
    }
}