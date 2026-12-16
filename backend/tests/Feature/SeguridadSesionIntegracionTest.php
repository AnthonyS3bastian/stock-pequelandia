<?php

namespace Tests\Feature;

use App\Models\Personal;
use App\Models\Usuario;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class SeguridadSesionIntegracionTest extends TestCase
{
    use RefreshDatabase;

    private function crearUsuario(
        string $dni,
        string $nombreUsuario,
        string $rol = 'ADMINISTRADOR',
        bool $activo = true,
        string $password = 'Clave123!'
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
            'password' => $password,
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

    public function test_cambio_password_correcto_actualiza_la_clave(): void
    {
        $usuario = $this->crearUsuario(
            '11111111',
            'admin_test'
        );

        $token = $this->tokenDe($usuario);

        $response = $this
            ->withToken($token)
            ->putJson('/api/perfil/password', [
                'password_actual' => 'Clave123!',
                'password' => 'NuevaClave456!',
                'password_confirmation' => 'NuevaClave456!',
            ]);

        $response->assertOk();

        $usuario->refresh();

        $this->assertTrue(
            Hash::check(
                'NuevaClave456!',
                $usuario->password
            )
        );

        $this->assertFalse(
            Hash::check(
                'Clave123!',
                $usuario->password
            )
        );
    }

    public function test_cambio_password_rechaza_clave_actual_incorrecta(): void
    {
        $usuario = $this->crearUsuario(
            '11111111',
            'admin_test'
        );

        $response = $this
            ->withToken($this->tokenDe($usuario))
            ->putJson('/api/perfil/password', [
                'password_actual' => 'Incorrecta123!',
                'password' => 'NuevaClave456!',
                'password_confirmation' => 'NuevaClave456!',
            ]);

        $response
            ->assertStatus(422)
            ->assertJsonValidationErrors([
                'password_actual',
            ]);

        $usuario->refresh();

        $this->assertTrue(
            Hash::check(
                'Clave123!',
                $usuario->password
            )
        );
    }

    public function test_logout_revoca_token_actual(): void
    {
        $usuario = $this->crearUsuario(
            '11111111',
            'admin_test'
        );

        $token = $this->tokenDe($usuario);

        $this->assertDatabaseCount(
            'personal_access_tokens',
            1
        );

        $this
            ->withToken($token)
            ->postJson('/api/logout')
            ->assertOk()
            ->assertJsonPath(
                'mensaje',
                'Sesion cerrada correctamente.'
            );

        $this->assertDatabaseCount(
            'personal_access_tokens',
            0
        );
    }

    public function test_usuario_desactivado_con_token_existente_es_bloqueado(): void
    {
        $usuario = $this->crearUsuario(
            '11111111',
            'vendedor_test',
            'EMPLEADO'
        );

        $token = $this->tokenDe($usuario);

        $usuario->estado_usuario = false;
        $usuario->save();

        $response = $this
            ->withToken($token)
            ->getJson('/api/perfil');

        $response
            ->assertForbidden()
            ->assertJsonPath(
                'mensaje',
                'La cuenta se encuentra inactiva.'
            );

        $this->assertDatabaseCount(
            'personal_access_tokens',
            0
        );
    }

    public function test_usuario_con_rol_no_autorizado_es_bloqueado(): void
    {
        $usuario = $this->crearUsuario(
            '11111111',
            'rol_invalido',
            'SUPERVISOR'
        );

        $token = $this->tokenDe($usuario);

        $this
            ->withToken($token)
            ->getJson('/api/perfil')
            ->assertForbidden()
            ->assertJsonPath(
                'mensaje',
                'El usuario no tiene un rol autorizado.'
            );
    }

    public function test_administrador_no_puede_desactivar_su_propia_cuenta(): void
    {
        $admin = $this->crearUsuario(
            '11111111',
            'admin_test'
        );

        $response = $this
            ->withToken($this->tokenDe($admin))
            ->patchJson(
                "/api/usuarios/{$admin->id_usuario}/estado"
            );

        $response
            ->assertStatus(422)
            ->assertJsonValidationErrors([
                'usuario',
            ]);

        $admin->refresh();

        $this->assertTrue(
            $admin->estado_usuario
        );
    }

    public function test_no_se_puede_restablecer_password_de_administrador(): void
    {
        $admin = $this->crearUsuario(
            '11111111',
            'admin_test'
        );

        $response = $this
            ->withToken($this->tokenDe($admin))
            ->patchJson(
                "/api/usuarios/{$admin->id_usuario}/restablecer-password"
            );

        $response
            ->assertStatus(422)
            ->assertJsonValidationErrors([
                'usuario',
            ]);
    }
}