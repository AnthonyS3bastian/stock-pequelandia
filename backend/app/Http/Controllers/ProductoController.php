<?php

namespace App\Http\Controllers;

use App\Http\Requests\ActualizarStockProductoRequest;
use App\Http\Requests\StoreProductoRequest;
use App\Http\Requests\UpdateProductoRequest;
use App\Services\ProductoService;
use Illuminate\Database\Eloquent\ModelNotFoundException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class ProductoController extends Controller
{
    protected ProductoService $productoService;

    private function productoParaConsultaVenta(
        \App\Models\Producto $producto
    ): array {

        $datos = $producto->toArray();

        $datos['stock_vendible'] = max(
            0,
            min(
                (int) $producto->stock_producto,
                (int) ($producto->stock_vendible ?? 0)
            )
        );

        $usuario = request()->user();

        if (
            strtoupper((string) $usuario->rol_usuario)
                === 'ADMINISTRADOR'
        ) {
            return $datos;
        }

        /*
         * El vendedor recibe exclusivamente informacion
         * necesaria para preparar una venta.
         */

        $resultado = \Illuminate\Support\Arr::only(
            $datos,
            [
                'id_producto',
                'codigo_producto',
                'nombre_producto',
                'descripcion_producto',
                'id_categoria',
                'precio_producto',
                'stock_producto',
                'stock_vendible',
                'fecha_caducidad',
                'estado',
                'categoria',
                'codigos_barra',
            ]
        );

        if (isset($resultado['categoria'])) {

            $resultado['categoria'] =
                \Illuminate\Support\Arr::only(
                    $resultado['categoria'],
                    [
                        'id_categoria',
                        'nombre_categoria',
                    ]
                );
        }

        return $resultado;
    }

    public function __construct(
        ProductoService $productoService
    ) {
        $this->productoService =
            $productoService;
    }

    /**
     * Listar todos los productos.
     */
    public function index(): JsonResponse
    {
        return response()->json([
            'mensaje' =>
                'Lista de productos obtenida correctamente.',

            'data' =>
                $this->productoService
                    ->listar(),
        ]);
    }

    /**
     * Buscar productos activos para ventas.
     *
     * Permite buscar por nombre, categoria
     * o codigo y devuelve pocos resultados.
     */
    public function buscar(
        Request $request
    ): JsonResponse {
        $datos =
            $request->validate([
                'termino' => [
                    'required',
                    'string',
                    'min:2',
                    'max:100',
                ],

                'limite' => [
                    'nullable',
                    'integer',
                    'min:1',
                    'max:10',
                ],
            ]);

        $productos =
            $this->productoService
                ->buscarParaVenta(
                    $datos['termino'],
                    (int) (
                        $datos['limite']
                        ?? 8
                    )
                );

        return response()->json([
            'mensaje' =>
                'Productos encontrados correctamente.',

            'data' => $productos->map(
                fn ($producto) =>
                    $this->productoParaConsultaVenta($producto)
            ),
        ]);
    }

    /**
     * Obtener un producto por ID.
     */
    public function show(
        int $id
    ): JsonResponse {
        try {

            $producto =
                $this->productoService
                    ->obtenerPorId($id);

            return response()->json([
                'mensaje' =>
                    'Producto encontrado.',

                'data' =>
                    $producto,
            ]);

        } catch (
            ModelNotFoundException $e
        ) {

            return response()->json([
                'mensaje' =>
                    'El producto no existe.',
            ], 404);

        }
    }

    /**
     * Buscar un producto por codigo de barras.
     */
    public function buscarPorCodigo(
        string $codigo
    ): JsonResponse {
        try {

            $producto =
                $this->productoService
                    ->buscarPorCodigo(
                        $codigo
                    );

            return response()->json([
                'mensaje' =>
                    'Producto encontrado.',

                'data' =>
                    $this->productoParaConsultaVenta($producto),
            ]);

        } catch (
            ModelNotFoundException $e
        ) {

            return response()->json([
                'mensaje' =>
                    'Producto no encontrado.',
            ], 404);

        }
    }

    /**
     * Registrar un nuevo producto.
     */
    public function store(
        StoreProductoRequest $request
    ): JsonResponse {
        $producto =
            $this->productoService
                ->crear(
                    $request->validated()
                );

        return response()->json([
            'mensaje' =>
                'Producto registrado correctamente.',

            'data' =>
                $producto,
        ], 201);
    }

    /**
     * Actualizar la informacion general
     * de un producto.
     */
    public function update(
        UpdateProductoRequest $request,
        int $id
    ): JsonResponse {
        try {

            $producto =
                $this->productoService
                    ->actualizar(
                        $id,
                        $request->validated()
                    );

            return response()->json([
                'mensaje' =>
                    'Producto actualizado correctamente.',

                'data' =>
                    $producto,
            ]);

        } catch (
            ModelNotFoundException $e
        ) {

            return response()->json([
                'mensaje' =>
                    'El producto no existe.',
            ], 404);

        }
    }

    /**
     * Actualizar exclusivamente el stock
     * de un producto.
     */
    public function actualizarStock(
        ActualizarStockProductoRequest $request,
        int $id
    ): JsonResponse {
        try {

            $datos =
                $request->validated();

            $producto =
                $this->productoService
                    ->actualizarStock(
                        $id,
                        $datos['operacion'],
                        (int) $datos['cantidad']
                    );

            return response()->json([
                'mensaje' =>
                    'Stock actualizado correctamente.',

                'data' =>
                    $producto,
            ]);

        } catch (
            ModelNotFoundException $e
        ) {

            return response()->json([
                'mensaje' =>
                    'El producto no existe.',
            ], 404);

        }
    }

    /**
     * Activar o desactivar un producto.
     */
    public function cambiarEstado(
        int $id
    ): JsonResponse {
        try {

            $producto =
                $this->productoService
                    ->cambiarEstado($id);

            $mensaje =
                $producto->estado
                    ? 'Producto activado correctamente.'
                    : 'Producto desactivado correctamente.';

            return response()->json([
                'mensaje' =>
                    $mensaje,

                'data' =>
                    $producto,
            ]);

        } catch (
            ModelNotFoundException $e
        ) {

            return response()->json([
                'mensaje' =>
                    'El producto no existe.',
            ], 404);

        }
    }

    /**
     * Eliminar un producto.
     */
    public function destroy(
        int $id
    ): JsonResponse {
        try {

            $this->productoService
                ->eliminar($id);

            return response()->json([
                'mensaje' =>
                    'Producto eliminado correctamente.',
            ]);

        } catch (
            ModelNotFoundException $e
        ) {

            return response()->json([
                'mensaje' =>
                    'El producto no existe.',
            ], 404);

        }
    }
}