<?php

namespace Tests\Feature;

use App\Models\Categoria;
use App\Models\CodigoBarra;
use App\Models\Personal;
use App\Models\Producto;
use App\Models\Usuario;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class AbastecimientoIntegracionTest extends TestCase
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

    private function crearCategoria(): Categoria
    {
        return Categoria::create([
            'nombre_categoria' => 'Juguetes',
            'descripcion_categoria' => null,
            'estado' => true,
        ]);
    }

    private function crearProducto(
        Categoria $categoria,
        string $codigo,
        string $nombre,
        bool $estado = true
    ): Producto {
        return Producto::create([
            'codigo_producto' => $codigo,
            'nombre_producto' => $nombre,
            'descripcion_producto' => null,
            'id_categoria' => $categoria->id_categoria,
            'precio_producto' => 30,
            'costo_producto' => 10,
            'fecha_caducidad' => null,
            'stock_producto' => 0,
            'stock_minimo_producto' => 2,
            'estado' => $estado,
        ]);
    }

    public function test_abastecimiento_crea_lote_e_incrementa_stock(): void
    {
        $admin = $this->crearAdmin();
        $categoria = $this->crearCategoria();

        $producto = $this->crearProducto(
            $categoria,
            'PROD000001',
            'Oso'
        );

        $response = $this
            ->withToken($this->tokenDe($admin))
            ->postJson('/api/abastecimientos', [
                'id_producto' => $producto->id_producto,
                'cantidad' => 15,
                'costo_unitario' => 12.50,
                'fecha_caducidad' => '2030-12-31',
            ]);

        $response
            ->assertCreated()
            ->assertJsonPath(
                'data.cantidad_inicial',
                15
            )
            ->assertJsonPath(
                'data.cantidad_disponible',
                15
            );

        $this->assertDatabaseHas('lote_producto', [
            'id_producto' => $producto->id_producto,
            'cantidad_inicial' => 15,
            'cantidad_disponible' => 15,
        ]);

        $producto->refresh();

        $this->assertSame(
            15,
            $producto->stock_producto
        );

        $this->assertSame(
            '12.50',
            $producto->costo_producto
        );
    }

    public function test_abastecimientos_acumulan_stock_y_generan_lotes_independientes(): void
    {
        $admin = $this->crearAdmin();
        $categoria = $this->crearCategoria();

        $producto = $this->crearProducto(
            $categoria,
            'PROD000001',
            'Oso'
        );

        $token = $this->tokenDe($admin);

        $this
            ->withToken($token)
            ->postJson('/api/abastecimientos', [
                'id_producto' => $producto->id_producto,
                'cantidad' => 10,
                'costo_unitario' => 11,
            ])
            ->assertCreated();

        $this
            ->withToken($token)
            ->postJson('/api/abastecimientos', [
                'id_producto' => $producto->id_producto,
                'cantidad' => 7,
                'costo_unitario' => 13,
            ])
            ->assertCreated();

        $producto->refresh();

        $this->assertSame(
            17,
            $producto->stock_producto
        );

        $this->assertSame(
            2,
            $producto->lotes()->count()
        );

        $this->assertSame(
            '13.00',
            $producto->costo_producto
        );
    }

    public function test_abastecimiento_puede_actualizar_precio_de_venta(): void
    {
        $admin = $this->crearAdmin();
        $categoria = $this->crearCategoria();

        $producto = $this->crearProducto(
            $categoria,
            'PROD000001',
            'Oso'
        );

        $this
            ->withToken($this->tokenDe($admin))
            ->postJson('/api/abastecimientos', [
                'id_producto' => $producto->id_producto,
                'cantidad' => 5,
                'costo_unitario' => 15,
                'precio_venta' => 42.90,
            ])
            ->assertCreated();

        $producto->refresh();

        $this->assertSame(
            '42.90',
            $producto->precio_producto
        );
    }

    public function test_abastecimiento_sin_precio_nuevo_conserva_precio_actual(): void
    {
        $admin = $this->crearAdmin();
        $categoria = $this->crearCategoria();

        $producto = $this->crearProducto(
            $categoria,
            'PROD000001',
            'Oso'
        );

        $this
            ->withToken($this->tokenDe($admin))
            ->postJson('/api/abastecimientos', [
                'id_producto' => $producto->id_producto,
                'cantidad' => 5,
                'costo_unitario' => 15,
            ])
            ->assertCreated();

        $producto->refresh();

        $this->assertSame(
            '30.00',
            $producto->precio_producto
        );
    }

    public function test_abastecimiento_puede_agregar_codigo_al_mismo_producto(): void
    {
        $admin = $this->crearAdmin();
        $categoria = $this->crearCategoria();

        $producto = $this->crearProducto(
            $categoria,
            'PROD000001',
            'Oso'
        );

        $this
            ->withToken($this->tokenDe($admin))
            ->postJson('/api/abastecimientos', [
                'id_producto' => $producto->id_producto,
                'cantidad' => 5,
                'costo_unitario' => 10,
                'codigo_barra' => '7759999999991',
            ])
            ->assertCreated();

        $this->assertDatabaseHas('codigo_barra', [
            'codigo_barra' => '7759999999991',
            'id_producto' => $producto->id_producto,
            'estado' => true,
        ]);
    }

    public function test_reactiva_codigo_inactivo_del_mismo_producto(): void
    {
        $admin = $this->crearAdmin();
        $categoria = $this->crearCategoria();

        $producto = $this->crearProducto(
            $categoria,
            'PROD000001',
            'Oso'
        );

        $codigo = CodigoBarra::create([
            'codigo_barra' => 'CODIGO-ANTIGUO',
            'id_producto' => $producto->id_producto,
            'estado' => false,
        ]);

        $this
            ->withToken($this->tokenDe($admin))
            ->postJson('/api/abastecimientos', [
                'id_producto' => $producto->id_producto,
                'cantidad' => 5,
                'costo_unitario' => 10,
                'codigo_barra' => 'CODIGO-ANTIGUO',
            ])
            ->assertCreated();

        $codigo->refresh();

        $this->assertTrue(
            $codigo->estado
        );
    }

    public function test_rechaza_codigo_que_pertenece_a_otro_producto(): void
    {
        $admin = $this->crearAdmin();
        $categoria = $this->crearCategoria();

        $productoA = $this->crearProducto(
            $categoria,
            'PROD000001',
            'Producto A'
        );

        $productoB = $this->crearProducto(
            $categoria,
            'PROD000002',
            'Producto B'
        );

        CodigoBarra::create([
            'codigo_barra' => 'CODIGO-OCUPADO',
            'id_producto' => $productoB->id_producto,
            'estado' => true,
        ]);

        $response = $this
            ->withToken($this->tokenDe($admin))
            ->postJson('/api/abastecimientos', [
                'id_producto' => $productoA->id_producto,
                'cantidad' => 5,
                'costo_unitario' => 10,
                'codigo_barra' => 'CODIGO-OCUPADO',
            ]);

        $response
            ->assertStatus(422)
            ->assertJsonValidationErrors([
                'codigo_barra',
            ]);

        $productoA->refresh();

        $this->assertSame(
            0,
            $productoA->stock_producto
        );

        $this->assertSame(
            0,
            $productoA->lotes()->count()
        );
    }

    public function test_rechaza_abastecimiento_de_producto_inactivo(): void
    {
        $admin = $this->crearAdmin();
        $categoria = $this->crearCategoria();

        $producto = $this->crearProducto(
            $categoria,
            'PROD000001',
            'Producto inactivo',
            false
        );

        $response = $this
            ->withToken($this->tokenDe($admin))
            ->postJson('/api/abastecimientos', [
                'id_producto' => $producto->id_producto,
                'cantidad' => 5,
                'costo_unitario' => 10,
            ]);

        $response
            ->assertStatus(422)
            ->assertJsonValidationErrors([
                'id_producto',
            ]);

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

    public function test_mantiene_como_caducidad_general_la_fecha_mas_proxima(): void
    {
        $admin = $this->crearAdmin();
        $categoria = $this->crearCategoria();

        $producto = $this->crearProducto(
            $categoria,
            'PROD000001',
            'Producto perecible'
        );

        $token = $this->tokenDe($admin);

        $this
            ->withToken($token)
            ->postJson('/api/abastecimientos', [
                'id_producto' => $producto->id_producto,
                'cantidad' => 5,
                'costo_unitario' => 10,
                'fecha_caducidad' => '2030-12-31',
            ])
            ->assertCreated();

        $this
            ->withToken($token)
            ->postJson('/api/abastecimientos', [
                'id_producto' => $producto->id_producto,
                'cantidad' => 5,
                'costo_unitario' => 11,
                'fecha_caducidad' => '2030-06-15',
            ])
            ->assertCreated();

        $producto->refresh();

        $this->assertSame(
            '2030-06-15',
            $producto->fecha_caducidad
                ->format('Y-m-d')
        );
    }
}