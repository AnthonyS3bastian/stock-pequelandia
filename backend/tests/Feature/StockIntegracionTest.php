<?php

namespace Tests\Feature;

use App\Models\Categoria;
use App\Models\LoteProducto;
use App\Models\Personal;
use App\Models\Producto;
use App\Models\Usuario;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class StockIntegracionTest extends TestCase
{
    use RefreshDatabase;

    private function crearAdmin(): Usuario
    {
        $personal = Personal::create([
            'dni_personal' => '11111111',
            'nombre_personal' => 'Admin',
            'apellido_personal' => 'Prueba',
            'tel_personal' => null,
        ]);

        return Usuario::create([
            'rol_usuario' => 'ADMINISTRADOR',
            'nombre_usuario' => 'admin_test',
            'password' => 'Clave123!',
            'estado_usuario' => true,
            'id_personal' => $personal->id_personal,
        ]);
    }

    private function tokenDe(Usuario $usuario): string
    {
        return $usuario
            ->createToken('test_token')
            ->plainTextToken;
    }

    private function crearProducto(
        int $stock = 0,
        float $costo = 10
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
            'precio_producto' => 30,
            'costo_producto' => $costo,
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
        float $costo = 10
    ): LoteProducto {
        return LoteProducto::create([
            'id_producto' => $producto->id_producto,
            'cantidad_inicial' => $cantidad,
            'cantidad_disponible' => $cantidad,
            'costo_unitario' => $costo,
            'fecha_ingreso' => $fechaIngreso,
            'fecha_caducidad' => null,
            'estado' => true,
        ]);
    }

    public function test_agregar_stock_incrementa_total_y_crea_lote(): void
    {
        $admin = $this->crearAdmin();
        $producto = $this->crearProducto();

        $response = $this
            ->withToken($this->tokenDe($admin))
            ->patchJson(
                "/api/productos/{$producto->id_producto}/stock",
                [
                    'operacion' => 'agregar',
                    'cantidad' => 8,
                ]
            );

        $response
            ->assertOk()
            ->assertJsonPath(
                'data.stock_producto',
                8
            );

        $producto->refresh();

        $this->assertSame(
            8,
            $producto->stock_producto
        );

        $this->assertDatabaseHas('lote_producto', [
            'id_producto' => $producto->id_producto,
            'cantidad_inicial' => 8,
            'cantidad_disponible' => 8,
        ]);
    }

    public function test_retirar_stock_descuenta_lotes_en_orden_fifo(): void
    {
        $admin = $this->crearAdmin();

        $producto = $this->crearProducto(
            15
        );

        $loteAntiguo = $this->crearLote(
            $producto,
            10,
            '2026-01-01'
        );

        $loteNuevo = $this->crearLote(
            $producto,
            5,
            '2026-02-01'
        );

        $response = $this
            ->withToken($this->tokenDe($admin))
            ->patchJson(
                "/api/productos/{$producto->id_producto}/stock",
                [
                    'operacion' => 'retirar',
                    'cantidad' => 12,
                ]
            );

        $response
            ->assertOk()
            ->assertJsonPath(
                'data.stock_producto',
                3
            );

        $producto->refresh();
        $loteAntiguo->refresh();
        $loteNuevo->refresh();

        $this->assertSame(
            3,
            $producto->stock_producto
        );

        $this->assertSame(
            0,
            $loteAntiguo->cantidad_disponible
        );

        $this->assertSame(
            3,
            $loteNuevo->cantidad_disponible
        );
    }

    public function test_establecer_stock_menor_descuenta_lotes(): void
    {
        $admin = $this->crearAdmin();

        $producto = $this->crearProducto(
            10
        );

        $lote = $this->crearLote(
            $producto,
            10,
            '2026-01-01'
        );

        $response = $this
            ->withToken($this->tokenDe($admin))
            ->patchJson(
                "/api/productos/{$producto->id_producto}/stock",
                [
                    'operacion' => 'establecer',
                    'cantidad' => 4,
                ]
            );

        $response
            ->assertOk()
            ->assertJsonPath(
                'data.stock_producto',
                4
            );

        $producto->refresh();
        $lote->refresh();

        $this->assertSame(
            4,
            $producto->stock_producto
        );

        $this->assertSame(
            4,
            $lote->cantidad_disponible
        );
    }

    public function test_establecer_stock_mayor_crea_lote_por_diferencia(): void
    {
        $admin = $this->crearAdmin();

        $producto = $this->crearProducto(
            5,
            12.50
        );

        $this->crearLote(
            $producto,
            5,
            '2026-01-01',
            12.50
        );

        $response = $this
            ->withToken($this->tokenDe($admin))
            ->patchJson(
                "/api/productos/{$producto->id_producto}/stock",
                [
                    'operacion' => 'establecer',
                    'cantidad' => 9,
                ]
            );

        $response
            ->assertOk()
            ->assertJsonPath(
                'data.stock_producto',
                9
            );

        $producto->refresh();

        $this->assertSame(
            9,
            $producto->stock_producto
        );

        $this->assertSame(
            2,
            $producto->lotes()->count()
        );

        $this->assertDatabaseHas('lote_producto', [
            'id_producto' => $producto->id_producto,
            'cantidad_inicial' => 4,
            'cantidad_disponible' => 4,
        ]);
    }

    public function test_no_permite_retirar_mas_que_stock_general(): void
    {
        $admin = $this->crearAdmin();

        $producto = $this->crearProducto(
            5
        );

        $this->crearLote(
            $producto,
            5,
            '2026-01-01'
        );

        $response = $this
            ->withToken($this->tokenDe($admin))
            ->patchJson(
                "/api/productos/{$producto->id_producto}/stock",
                [
                    'operacion' => 'retirar',
                    'cantidad' => 6,
                ]
            );

        $response
            ->assertStatus(422)
            ->assertJsonValidationErrors([
                'cantidad',
            ]);

        $producto->refresh();

        $this->assertSame(
            5,
            $producto->stock_producto
        );

        $this->assertSame(
            5,
            (int) $producto
                ->lotes()
                ->sum('cantidad_disponible')
        );
    }

    public function test_detecta_inconsistencia_entre_stock_y_lotes(): void
    {
        $admin = $this->crearAdmin();

        /*
         * Stock general indica 10,
         * pero los lotes solo respaldan 4.
         */
        $producto = $this->crearProducto(
            10
        );

        $this->crearLote(
            $producto,
            4,
            '2026-01-01'
        );

        $response = $this
            ->withToken($this->tokenDe($admin))
            ->patchJson(
                "/api/productos/{$producto->id_producto}/stock",
                [
                    'operacion' => 'retirar',
                    'cantidad' => 6,
                ]
            );

        $response
            ->assertStatus(422)
            ->assertJsonValidationErrors([
                'stock',
            ]);

        /*
         * La transaccion debe revertirse.
         */
        $producto->refresh();

        $this->assertSame(
            10,
            $producto->stock_producto
        );

        $this->assertSame(
            4,
            (int) $producto
                ->lotes()
                ->sum('cantidad_disponible')
        );
    }

    public function test_agregar_y_retirar_exigen_cantidad_mayor_que_cero(): void
    {
        $admin = $this->crearAdmin();
        $producto = $this->crearProducto();

        $token = $this->tokenDe($admin);

        $this
            ->withToken($token)
            ->patchJson(
                "/api/productos/{$producto->id_producto}/stock",
                [
                    'operacion' => 'agregar',
                    'cantidad' => 0,
                ]
            )
            ->assertStatus(422)
            ->assertJsonValidationErrors([
                'cantidad',
            ]);

        $this
            ->withToken($token)
            ->patchJson(
                "/api/productos/{$producto->id_producto}/stock",
                [
                    'operacion' => 'retirar',
                    'cantidad' => 0,
                ]
            )
            ->assertStatus(422)
            ->assertJsonValidationErrors([
                'cantidad',
            ]);

        $producto->refresh();

        $this->assertSame(
            0,
            $producto->stock_producto
        );
    }

    public function test_operacion_de_stock_invalida_es_rechazada(): void
    {
        $admin = $this->crearAdmin();
        $producto = $this->crearProducto();

        $response = $this
            ->withToken($this->tokenDe($admin))
            ->patchJson(
                "/api/productos/{$producto->id_producto}/stock",
                [
                    'operacion' => 'inventada',
                    'cantidad' => 5,
                ]
            );

        $response
            ->assertStatus(422)
            ->assertJsonValidationErrors([
                'operacion',
            ]);

        $producto->refresh();

        $this->assertSame(
            0,
            $producto->stock_producto
        );
    }

    public function test_vendedor_no_puede_ajustar_stock_manualmente(): void
    {
        $personal = Personal::create([
            'dni_personal' => '22222222',
            'nombre_personal' => 'Vendedor',
            'apellido_personal' => 'Prueba',
            'tel_personal' => null,
        ]);

        $vendedor = Usuario::create([
            'rol_usuario' => 'EMPLEADO',
            'nombre_usuario' => 'vendedor_test',
            'password' => 'Clave123!',
            'estado_usuario' => true,
            'id_personal' => $personal->id_personal,
        ]);

        $producto = $this->crearProducto();

        $response = $this
            ->withToken($this->tokenDe($vendedor))
            ->patchJson(
                "/api/productos/{$producto->id_producto}/stock",
                [
                    'operacion' => 'agregar',
                    'cantidad' => 5,
                ]
            );

        $response->assertForbidden();

        $producto->refresh();

        $this->assertSame(
            0,
            $producto->stock_producto
        );

        $this->assertSame(
            0,
            $producto->lotes()->count()
        );
    }
}