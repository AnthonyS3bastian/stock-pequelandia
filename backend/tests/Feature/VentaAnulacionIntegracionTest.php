<?php

namespace Tests\Feature;

use App\Models\Caja;
use App\Models\Categoria;
use App\Models\Cliente;
use App\Models\LoteProducto;
use App\Models\Personal;
use App\Models\Producto;
use App\Models\SerieComprobante;
use App\Models\Usuario;
use App\Models\Venta;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class VentaAnulacionIntegracionTest extends TestCase
{
    use RefreshDatabase;

    private function crearUsuario(): Usuario
    {
        $personal = Personal::create([
            'dni_personal' => '22222222',
            'nombre_personal' => 'Vendedor',
            'apellido_personal' => 'Prueba',
            'tel_personal' => null,
        ]);

        return Usuario::create([
            'rol_usuario' => 'EMPLEADO',
            'nombre_usuario' => 'vendedor_anulacion',
            'password' => 'Clave123!',
            'estado_usuario' => true,
            'id_personal' => $personal->id_personal,
        ]);
    }

    private function prepararEntorno(
        Usuario $usuario,
        float $montoInicial = 100
    ): Caja {
        Cliente::create([
            'tipo_cliente' => 'Natural',
            'codigo_cliente' => '00000000',
            'nombres_cliente' => 'PUBLICO GENERAL',
            'apellidos_cliente' => null,
            'razon_social_cliente' => null,
            'telefono_cliente' => null,
            'direccion_cliente' => null,
            'correo_cliente' => null,
            'estado' => true,
        ]);

        SerieComprobante::create([
            'tipo_documento_serie' => 'NOTA DE VENTA',
            'serie_documento' => 'NV001',
            'numero_correlativo' => 1,
        ]);

        return Caja::create([
            'fecha_apertura' => now('America/Lima'),
            'fecha_cierre' => null,
            'monto_inicial' => $montoInicial,
            'estado_caja' => 'ABIERTA',
            'id_usuario_apertura' => $usuario->id_usuario,
            'id_usuario_cierre' => null,
        ]);
    }

    private function crearProducto(
        int $stock = 10,
        float $precio = 20
    ): Producto {
        $categoria = Categoria::create([
            'nombre_categoria' => 'Categoria anulacion',
            'descripcion_categoria' => null,
            'estado' => true,
        ]);

        return Producto::create([
            'codigo_producto' => 'PROD000099',
            'nombre_producto' => 'Producto anulacion',
            'descripcion_producto' => null,
            'id_categoria' => $categoria->id_categoria,
            'precio_producto' => $precio,
            'costo_producto' => 10,
            'fecha_caducidad' => null,
            'stock_producto' => $stock,
            'stock_minimo_producto' => 2,
            'estado' => true,
        ]);
    }

    private function crearLote(
        Producto $producto,
        int $cantidad,
        string $fechaIngreso,
        ?string $fechaCaducidad = null,
        float $costo = 10
    ): LoteProducto {
        return LoteProducto::create([
            'id_producto' => $producto->id_producto,
            'cantidad_inicial' => $cantidad,
            'cantidad_disponible' => $cantidad,
            'costo_unitario' => $costo,
            'fecha_ingreso' => $fechaIngreso,
            'fecha_caducidad' => $fechaCaducidad,
            'estado' => true,
        ]);
    }

    private function tokenDe(Usuario $usuario): string
    {
        return $usuario
            ->createToken('test_anulacion')
            ->plainTextToken;
    }

    private function registrarVenta(
        Usuario $usuario,
        Producto $producto,
        int $cantidad = 2,
        float $montoRecibido = 50
    ): Venta {
        $this
            ->withToken($this->tokenDe($usuario))
            ->postJson('/api/ventas', [
                'tipo_comprobante' => 'VENTA RAPIDA',
                'monto_recibido' => $montoRecibido,
                'detalles' => [
                    [
                        'id_producto' =>
                            $producto->id_producto,
                        'cantidad' => $cantidad,
                    ],
                ],
            ])
            ->assertCreated();

        return Venta::query()->firstOrFail();
    }

    public function test_anular_venta_cambia_estado_y_registra_usuario(): void
    {
        $usuario = $this->crearUsuario();

        $this->prepararEntorno($usuario);

        $producto = $this->crearProducto();

        $this->crearLote(
            $producto,
            10,
            '2026-12-01'
        );

        $venta = $this->registrarVenta(
            $usuario,
            $producto
        );

        $response = $this
            ->withToken($this->tokenDe($usuario))
            ->patchJson(
                '/api/ventas/comprobante/'
                . $venta->numero_comprobante
                . '/anular'
            );

        $response
            ->assertOk()
            ->assertJsonPath(
                'venta.estado_venta',
                'ANULADA'
            );

        $venta->refresh();

        $this->assertTrue(
            $venta->estaAnulada()
        );

        $this->assertNotNull(
            $venta->fecha_anulacion
        );

        $this->assertSame(
            $usuario->id_usuario,
            $venta->id_usuario_anulacion
        );
    }

    public function test_anular_venta_restaura_stock_general(): void
    {
        $usuario = $this->crearUsuario();

        $this->prepararEntorno($usuario);

        $producto = $this->crearProducto(
            10,
            20
        );

        $this->crearLote(
            $producto,
            10,
            '2026-12-01'
        );

        $venta = $this->registrarVenta(
            $usuario,
            $producto,
            3,
            100
        );

        $producto->refresh();

        $this->assertSame(
            7,
            $producto->stock_producto
        );

        $this
            ->withToken($this->tokenDe($usuario))
            ->patchJson(
                '/api/ventas/comprobante/'
                . $venta->numero_comprobante
                . '/anular'
            )
            ->assertOk();

        $producto->refresh();

        $this->assertSame(
            10,
            $producto->stock_producto
        );
    }

    public function test_anulacion_restaura_exactamente_lotes_consumidos(): void
    {
        $usuario = $this->crearUsuario();

        $this->prepararEntorno($usuario);

        $producto = $this->crearProducto(
            10,
            10
        );

        $lotePosterior = $this->crearLote(
            $producto,
            5,
            '2026-11-01',
            '2027-06-30',
            8
        );

        $loteProximo = $this->crearLote(
            $producto,
            5,
            '2026-12-01',
            '2027-01-31',
            12
        );

        $venta = $this->registrarVenta(
            $usuario,
            $producto,
            7,
            100
        );

        $lotePosterior->refresh();
        $loteProximo->refresh();

        $this->assertSame(
            3,
            $lotePosterior->cantidad_disponible
        );

        $this->assertSame(
            0,
            $loteProximo->cantidad_disponible
        );

        $this
            ->withToken($this->tokenDe($usuario))
            ->patchJson(
                '/api/ventas/comprobante/'
                . $venta->numero_comprobante
                . '/anular'
            )
            ->assertOk();

        $lotePosterior->refresh();
        $loteProximo->refresh();

        $this->assertSame(
            5,
            $lotePosterior->cantidad_disponible
        );

        $this->assertSame(
            5,
            $loteProximo->cantidad_disponible
        );
    }

    public function test_anulacion_registra_egreso_en_caja(): void
    {
        $usuario = $this->crearUsuario();

        $caja = $this->prepararEntorno(
            $usuario
        );

        $producto = $this->crearProducto(
            10,
            20
        );

        $this->crearLote(
            $producto,
            10,
            '2026-12-01'
        );

        $venta = $this->registrarVenta(
            $usuario,
            $producto,
            2,
            50
        );

        $this
            ->withToken($this->tokenDe($usuario))
            ->patchJson(
                '/api/ventas/comprobante/'
                . $venta->numero_comprobante
                . '/anular'
            )
            ->assertOk();

        $this->assertDatabaseHas(
            'movimiento_caja',
            [
                'id_caja' =>
                    $caja->id_caja,
                'tipo_movimiento' =>
                    'EGRESO',
                'origen_movimiento' =>
                    'ANULACION',
                'id_referencia' =>
                    $venta->id_venta,
                'monto_movimiento' => 40,
                'id_usuario' =>
                    $usuario->id_usuario,
            ]
        );
    }

    public function test_no_permite_anular_dos_veces(): void
    {
        $usuario = $this->crearUsuario();

        $this->prepararEntorno($usuario);

        $producto = $this->crearProducto();

        $lote = $this->crearLote(
            $producto,
            10,
            '2026-12-01'
        );

        $venta = $this->registrarVenta(
            $usuario,
            $producto,
            2,
            50
        );

        $ruta =
            '/api/ventas/comprobante/'
            . $venta->numero_comprobante
            . '/anular';

        $this
            ->withToken($this->tokenDe($usuario))
            ->patchJson($ruta)
            ->assertOk();

        $producto->refresh();
        $lote->refresh();

        $stockDespuesPrimera =
            $producto->stock_producto;

        $loteDespuesPrimera =
            $lote->cantidad_disponible;

        $segunda = $this
            ->withToken($this->tokenDe($usuario))
            ->patchJson($ruta);

        $segunda->assertStatus(422);

        $producto->refresh();
        $lote->refresh();

        $this->assertSame(
            $stockDespuesPrimera,
            $producto->stock_producto
        );

        $this->assertSame(
            $loteDespuesPrimera,
            $lote->cantidad_disponible
        );

        $this->assertSame(
            1,
            \App\Models\MovimientoCaja::query()
                ->where(
                    'origen_movimiento',
                    'ANULACION'
                )
                ->where(
                    'id_referencia',
                    $venta->id_venta
                )
                ->count()
        );
    }

    public function test_anulacion_sin_efectivo_suficiente_hace_rollback(): void
    {
        $usuario = $this->crearUsuario();

        $caja = $this->prepararEntorno(
            $usuario,
            100
        );

        $producto = $this->crearProducto(
            10,
            20
        );

        $lote = $this->crearLote(
            $producto,
            10,
            '2026-12-01'
        );

        $venta = $this->registrarVenta(
            $usuario,
            $producto,
            2,
            50
        );

        /*
         * Caja:
         * 100 inicial + 40 venta = 140.
         *
         * Dejamos solo 20 disponibles.
         * La anulacion necesita devolver 40,
         * por lo que debe ser rechazada.
         */
        \App\Models\MovimientoCaja::create([
            'id_caja' => $caja->id_caja,
            'tipo_movimiento' => 'EGRESO',
            'origen_movimiento' => 'AJUSTE',
            'id_referencia' => null,
            'concepto_movimiento' =>
                'Egreso previo de prueba',
            'observacion_movimiento' =>
                'Escenario de efectivo insuficiente',
            'monto_movimiento' => 120,
            'fecha_movimiento' =>
                now('America/Lima'),
            'id_usuario' =>
                $usuario->id_usuario,
        ]);

        $producto->refresh();
        $lote->refresh();

        $stockAntes =
            $producto->stock_producto;

        $cantidadLoteAntes =
            $lote->cantidad_disponible;

        $response = $this
            ->withToken($this->tokenDe($usuario))
            ->patchJson(
                '/api/ventas/comprobante/'
                . $venta->numero_comprobante
                . '/anular'
            );

        $response->assertStatus(422);

        $venta->refresh();
        $producto->refresh();
        $lote->refresh();

        $this->assertSame(
            'REGISTRADA',
            $venta->estado_venta
        );

        $this->assertNull(
            $venta->fecha_anulacion
        );

        $this->assertSame(
            $stockAntes,
            $producto->stock_producto
        );

        $this->assertSame(
            $cantidadLoteAntes,
            $lote->cantidad_disponible
        );

        $this->assertDatabaseMissing(
            'movimiento_caja',
            [
                'origen_movimiento' =>
                    'ANULACION',
                'id_referencia' =>
                    $venta->id_venta,
            ]
        );

        $this->assertDatabaseHas(
            'movimiento_caja',
            [
                'id_caja' =>
                    $caja->id_caja,
                'tipo_movimiento' =>
                    'EGRESO',
                'monto_movimiento' =>
                    120,
            ]
        );
    }
}