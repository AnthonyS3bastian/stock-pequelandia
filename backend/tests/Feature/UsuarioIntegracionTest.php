<?php

namespace Tests\Feature;

use App\Models\Personal;
use App\Models\Usuario;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class UsuarioIntegracionTest extends TestCase
{
    use RefreshDatabase;

    private function crearUsuario(
        string $dni,
        string $nombreUsuario,
        string $rol = 'ADMINISTRADOR',
        bool $activo = true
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
            'estado_usuario' => $activo,
            'id_personal' => $personal->id_personal,
        ]);
    }

    private function tokenDe(Usuario $usuario): string
    {
        return $usuario
            ->createToken('test_token')
            ->plainTextToken;
    }

    public function test_administrador_puede_crear_vendedor(): void
    {
        $admin = $this->crearUsuario(
            '11111111',
            'admin_test'
        );

        $response = $this
            ->withToken($this->tokenDe($admin))
            ->postJson('/api/usuarios', [
                'dni_personal' => '22222222',
                'nombre_personal' => 'Juan',
                'apellido_personal' => 'Perez',
                'tel_personal' => '987654321',
                'nombre_usuario' => 'juan_perez',
            ]);

        $response
            ->assertCreated()
            ->assertJsonPath(
                'usuario.nombre_usuario',
                'juan_perez'
            )
            ->assertJsonPath(
                'usuario.rol_usuario',
                'EMPLEADO'
            )
            ->assertJsonPath(
                'usuario.estado_usuario',
                true
            );

        $this->assertDatabaseHas('personal', [
            'dni_personal' => '22222222',
        ]);

        $this->assertDatabaseHas('usuario', [
            'nombre_usuario' => 'juan_perez',
            'rol_usuario' => 'EMPLEADO',
        ]);

        $vendedor = Usuario::where(
            'nombre_usuario',
            'juan_perez'
        )->firstOrFail();

        $this->assertTrue(
            Hash::check(
                '22222222',
                $vendedor->password
            )
        );
    }

    public function test_no_permite_dni_duplicado(): void
    {
        $admin = $this->crearUsuario(
            '11111111',
            'admin_test'
        );

        $this->crearUsuario(
            '22222222',
            'existente',
            'EMPLEADO'
        );

        $response = $this
            ->withToken($this->tokenDe($admin))
            ->postJson('/api/usuarios', [
                'dni_personal' => '22222222',
                'nombre_personal' => 'Otro',
                'apellido_personal' => 'Vendedor',
                'nombre_usuario' => 'nuevo_vendedor',
            ]);

        $response
            ->assertStatus(422)
            ->assertJsonValidationErrors([
                'dni_personal',
            ]);
    }

    public function test_no_permite_nombre_usuario_duplicado(): void
    {
        $admin = $this->crearUsuario(
            '11111111',
            'admin_test'
        );

        $this->crearUsuario(
            '22222222',
            'vendedor',
            'EMPLEADO'
        );

        $response = $this
            ->withToken($this->tokenDe($admin))
            ->postJson('/api/usuarios', [
                'dni_personal' => '33333333',
                'nombre_personal' => 'Otro',
                'apellido_personal' => 'Vendedor',
                'nombre_usuario' => 'vendedor',
            ]);

        $response
            ->assertStatus(422)
            ->assertJsonValidationErrors([
                'nombre_usuario',
            ]);
    }

    public function test_administrador_puede_desactivar_vendedor_y_se_revocan_sus_tokens(): void
    {
        $admin = $this->crearUsuario(
            '11111111',
            'admin_test'
        );

        $vendedor = $this->crearUsuario(
            '22222222',
            'vendedor_test',
            'EMPLEADO'
        );

        $this->tokenDe($vendedor);

        $this->assertDatabaseCount(
            'personal_access_tokens',
            1
        );

        $response = $this
            ->withToken($this->tokenDe($admin))
            ->patchJson(
                "/api/usuarios/{$vendedor->id_usuario}/estado"
            );

        $response
            ->assertOk()
            ->assertJsonPath(
                'usuario.estado_usuario',
                false
            );

        $this->assertDatabaseHas('usuario', [
            'id_usuario' => $vendedor->id_usuario,
            'estado_usuario' => false,
        ]);

        $this->assertDatabaseMissing(
            'personal_access_tokens',
            [
                'tokenable_id' => $vendedor->id_usuario,
            ]
        );
    }

    public function test_administrador_puede_reactivar_vendedor(): void
    {
        $admin = $this->crearUsuario(
            '11111111',
            'admin_test'
        );

        $vendedor = $this->crearUsuario(
            '22222222',
            'vendedor_test',
            'EMPLEADO',
            false
        );

        $response = $this
            ->withToken($this->tokenDe($admin))
            ->patchJson(
                "/api/usuarios/{$vendedor->id_usuario}/estado"
            );

        $response
            ->assertOk()
            ->assertJsonPath(
                'usuario.estado_usuario',
                true
            );

        $this->assertDatabaseHas('usuario', [
            'id_usuario' => $vendedor->id_usuario,
            'estado_usuario' => true,
        ]);
    }

    public function test_restablecer_password_usa_dni_y_revoca_tokens_del_vendedor(): void
    {
        $admin = $this->crearUsuario(
            '11111111',
            'admin_test'
        );

        $vendedor = $this->crearUsuario(
            '22222222',
            'vendedor_test',
            'EMPLEADO'
        );

        $this->tokenDe($vendedor);

        $response = $this
            ->withToken($this->tokenDe($admin))
            ->patchJson(
                "/api/usuarios/{$vendedor->id_usuario}/restablecer-password"
            );

        $response->assertOk();

        $vendedor->refresh();

        $this->assertTrue(
            Hash::check(
                '22222222',
                $vendedor->password
            )
        );

        $this->assertDatabaseMissing(
            'personal_access_tokens',
            [
                'tokenable_id' => $vendedor->id_usuario,
            ]
        );
    }
}