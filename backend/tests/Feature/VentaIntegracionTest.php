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
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class VentaIntegracionTest extends TestCase
{
    use RefreshDatabase;

    private function crearUsuario(
        string $rol = 'EMPLEADO'
    ): Usuario {
        $personal = Personal::create([
            'dni_personal' => '11111111',
            'nombre_personal' => 'Usuario',
            'apellido_personal' => 'Prueba',
            'tel_personal' => null,
        ]);

        return Usuario::create([
            'rol_usuario' => $rol,
            'nombre_usuario' => 'usuario_test',
            'password' => 'Clave123!',
            'estado_usuario' => true,
            'id_personal' => $personal->id_personal,
        ]);
    }

    private function prepararVenta(
        Usuario $usuario
    ): void {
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

        Caja::create([
            'fecha_apertura' => now('America/Lima'),
            'fecha_cierre' => null,
            'monto_inicial' => 100,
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
            'nombre_categoria' => 'Juguetes',
            'descripcion_categoria' => null,
            'estado' => true,
        ]);

        return Producto::create([
            'codigo_producto' => 'PROD000001',
            'nombre_producto' => 'Producto prueba',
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
        ?string $fechaCaducidad,
        float $costo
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

    private function tokenDe(
        Usuario $usuario
    ): string {
        return $usuario
            ->createToken('test_token')
            ->plainTextToken;
    }

    public function test_registra_venta_rapida_y_calcula_total_y_vuelto(): void
    {
        $usuario = $this->crearUsuario();

        $this->prepararVenta($usuario);

        $producto = $this->crearProducto(
            10,
            20
        );

        $this->crearLote(
            $producto,
            10,
            '2026-12-01',
            null,
            10
        );

        $response = $this
            ->withToken($this->tokenDe($usuario))
            ->postJson('/api/ventas', [
                'tipo_comprobante' => 'VENTA RAPIDA',
                'monto_recibido' => 50,
                'detalles' => [
                    [
                        'id_producto' =>
                            $producto->id_producto,
                        'cantidad' => 2,
                    ],
                ],
            ]);

        $response
            ->assertCreated()
            ->assertJsonPath(
                'venta.total_venta',
                '40.00'
            )
            ->assertJsonPath(
                'venta.monto_recibido',
                '50.00'
            )
            ->assertJsonPath(
                'venta.vuelto',
                '10.00'
            )
            ->assertJsonPath(
                'venta.estado_venta',
                'REGISTRADA'
            );

        $this->assertDatabaseHas('venta', [
            'numero_comprobante' =>
                'NV00100000001',
            'total_venta' => 40,
            'estado_venta' =>
                'REGISTRADA',
            'id_usuario' =>
                $usuario->id_usuario,
        ]);

        $producto->refresh();

        $this->assertSame(
            8,
            $producto->stock_producto
        );
    }

    public function test_venta_queda_asociada_a_caja_abierta(): void
    {
        $usuario = $this->crearUsuario();

        $this->prepararVenta($usuario);

        $caja = Caja::query()->firstOrFail();

        $producto = $this->crearProducto();

        $this->crearLote(
            $producto,
            10,
            '2026-12-01',
            null,
            10
        );

        $response = $this
            ->withToken($this->tokenDe($usuario))
            ->postJson('/api/ventas', [
                'tipo_comprobante' =>
                    'VENTA RAPIDA',
                'monto_recibido' => 20,
                'detalles' => [
                    [
                        'id_producto' =>
                            $producto->id_producto,
                        'cantidad' => 1,
                    ],
                ],
            ]);

        $response->assertCreated();

        $this->assertDatabaseHas('venta', [
            'id_caja' => $caja->id_caja,
            'id_usuario' =>
                $usuario->id_usuario,
        ]);
    }

    public function test_incrementa_correlativo_despues_de_venta(): void
    {
        $usuario = $this->crearUsuario();

        $this->prepararVenta($usuario);

        $producto = $this->crearProducto();

        $this->crearLote(
            $producto,
            10,
            '2026-12-01',
            null,
            10
        );

        $this
            ->withToken($this->tokenDe($usuario))
            ->postJson('/api/ventas', [
                'tipo_comprobante' =>
                    'VENTA RAPIDA',
                'monto_recibido' => 20,
                'detalles' => [
                    [
                        'id_producto' =>
                            $producto->id_producto,
                        'cantidad' => 1,
                    ],
                ],
            ])
            ->assertCreated();

        $serie = SerieComprobante::query()
            ->where(
                'serie_documento',
                'NV001'
            )
            ->firstOrFail();

        $this->assertSame(
            2,
            $serie->numero_correlativo
        );
    }

    public function test_consumo_de_lotes_respeta_fefo(): void
    {
        $usuario = $this->crearUsuario();

        $this->prepararVenta($usuario);

        $producto = $this->crearProducto(
            10,
            10
        );

        /*
         * Este lote ingreso primero,
         * pero vence despues.
         */
        $lotePosterior = $this->crearLote(
            $producto,
            5,
            '2026-11-01',
            '2027-06-30',
            8
        );

        /*
         * Este lote ingreso despues,
         * pero vence antes: debe salir primero.
         */
        $loteProximo = $this->crearLote(
            $producto,
            5,
            '2026-12-01',
            '2027-01-31',
            12
        );

        $this
            ->withToken($this->tokenDe($usuario))
            ->postJson('/api/ventas', [
                'tipo_comprobante' =>
                    'VENTA RAPIDA',
                'monto_recibido' => 40,
                'detalles' => [
                    [
                        'id_producto' =>
                            $producto->id_producto,
                        'cantidad' => 4,
                    ],
                ],
            ])
            ->assertCreated();

        $lotePosterior->refresh();
        $loteProximo->refresh();

        $this->assertSame(
            5,
            $lotePosterior->cantidad_disponible
        );

        $this->assertSame(
            1,
            $loteProximo->cantidad_disponible
        );

        $this->assertDatabaseHas(
            'detalle_venta_lote',
            [
                'id_lote_producto' =>
                    $loteProximo
                        ->id_lote_producto,
                'cantidad' => 4,
            ]
        );
    }

    public function test_sin_caducidad_consume_por_fifo(): void
    {
        $usuario = $this->crearUsuario();

        $this->prepararVenta($usuario);

        $producto = $this->crearProducto(
            10,
            10
        );

        $loteAntiguo = $this->crearLote(
            $producto,
            5,
            '2026-10-01',
            null,
            8
        );

        $loteNuevo = $this->crearLote(
            $producto,
            5,
            '2026-11-01',
            null,
            12
        );

        $this
            ->withToken($this->tokenDe($usuario))
            ->postJson('/api/ventas', [
                'tipo_comprobante' =>
                    'VENTA RAPIDA',
                'monto_recibido' => 70,
                'detalles' => [
                    [
                        'id_producto' =>
                            $producto->id_producto,
                        'cantidad' => 7,
                    ],
                ],
            ])
            ->assertCreated();

        $loteAntiguo->refresh();
        $loteNuevo->refresh();

        $this->assertSame(
            0,
            $loteAntiguo->cantidad_disponible
        );

        $this->assertSame(
            3,
            $loteNuevo->cantidad_disponible
        );
    }

    public function test_stock_insuficiente_no_crea_venta_ni_modifica_inventario(): void
    {
        $usuario = $this->crearUsuario();

        $this->prepararVenta($usuario);

        $producto = $this->crearProducto(
            3,
            20
        );

        $lote = $this->crearLote(
            $producto,
            3,
            '2026-12-01',
            null,
            10
        );

        $response = $this
            ->withToken($this->tokenDe($usuario))
            ->postJson('/api/ventas', [
                'tipo_comprobante' =>
                    'VENTA RAPIDA',
                'monto_recibido' => 200,
                'detalles' => [
                    [
                        'id_producto' =>
                            $producto->id_producto,
                        'cantidad' => 5,
                    ],
                ],
            ]);

        $response->assertStatus(422);

        $this->assertDatabaseCount(
            'venta',
            0
        );

        $producto->refresh();
        $lote->refresh();

        $this->assertSame(
            3,
            $producto->stock_producto
        );

        $this->assertSame(
            3,
            $lote->cantidad_disponible
        );

        $serie = SerieComprobante::query()
            ->where(
                'serie_documento',
                'NV001'
            )
            ->firstOrFail();

        $this->assertSame(
            1,
            $serie->numero_correlativo
        );
    }
}