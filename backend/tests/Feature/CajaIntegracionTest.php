<?php

namespace Tests\Feature;

use App\Models\Personal;
use App\Models\Usuario;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class CajaIntegracionTest extends TestCase
{
    use RefreshDatabase;

    private int $contador = 0;

    private function crearUsuario(
        string $rol = 'EMPLEADO'
    ): Usuario {
        $this->contador++;

        $numero = str_pad(
            (string) $this->contador,
            7,
            '0',
            STR_PAD_LEFT
        );

        $personal = Personal::create([
            'dni_personal' => '3' . $numero,
            'nombre_personal' => 'Usuario',
            'apellido_personal' => 'Caja ' . $this->contador,
            'tel_personal' => null,
        ]);

        return Usuario::create([
            'rol_usuario' => $rol,
            'nombre_usuario' =>
                'caja_usuario_' . $this->contador,
            'password' => 'Clave123!',
            'estado_usuario' => true,
            'id_personal' => $personal->id_personal,
        ]);
    }

    private function tokenDe(
        Usuario $usuario
    ): string {
        return $usuario
            ->createToken('test_caja')
            ->plainTextToken;
    }

    private function abrirCaja(
        Usuario $usuario,
        float $monto = 100
    ) {
        return $this
            ->withToken($this->tokenDe($usuario))
            ->postJson('/api/caja/abrir', [
                'monto_inicial' => $monto,
            ]);
    }

    public function test_empleado_puede_abrir_caja(): void
    {
        $usuario = $this->crearUsuario();

        $response = $this->abrirCaja(
            $usuario,
            100
        );

        $response
            ->assertCreated()
            ->assertJsonPath('ok', true)
            ->assertJsonPath(
                'caja.estado_caja',
                'ABIERTA'
            )
            ->assertJsonPath(
                'resumen.monto_inicial',
                100
            )
            ->assertJsonPath(
                'resumen.efectivo_esperado',
                100
            );

        $this->assertDatabaseHas('caja', [
            'estado_caja' => 'ABIERTA',
            'monto_inicial' => 100,
            'id_usuario_apertura' =>
                $usuario->id_usuario,
        ]);
    }

    public function test_no_permite_abrir_dos_cajas(): void
    {
        $usuario = $this->crearUsuario();

        $this
            ->abrirCaja($usuario)
            ->assertCreated();

        $response = $this->abrirCaja(
            $usuario,
            50
        );

        $response->assertStatus(422);

        $this->assertDatabaseCount(
            'caja',
            1
        );
    }

    public function test_registra_ingreso_manual_y_actualiza_resumen(): void
    {
        $usuario = $this->crearUsuario();

        $this
            ->abrirCaja($usuario, 100)
            ->assertCreated();

        $response = $this
            ->withToken($this->tokenDe($usuario))
            ->postJson('/api/caja/movimientos', [
                'tipo_movimiento' => 'INGRESO',
                'concepto_movimiento' =>
                    'Ingreso adicional',
                'observacion_movimiento' =>
                    'Prueba integracion',
                'monto_movimiento' => 25.50,
            ]);

        $response
            ->assertCreated()
            ->assertJsonPath(
                'resumen.otros_ingresos',
                25.5
            )
            ->assertJsonPath(
                'resumen.efectivo_esperado',
                125.5
            );

        $this->assertDatabaseHas(
            'movimiento_caja',
            [
                'tipo_movimiento' =>
                    'INGRESO',
                'origen_movimiento' =>
                    'MANUAL',
                'monto_movimiento' =>
                    25.50,
                'id_usuario' =>
                    $usuario->id_usuario,
            ]
        );
    }

    public function test_registra_egreso_manual_y_actualiza_resumen(): void
    {
        $usuario = $this->crearUsuario();

        $this
            ->abrirCaja($usuario, 100)
            ->assertCreated();

        $response = $this
            ->withToken($this->tokenDe($usuario))
            ->postJson('/api/caja/movimientos', [
                'tipo_movimiento' => 'EGRESO',
                'concepto_movimiento' =>
                    'Compra menor',
                'monto_movimiento' => 30,
            ]);

        $response
            ->assertCreated()
            ->assertJsonPath(
                'resumen.total_egresos',
                30
            )
            ->assertJsonPath(
                'resumen.efectivo_esperado',
                70
            );

        $this->assertDatabaseHas(
            'movimiento_caja',
            [
                'tipo_movimiento' =>
                    'EGRESO',
                'origen_movimiento' =>
                    'MANUAL',
                'monto_movimiento' => 30,
            ]
        );
    }

    public function test_rechaza_egreso_superior_al_efectivo_disponible(): void
    {
        $usuario = $this->crearUsuario();

        $this
            ->abrirCaja($usuario, 100)
            ->assertCreated();

        $response = $this
            ->withToken($this->tokenDe($usuario))
            ->postJson('/api/caja/movimientos', [
                'tipo_movimiento' => 'EGRESO',
                'concepto_movimiento' =>
                    'Egreso excesivo',
                'monto_movimiento' => 100.01,
            ]);

        $response->assertStatus(422);

        $this->assertDatabaseCount(
            'movimiento_caja',
            0
        );
    }

    public function test_empleado_no_puede_registrar_movimiento_en_caja_ajena(): void
    {
        $responsable = $this->crearUsuario();
        $otroUsuario = $this->crearUsuario();

        $this
            ->abrirCaja(
                $responsable,
                100
            )
            ->assertCreated();

        auth()->forgetGuards();

        $response = $this
            ->withToken(
                $this->tokenDe($otroUsuario)
            )
            ->postJson('/api/caja/movimientos', [
                'tipo_movimiento' => 'INGRESO',
                'concepto_movimiento' =>
                    'Movimiento ajeno',
                'monto_movimiento' => 10,
            ]);

        $response->assertStatus(422);

        $this->assertDatabaseCount(
            'movimiento_caja',
            0
        );
    }

    public function test_empleado_ve_turno_ajeno_como_ocupado_sin_datos_financieros(): void
    {
        $responsable = $this->crearUsuario();
        $otroUsuario = $this->crearUsuario();

        $this
            ->abrirCaja(
                $responsable,
                100
            )
            ->assertCreated();

        auth()->forgetGuards();

        $response = $this
            ->withToken(
                $this->tokenDe($otroUsuario)
            )
            ->getJson('/api/caja/actual');

        $response
            ->assertOk()
            ->assertJsonPath(
                'turno_ocupado',
                true
            )
            ->assertJsonPath(
                'caja',
                null
            )
            ->assertJsonPath(
                'resumen',
                null
            )
            ->assertJsonPath(
                'movimientos',
                []
            )
            ->assertJsonPath(
                'ventas',
                []
            );
    }

    public function test_responsable_puede_consultar_su_caja_actual(): void
    {
        $usuario = $this->crearUsuario();

        $this
            ->abrirCaja(
                $usuario,
                75
            )
            ->assertCreated();

        $response = $this
            ->withToken($this->tokenDe($usuario))
            ->getJson('/api/caja/actual');

        $response
            ->assertOk()
            ->assertJsonPath(
                'turno_ocupado',
                false
            )
            ->assertJsonPath(
                'caja.estado_caja',
                'ABIERTA'
            )
            ->assertJsonPath(
                'resumen.monto_inicial',
                75
            )
            ->assertJsonPath(
                'resumen.efectivo_esperado',
                75
            );
    }

    public function test_responsable_puede_cerrar_caja_cuadrada(): void
    {
        $usuario = $this->crearUsuario();

        $this
            ->abrirCaja($usuario, 100)
            ->assertCreated();

        auth()->forgetGuards();

        $response = $this
            ->withToken($this->tokenDe($usuario))
            ->postJson('/api/caja/cerrar', [
                'efectivo_contado' => 100,
            ]);

        $response
            ->assertOk()
            ->assertJsonPath('ok', true)
            ->assertJsonPath(
                'caja.estado_caja',
                'CERRADA'
            )
            ->assertJsonPath(
                'resumen.efectivo_esperado',
                100
            )
            ->assertJsonPath(
                'resumen.efectivo_contado',
                100
            )
            ->assertJsonPath(
                'resumen.diferencia',
                0
            )
            ->assertJsonPath(
                'resumen.resultado_cierre',
                'CUADRADA'
            );

        $this->assertDatabaseHas('caja', [
            'estado_caja' => 'CERRADA',
            'id_usuario_cierre' =>
                $usuario->id_usuario,
            'efectivo_esperado_cierre' => 100,
            'efectivo_contado_cierre' => 100,
            'diferencia_cierre' => 0,
        ]);
    }

    public function test_cierre_detecta_sobrante(): void
    {
        $usuario = $this->crearUsuario();

        $this
            ->abrirCaja($usuario, 100)
            ->assertCreated();

        auth()->forgetGuards();

        $response = $this
            ->withToken($this->tokenDe($usuario))
            ->postJson('/api/caja/cerrar', [
                'efectivo_contado' => 115.50,
            ]);

        $response
            ->assertOk()
            ->assertJsonPath(
                'resumen.efectivo_esperado',
                100
            )
            ->assertJsonPath(
                'resumen.efectivo_contado',
                115.5
            )
            ->assertJsonPath(
                'resumen.diferencia',
                15.5
            )
            ->assertJsonPath(
                'resumen.resultado_cierre',
                'SOBRANTE'
            );
    }

    public function test_cierre_detecta_faltante(): void
    {
        $usuario = $this->crearUsuario();

        $this
            ->abrirCaja($usuario, 100)
            ->assertCreated();

        auth()->forgetGuards();

        $response = $this
            ->withToken($this->tokenDe($usuario))
            ->postJson('/api/caja/cerrar', [
                'efectivo_contado' => 80,
            ]);

        $response
            ->assertOk()
            ->assertJsonPath(
                'resumen.efectivo_esperado',
                100
            )
            ->assertJsonPath(
                'resumen.efectivo_contado',
                80
            )
            ->assertJsonPath(
                'resumen.diferencia',
                -20
            )
            ->assertJsonPath(
                'resumen.resultado_cierre',
                'FALTANTE'
            );
    }

    public function test_otro_empleado_no_puede_cerrar_caja_ajena(): void
    {
        $responsable = $this->crearUsuario();
        $otroUsuario = $this->crearUsuario();

        $this
            ->abrirCaja($responsable, 100)
            ->assertCreated();

        auth()->forgetGuards();

        $response = $this
            ->withToken(
                $this->tokenDe($otroUsuario)
            )
            ->postJson('/api/caja/cerrar', [
                'efectivo_contado' => 100,
            ]);

        $response->assertStatus(422);

        $this->assertDatabaseHas('caja', [
            'estado_caja' => 'ABIERTA',
            'id_usuario_apertura' =>
                $responsable->id_usuario,
        ]);
    }

    public function test_administrador_puede_cerrar_caja_ajena_con_motivo(): void
    {
        $responsable = $this->crearUsuario();
        $administrador = $this->crearUsuario(
            'ADMINISTRADOR'
        );

        $this
            ->abrirCaja($responsable, 100)
            ->assertCreated();

        auth()->forgetGuards();

        $response = $this
            ->withToken(
                $this->tokenDe($administrador)
            )
            ->postJson('/api/caja/cerrar', [
                'efectivo_contado' => 100,
                'motivo_cierre' =>
                    'Cierre excepcional por administrador',
            ]);

        $response
            ->assertOk()
            ->assertJsonPath(
                'caja.estado_caja',
                'CERRADA'
            )
            ->assertJsonPath(
                'caja.id_usuario_cierre',
                $administrador->id_usuario
            )
            ->assertJsonPath(
                'caja.motivo_cierre',
                'Cierre excepcional por administrador'
            )
            ->assertJsonPath(
                'resumen.resultado_cierre',
                'CUADRADA'
            );

        $this->assertDatabaseHas('caja', [
            'estado_caja' => 'CERRADA',
            'id_usuario_cierre' =>
                $administrador->id_usuario,
            'motivo_cierre' =>
                'Cierre excepcional por administrador',
        ]);
    }

    public function test_administrador_no_puede_cerrar_caja_ajena_sin_motivo(): void
    {
        $responsable = $this->crearUsuario();
        $administrador = $this->crearUsuario(
            'ADMINISTRADOR'
        );

        $this
            ->abrirCaja($responsable, 100)
            ->assertCreated();

        auth()->forgetGuards();

        $response = $this
            ->withToken(
                $this->tokenDe($administrador)
            )
            ->postJson('/api/caja/cerrar', [
                'efectivo_contado' => 100,
            ]);

        $response->assertStatus(422);

        $this->assertDatabaseHas('caja', [
            'estado_caja' => 'ABIERTA',
            'id_usuario_apertura' =>
                $responsable->id_usuario,
        ]);
    }
}