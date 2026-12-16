<?php

namespace Tests\Feature;

use App\Models\Categoria;
use App\Models\CodigoBarra;
use App\Models\Personal;
use App\Models\Producto;
use App\Models\Usuario;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class ProductoCodigoIntegracionTest extends TestCase
{
    use RefreshDatabase;

    private function crearUsuario(
        string $dni,
        string $nombreUsuario,
        string $rol = 'ADMINISTRADOR'
    ): Usuario {
        $personal = Personal::create([
            'dni_personal' => $dni,
            'nombre_personal' => 'Usuario',
            'apellido_personal' => 'Prueba',
            'tel_personal' => null,
        ]);

        return Usuario::create([
            'rol_usuario' => $rol,
            'nombre_usuario' => $nombreUsuario,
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

    private function crearCategoria(
        string $nombre = 'Juguetes'
    ): Categoria {
        return Categoria::create([
            'nombre_categoria' => $nombre,
            'descripcion_categoria' => 'Categoria de prueba',
            'estado' => true,
        ]);
    }

    private function crearProducto(
        Categoria $categoria,
        string $nombre = 'Oso de peluche'
    ): Producto {
        return Producto::create([
            'codigo_producto' => 'PROD000001',
            'nombre_producto' => $nombre,
            'descripcion_producto' => 'Producto de prueba',
            'id_categoria' => $categoria->id_categoria,
            'precio_producto' => 29.90,
            'costo_producto' => 0,
            'fecha_caducidad' => null,
            'stock_producto' => 0,
            'stock_minimo_producto' => 2,
            'estado' => true,
        ]);
    }

    public function test_administrador_puede_crear_producto_con_varios_codigos(): void
    {
        $admin = $this->crearUsuario(
            '11111111',
            'admin_test'
        );

        $categoria = $this->crearCategoria();

        $response = $this
            ->withToken($this->tokenDe($admin))
            ->postJson('/api/productos', [
                'nombre_producto' => 'Muñeca educativa',
                'descripcion_producto' => 'Producto nuevo',
                'id_categoria' => $categoria->id_categoria,
                'precio_producto' => 45.90,
                'stock_minimo_producto' => 3,
                'estado' => true,
                'codigos_barra' => [
                    '7750000000011',
                    '7750000000028',
                ],
            ]);

        $response
            ->assertCreated()
            ->assertJsonPath(
                'data.nombre_producto',
                'Muñeca educativa'
            );

        $producto = Producto::query()
            ->where(
                'nombre_producto',
                'Muñeca educativa'
            )
            ->firstOrFail();

        $this->assertSame(
            'PROD' . str_pad(
                (string) $producto->id_producto,
                6,
                '0',
                STR_PAD_LEFT
            ),
            $producto->codigo_producto
        );

        $this->assertDatabaseHas('codigo_barra', [
            'codigo_barra' => '7750000000011',
            'id_producto' => $producto->id_producto,
        ]);

        $this->assertDatabaseHas('codigo_barra', [
            'codigo_barra' => '7750000000028',
            'id_producto' => $producto->id_producto,
        ]);

        $this->assertSame(
            2,
            CodigoBarra::query()
                ->where(
                    'id_producto',
                    $producto->id_producto
                )
                ->count()
        );
    }

    public function test_no_permite_codigos_repetidos_en_mismo_producto(): void
    {
        $admin = $this->crearUsuario(
            '11111111',
            'admin_test'
        );

        $categoria = $this->crearCategoria();

        $response = $this
            ->withToken($this->tokenDe($admin))
            ->postJson('/api/productos', [
                'nombre_producto' => 'Producto repetido',
                'id_categoria' => $categoria->id_categoria,
                'precio_producto' => 20,
                'stock_minimo_producto' => 0,
                'estado' => true,
                'codigos_barra' => [
                    'ABC123',
                    'ABC123',
                ],
            ]);

        $response
            ->assertStatus(422)
            ->assertJsonValidationErrors([
                'codigos_barra.0',
                'codigos_barra.1',
            ]);

        $this->assertDatabaseMissing('producto', [
            'nombre_producto' => 'Producto repetido',
        ]);
    }

    public function test_no_permite_codigo_que_ya_pertenece_a_otro_producto(): void
    {
        $admin = $this->crearUsuario(
            '11111111',
            'admin_test'
        );

        $categoria = $this->crearCategoria();

        $producto = $this->crearProducto(
            $categoria,
            'Producto existente'
        );

        CodigoBarra::create([
            'codigo_barra' => 'CODIGO-OCUPADO',
            'id_producto' => $producto->id_producto,
            'estado' => true,
        ]);

        $response = $this
            ->withToken($this->tokenDe($admin))
            ->postJson('/api/productos', [
                'nombre_producto' => 'Producto nuevo',
                'id_categoria' => $categoria->id_categoria,
                'precio_producto' => 30,
                'stock_minimo_producto' => 0,
                'estado' => true,
                'codigos_barra' => [
                    'CODIGO-OCUPADO',
                ],
            ]);

        $response
            ->assertStatus(422)
            ->assertJsonValidationErrors([
                'codigos_barra.0',
            ]);

        $this->assertDatabaseMissing('producto', [
            'nombre_producto' => 'Producto nuevo',
        ]);
    }

    public function test_administrador_puede_actualizar_y_sincronizar_codigos(): void
    {
        $admin = $this->crearUsuario(
            '11111111',
            'admin_test'
        );

        $categoria = $this->crearCategoria();

        $producto = $this->crearProducto(
            $categoria
        );

        $codigoConservado = CodigoBarra::create([
            'codigo_barra' => 'CODIGO-A',
            'id_producto' => $producto->id_producto,
            'estado' => true,
        ]);

        $codigoRetirado = CodigoBarra::create([
            'codigo_barra' => 'CODIGO-B',
            'id_producto' => $producto->id_producto,
            'estado' => true,
        ]);

        $response = $this
            ->withToken($this->tokenDe($admin))
            ->putJson(
                "/api/productos/{$producto->id_producto}",
                [
                    'nombre_producto' => 'Oso actualizado',
                    'descripcion_producto' => 'Actualizado',
                    'id_categoria' => $categoria->id_categoria,
                    'precio_producto' => 35.50,
                    'stock_minimo_producto' => 4,
                    'estado' => true,
                    'codigos_barra' => [
                        'CODIGO-A',
                        'CODIGO-C',
                    ],
                ]
            );

        $response
            ->assertOk()
            ->assertJsonPath(
                'data.nombre_producto',
                'Oso actualizado'
            );

        $this->assertDatabaseHas('codigo_barra', [
            'id_codigo_barra' =>
                $codigoConservado->id_codigo_barra,
            'estado' => true,
        ]);

        $this->assertDatabaseHas('codigo_barra', [
            'id_codigo_barra' =>
                $codigoRetirado->id_codigo_barra,
            'estado' => false,
        ]);

        $this->assertDatabaseHas('codigo_barra', [
            'codigo_barra' => 'CODIGO-C',
            'id_producto' => $producto->id_producto,
            'estado' => true,
        ]);
    }

    public function test_actualizacion_rechaza_codigo_de_otro_producto(): void
    {
        $admin = $this->crearUsuario(
            '11111111',
            'admin_test'
        );

        $categoria = $this->crearCategoria();

        $productoA = $this->crearProducto(
            $categoria,
            'Producto A'
        );

        $productoB = Producto::create([
            'codigo_producto' => 'PROD000002',
            'nombre_producto' => 'Producto B',
            'descripcion_producto' => null,
            'id_categoria' => $categoria->id_categoria,
            'precio_producto' => 25,
            'costo_producto' => 0,
            'fecha_caducidad' => null,
            'stock_producto' => 0,
            'stock_minimo_producto' => 0,
            'estado' => true,
        ]);

        CodigoBarra::create([
            'codigo_barra' => 'CODIGO-B',
            'id_producto' => $productoB->id_producto,
            'estado' => true,
        ]);

        $response = $this
            ->withToken($this->tokenDe($admin))
            ->putJson(
                "/api/productos/{$productoA->id_producto}",
                [
                    'nombre_producto' => 'Producto A',
                    'descripcion_producto' => null,
                    'id_categoria' => $categoria->id_categoria,
                    'precio_producto' => 20,
                    'stock_minimo_producto' => 0,
                    'estado' => true,
                    'codigos_barra' => [
                        'CODIGO-B',
                    ],
                ]
            );

        $response
            ->assertStatus(422)
            ->assertJsonValidationErrors([
                'codigos_barra',
            ]);
    }

    public function test_producto_puede_buscarse_por_codigo_de_barras(): void
    {
        $vendedor = $this->crearUsuario(
            '11111111',
            'vendedor_test',
            'EMPLEADO'
        );

        $categoria = $this->crearCategoria();

        $producto = $this->crearProducto(
            $categoria
        );

        CodigoBarra::create([
            'codigo_barra' => '7751234567890',
            'id_producto' => $producto->id_producto,
            'estado' => true,
        ]);

        $response = $this
            ->withToken($this->tokenDe($vendedor))
            ->getJson(
                '/api/productos/codigo/7751234567890'
            );

        $response
            ->assertOk()
            ->assertJsonPath(
                'data.id_producto',
                $producto->id_producto
            )
            ->assertJsonPath(
                'data.nombre_producto',
                'Oso de peluche'
            );
    }

    public function test_codigo_inexistente_devuelve_404(): void
    {
        $vendedor = $this->crearUsuario(
            '11111111',
            'vendedor_test',
            'EMPLEADO'
        );

        $response = $this
            ->withToken($this->tokenDe($vendedor))
            ->getJson(
                '/api/productos/codigo/NO-EXISTE'
            );

        $response
            ->assertNotFound()
            ->assertJsonPath(
                'mensaje',
                'Producto no encontrado.'
            );
    }

    public function test_vendedor_no_puede_crear_producto(): void
    {
        $vendedor = $this->crearUsuario(
            '11111111',
            'vendedor_test',
            'EMPLEADO'
        );

        $categoria = $this->crearCategoria();

        $response = $this
            ->withToken($this->tokenDe($vendedor))
            ->postJson('/api/productos', [
                'nombre_producto' => 'Producto prohibido',
                'id_categoria' => $categoria->id_categoria,
                'precio_producto' => 10,
                'stock_minimo_producto' => 0,
                'estado' => true,
            ]);

        $response->assertForbidden();

        $this->assertDatabaseMissing('producto', [
            'nombre_producto' => 'Producto prohibido',
        ]);
    }

    public function test_categoria_inexistente_es_rechazada(): void
    {
        $admin = $this->crearUsuario(
            '11111111',
            'admin_test'
        );

        $response = $this
            ->withToken($this->tokenDe($admin))
            ->postJson('/api/productos', [
                'nombre_producto' => 'Producto invalido',
                'id_categoria' => 999999,
                'precio_producto' => 10,
                'stock_minimo_producto' => 0,
                'estado' => true,
            ]);

        $response
            ->assertStatus(422)
            ->assertJsonValidationErrors([
                'id_categoria',
            ]);

        $this->assertDatabaseMissing('producto', [
            'nombre_producto' => 'Producto invalido',
        ]);
    }
}