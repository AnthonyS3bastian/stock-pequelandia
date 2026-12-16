<?php

namespace Tests\Feature;

use App\Models\Categoria;
use App\Models\Personal;
use App\Models\Producto;
use App\Models\Usuario;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class CategoriaIntegracionTest extends TestCase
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

    public function test_administrador_puede_crear_categoria(): void
    {
        $admin = $this->crearUsuario(
            '11111111',
            'admin_test'
        );

        $response = $this
            ->withToken($this->tokenDe($admin))
            ->postJson('/api/categorias', [
                'nombre_categoria' => 'Juguetes',
                'descripcion_categoria' => 'Para niÃ±os',
                'estado' => true,
            ]);

        $response
            ->assertCreated()
            ->assertJsonPath(
                'data.nombre_categoria',
                'Juguetes'
            )
            ->assertJsonPath(
                'data.estado',
                true
            );

        $this->assertDatabaseHas('categoria', [
            'nombre_categoria' => 'Juguetes',
            'descripcion_categoria' => 'Para niÃ±os',
        ]);
    }

    public function test_creacion_normaliza_espacios_y_descripcion_vacia(): void
    {
        $admin = $this->crearUsuario(
            '11111111',
            'admin_test'
        );

        $response = $this
            ->withToken($this->tokenDe($admin))
            ->postJson('/api/categorias', [
                'nombre_categoria' => '  Peluches  ',
                'descripcion_categoria' => '   ',
                'estado' => true,
            ]);

        $response
            ->assertCreated()
            ->assertJsonPath(
                'data.nombre_categoria',
                'Peluches'
            )
            ->assertJsonPath(
                'data.descripcion_categoria',
                null
            );

        $this->assertDatabaseHas('categoria', [
            'nombre_categoria' => 'Peluches',
            'descripcion_categoria' => null,
        ]);
    }

    public function test_no_permite_categoria_duplicada(): void
    {
        $admin = $this->crearUsuario(
            '11111111',
            'admin_test'
        );

        $this->crearCategoria('Juguetes');

        $response = $this
            ->withToken($this->tokenDe($admin))
            ->postJson('/api/categorias', [
                'nombre_categoria' => 'Juguetes',
                'descripcion_categoria' => null,
                'estado' => true,
            ]);

        $response
            ->assertStatus(422)
            ->assertJsonValidationErrors([
                'nombre_categoria',
            ]);

        $this->assertDatabaseCount(
            'categoria',
            1
        );
    }

    public function test_usuario_autenticado_puede_listar_categorias(): void
    {
        $vendedor = $this->crearUsuario(
            '11111111',
            'vendedor_test',
            'EMPLEADO'
        );

        $this->crearCategoria('Juguetes');
        $this->crearCategoria('Peluches');

        $response = $this
            ->withToken($this->tokenDe($vendedor))
            ->getJson('/api/categorias');

        $response
            ->assertOk()
            ->assertJsonCount(
                2,
                'data'
            );
    }

    public function test_administrador_puede_actualizar_categoria(): void
    {
        $admin = $this->crearUsuario(
            '11111111',
            'admin_test'
        );

        $categoria = $this->crearCategoria();

        $response = $this
            ->withToken($this->tokenDe($admin))
            ->putJson(
                "/api/categorias/{$categoria->id_categoria}",
                [
                    'nombre_categoria' => 'Juguetes Educativos',
                    'descripcion_categoria' => '  Nueva descripcion  ',
                    'estado' => false,
                ]
            );

        $response
            ->assertOk()
            ->assertJsonPath(
                'data.nombre_categoria',
                'Juguetes Educativos'
            )
            ->assertJsonPath(
                'data.descripcion_categoria',
                'Nueva descripcion'
            )
            ->assertJsonPath(
                'data.estado',
                0
            );

        $this->assertDatabaseHas('categoria', [
            'id_categoria' => $categoria->id_categoria,
            'nombre_categoria' => 'Juguetes Educativos',
            'estado' => false,
        ]);
    }

    public function test_administrador_puede_eliminar_categoria_sin_productos(): void
    {
        $admin = $this->crearUsuario(
            '11111111',
            'admin_test'
        );

        $categoria = $this->crearCategoria();

        $response = $this
            ->withToken($this->tokenDe($admin))
            ->deleteJson(
                "/api/categorias/{$categoria->id_categoria}"
            );

        $response->assertOk();

        $this->assertDatabaseMissing('categoria', [
            'id_categoria' => $categoria->id_categoria,
        ]);
    }

    public function test_no_permite_eliminar_categoria_con_productos(): void
    {
        $admin = $this->crearUsuario(
            '11111111',
            'admin_test'
        );

        $categoria = $this->crearCategoria();

        Producto::create([
            'codigo_producto' => 'PROD000001',
            'nombre_producto' => 'Producto prueba',
            'descripcion_producto' => null,
            'id_categoria' => $categoria->id_categoria,
            'precio_producto' => 20,
            'costo_producto' => 10,
            'fecha_caducidad' => null,
            'stock_producto' => 0,
            'stock_minimo_producto' => 0,
            'estado' => true,
        ]);

        $response = $this
            ->withToken($this->tokenDe($admin))
            ->deleteJson(
                "/api/categorias/{$categoria->id_categoria}"
            );

        $response
            ->assertStatus(422)
            ->assertJsonValidationErrors([
                'categoria',
            ]);

        $this->assertDatabaseHas('categoria', [
            'id_categoria' => $categoria->id_categoria,
        ]);
    }

    public function test_vendedor_no_puede_crear_categoria(): void
    {
        $vendedor = $this->crearUsuario(
            '11111111',
            'vendedor_test',
            'EMPLEADO'
        );

        $response = $this
            ->withToken($this->tokenDe($vendedor))
            ->postJson('/api/categorias', [
                'nombre_categoria' => 'Prohibida',
                'descripcion_categoria' => null,
                'estado' => true,
            ]);

        $response->assertForbidden();

        $this->assertDatabaseMissing('categoria', [
            'nombre_categoria' => 'Prohibida',
        ]);
    }
}