<?php

namespace Tests\Feature;

use App\Models\Personal;
use App\Models\Usuario;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class AuthIntegracionTest extends TestCase
{
    use RefreshDatabase;

    private function crearUsuario(
        string $nombreUsuario = 'admin_test',
        string $password = 'Clave123!',
        string $rol = 'ADMINISTRADOR',
        bool $activo = true
    ): Usuario {
        $personal = Personal::create([
            'dni_personal' => '12345678',
            'nombre_personal' => 'Usuario',
            'apellido_personal' => 'Prueba',
            'tel_personal' => null,
        ]);

        return Usuario::create([
            'rol_usuario' => $rol,
            'nombre_usuario' => $nombreUsuario,
            'password' => $password,
            'estado_usuario' => $activo,
            'id_personal' => $personal->id_personal,
        ]);
    }

    public function test_login_correcto_devuelve_usuario_y_token(): void
    {
        $this->crearUsuario();

        $response = $this->postJson('/api/login', [
            'nombre_usuario' => 'admin_test',
            'password' => 'Clave123!',
        ]);

        $response
            ->assertOk()
            ->assertJsonPath(
                'usuario.nombre_usuario',
                'admin_test'
            )
            ->assertJsonPath(
                'usuario.rol_usuario',
                'ADMINISTRADOR'
            )
            ->assertJsonStructure([
                'mensaje',
                'usuario',
                'token',
            ]);

        $this->assertDatabaseCount(
            'personal_access_tokens',
            1
        );
    }

    public function test_login_con_password_incorrecto_es_rechazado(): void
    {
        $this->crearUsuario();

        $response = $this->postJson('/api/login', [
            'nombre_usuario' => 'admin_test',
            'password' => 'Incorrecta',
        ]);

        $response
            ->assertStatus(422)
            ->assertJsonValidationErrors([
                'credenciales',
            ]);

        $this->assertDatabaseCount(
            'personal_access_tokens',
            0
        );
    }

    public function test_usuario_inactivo_no_puede_iniciar_sesion(): void
    {
        $this->crearUsuario(
            activo: false
        );

        $response = $this->postJson('/api/login', [
            'nombre_usuario' => 'admin_test',
            'password' => 'Clave123!',
        ]);

        $response
            ->assertStatus(422)
            ->assertJsonValidationErrors([
                'credenciales',
            ]);

        $this->assertDatabaseCount(
            'personal_access_tokens',
            0
        );
    }

    public function test_ruta_protegida_sin_token_es_rechazada(): void
    {
        $this->getJson('/api/perfil')
            ->assertUnauthorized();
    }

    public function test_token_valido_permite_consultar_perfil(): void
    {
        $this->crearUsuario();

        $login = $this->postJson('/api/login', [
            'nombre_usuario' => 'admin_test',
            'password' => 'Clave123!',
        ]);

        $token = $login->json('token');

        $this
            ->withToken($token)
            ->getJson('/api/perfil')
            ->assertOk()
            ->assertJsonPath(
                'perfil.nombre_usuario',
                'admin_test'
            )
            ->assertJsonPath(
                'perfil.personal.dni_personal',
                '12345678'
            );
    }

    public function test_empleado_no_puede_acceder_a_ruta_de_administrador(): void
    {
        $this->crearUsuario(
            nombreUsuario: 'vendedor_test',
            rol: 'EMPLEADO'
        );

        $login = $this->postJson('/api/login', [
            'nombre_usuario' => 'vendedor_test',
            'password' => 'Clave123!',
        ]);

        $token = $login->json('token');

        $this
            ->withToken($token)
            ->getJson('/api/usuarios')
            ->assertForbidden()
            ->assertJsonPath(
                'mensaje',
                'No autorizado para realizar esta accion.'
            );
    }
}