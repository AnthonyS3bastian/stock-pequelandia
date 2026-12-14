<?php

namespace Tests\Feature;

use App\Models\Caja;
use App\Models\Cliente;
use App\Models\Categoria;
use App\Models\DetalleVenta;
use App\Models\LoteProducto;
use App\Models\Personal;
use App\Models\Producto;
use App\Models\SerieComprobante;
use App\Models\Usuario;
use App\Models\Venta;
use Carbon\CarbonImmutable;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class ReporteIntegracionTest extends TestCase
{
    use RefreshDatabase;

    private int $contador = 0;

    private function crearUsuario(
        string $rol = 'ADMINISTRADOR'
    ): Usuario {
        $this->contador++;

        $numero = str_pad(
            (string) $this->contador,
            7,
            '0',
            STR_PAD_LEFT
        );

        $personal = Personal::create([
            'dni_personal' => '7' . $numero,
            'nombre_personal' => 'Usuario',
            'apellido_personal' =>
                'Reporte ' . $this->contador,
            'tel_personal' => null,
        ]);

        return Usuario::create([
            'rol_usuario' => $rol,
            'nombre_usuario' =>
                'reporte_usuario_' . $this->contador,
            'password' => 'Clave123!',
            'estado_usuario' => true,
            'id_personal' => $personal->id_personal,
        ]);
    }

    private function tokenDe(
        Usuario $usuario
    ): string {
        return $usuario
            ->createToken('test_reporte')
            ->plainTextToken;
    }

    private function crearProducto(
        string $codigo,
        string $nombre,
        float $precio = 20,
        int $stock = 10,
        float $costo = 8
    ): Producto {
        $categoria = Categoria::create([
            'nombre_categoria' =>
                'Categoria ' . $codigo,
            'descripcion_categoria' => null,
            'estado' => true,
        ]);

        $producto = Producto::create([
            'codigo_producto' => $codigo,
            'nombre_producto' => $nombre,
            'descripcion_producto' => null,
            'id_categoria' =>
                $categoria->id_categoria,
            'precio_producto' => $precio,
            'costo_producto' => $costo,
            'fecha_caducidad' => null,
            'stock_producto' => $stock,
            'stock_minimo_producto' => 2,
            'estado' => true,
        ]);

        if ($stock > 0) {
            LoteProducto::create([
                'id_producto' =>
                    $producto->id_producto,
                'cantidad_inicial' => $stock,
                'cantidad_disponible' => $stock,
                'costo_unitario' => $costo,
                'fecha_ingreso' =>
                    CarbonImmutable::now(
                        'America/Lima'
                    ),
                'fecha_caducidad' => null,
                'estado' => true,
            ]);
        }

        return $producto;
    }

    private function asegurarCajaAbierta(
        Usuario $usuario
    ): Caja {
        $cajasAbiertas = Caja::query()
            ->where(
                'estado_caja',
                'ABIERTA'
            )
            ->orderBy('id_caja')
            ->get();

        $cajaDelUsuario =
            $cajasAbiertas->first(
                fn (Caja $caja): bool =>
                    (int) $caja->id_usuario_apertura
                    === (int) $usuario->id_usuario
            );

        /*
         * Si ya existe una caja abierta
         * del usuario actual, reutilizarla.
         *
         * Si por un fixture anterior quedara
         * alguna otra abierta, se cierra para
         * mantener la regla real de una sola
         * caja abierta.
         */
        if ($cajaDelUsuario) {
            Caja::query()
                ->where(
                    'estado_caja',
                    'ABIERTA'
                )
                ->where(
                    'id_caja',
                    '<>',
                    $cajaDelUsuario->id_caja
                )
                ->update([
                    'estado_caja' => 'CERRADA',
                    'fecha_cierre' =>
                        CarbonImmutable::now(
                            'America/Lima'
                        ),
                ]);

            return $cajaDelUsuario->fresh();
        }

        /*
         * Si la siguiente venta pertenece
         * a otro usuario, finalizar el turno
         * anterior del fixture antes de abrir
         * uno nuevo.
         */
        Caja::query()
            ->where(
                'estado_caja',
                'ABIERTA'
            )
            ->update([
                'estado_caja' => 'CERRADA',
                'fecha_cierre' =>
                    CarbonImmutable::now(
                        'America/Lima'
                    ),
            ]);

        return Caja::create([
            'fecha_apertura' =>
                CarbonImmutable::now(
                    'America/Lima'
                ),
            'monto_inicial' => 1000,
            'estado_caja' => 'ABIERTA',
            'id_usuario_apertura' =>
                $usuario->id_usuario,
        ]);
    }
    private function obtenerSerieComprobante(): SerieComprobante
    {
        return SerieComprobante::query()
            ->firstOrCreate(
                [
                    'serie_documento' => 'NV001',
                ],
                [
                    'tipo_documento_serie' => 'NOTA DE VENTA',
                    'numero_correlativo' => 1,
                ]
            );
    }

    private function crearVenta(
        Usuario $usuario,
        Producto $producto,
        string $fecha,
        int $cantidad,
        float $precio,
        float $costo,
        string $estado = 'REGISTRADA'
    ): Venta {
        $this->asegurarCajaAbierta(
            $usuario
        );

        $serie = $this->obtenerSerieComprobante();

        $cliente = Cliente::query()
            ->firstOrCreate(
                [
                    'codigo_cliente' => '00000000',
                ],
                [
                    'tipo_cliente' => 'Natural',
                    'nombres_cliente' => 'PUBLICO',
                    'apellidos_cliente' => 'GENERAL',
                    'razon_social_cliente' => null,
                    'telefono_cliente' => null,
                    'direccion_cliente' => null,
                    'correo_cliente' => null,
                    'estado' => true,
                ]
            );

        $total = round(
            $cantidad * $precio,
            2
        );

        $venta = Venta::create([
            'fecha_venta' => $fecha,
            'numero_comprobante' =>
                'TEST-' . uniqid(),
            'total_venta' => $total,
            'monto_recibido' => $total,
            'vuelto' => 0,
            'estado_venta' => $estado,
            'id_usuario' =>
                $usuario->id_usuario,
            'id_serie_comprobante' =>
                $serie->id_serie_comprobante,
            'id_cliente' =>
                $cliente->id_cliente,
        ]);

        DetalleVenta::create([
            'precio_publico_venta' => $precio,
            'costo_detalle_venta' => $costo,
            'cantidad_detalle_venta' => $cantidad,
            'id_producto' =>
                $producto->id_producto,
            'id_venta' => $venta->id_venta,
        ]);

        return $venta;
    }

    public function test_administrador_puede_consultar_reporte_diario(): void
    {
        $admin = $this->crearUsuario();
        $producto = $this->crearProducto(
            'REP001',
            'Producto reporte'
        );

        $this->crearVenta(
            $admin,
            $producto,
            '2026-12-10 10:00:00',
            3,
            20,
            8
        );

        $response = $this
            ->withToken($this->tokenDe($admin))
            ->getJson(
                '/api/reportes/diario?fecha=2026-12-10'
            );

        $response
            ->assertOk()
            ->assertJsonPath('ok', true)
            ->assertJsonPath(
                'reporte.fecha',
                '2026-12-10'
            )
            ->assertJsonPath(
                'reporte.total_vendido',
                60
            )
            ->assertJsonPath(
                'reporte.costo_estimado',
                24
            )
            ->assertJsonPath(
                'reporte.ganancia_estimada',
                36
            )
            ->assertJsonPath(
                'reporte.numero_ventas',
                1
            )
            ->assertJsonPath(
                'reporte.productos_vendidos',
                3
            )
            ->assertJsonPath(
                'reporte.ticket_promedio',
                60
            )
            ->assertJsonPath(
                'reporte.meta_diaria',
                100
            )
            ->assertJsonPath(
                'reporte.porcentaje_meta',
                60
            )
            ->assertJsonPath(
                'reporte.meta_cumplida',
                false
            )
            ->assertJsonPath(
                'reporte.producto_mas_vendido.nombre_producto',
                'Producto reporte'
            )
            ->assertJsonPath(
                'reporte.producto_mas_vendido.cantidad',
                3
            );
    }

    public function test_reporte_diario_solo_incluye_ventas_de_fecha_solicitada(): void
    {
        $admin = $this->crearUsuario();
        $producto = $this->crearProducto(
            'REP002',
            'Producto periodo'
        );

        $this->crearVenta(
            $admin,
            $producto,
            '2026-12-09 12:00:00',
            1,
            30,
            10
        );

        $this->crearVenta(
            $admin,
            $producto,
            '2026-12-10 12:00:00',
            2,
            30,
            10
        );

        $response = $this
            ->withToken($this->tokenDe($admin))
            ->getJson(
                '/api/reportes/diario?fecha=2026-12-10'
            );

        $response
            ->assertOk()
            ->assertJsonPath(
                'reporte.total_vendido',
                60
            )
            ->assertJsonPath(
                'reporte.numero_ventas',
                1
            )
            ->assertJsonPath(
                'reporte.productos_vendidos',
                2
            );
    }

    public function test_venta_anulada_no_se_incluye_en_indicadores_del_reporte(): void
    {
        $admin = $this->crearUsuario();
        $producto = $this->crearProducto(
            'REP003',
            'Producto anulacion'
        );

        $this->crearVenta(
            $admin,
            $producto,
            '2026-12-10 09:00:00',
            2,
            25,
            10
        );

        $this->crearVenta(
            $admin,
            $producto,
            '2026-12-10 11:00:00',
            4,
            25,
            10,
            'ANULADA'
        );

        $response = $this
            ->withToken($this->tokenDe($admin))
            ->getJson(
                '/api/reportes/diario?fecha=2026-12-10'
            );

        $response
            ->assertOk()
            ->assertJsonPath(
                'reporte.total_vendido',
                50
            )
            ->assertJsonPath(
                'reporte.costo_estimado',
                20
            )
            ->assertJsonPath(
                'reporte.numero_ventas',
                1
            )
            ->assertJsonPath(
                'reporte.productos_vendidos',
                2
            );

        /*
         * Las anuladas se conservan en ultimas_ventas
         * para mantener trazabilidad, pero no forman
         * parte de los indicadores.
         */
        $this->assertCount(
            2,
            $response->json(
                'reporte.ultimas_ventas'
            )
        );
    }

    public function test_reporte_semanal_respeta_rango_lunes_a_domingo(): void
    {
        $admin = $this->crearUsuario();
        $producto = $this->crearProducto(
            'REP004',
            'Producto semanal'
        );

        /*
         * Semana de referencia:
         * lunes 07/12/2026 a domingo 13/12/2026.
         */
        $this->crearVenta(
            $admin,
            $producto,
            '2026-12-07 10:00:00',
            1,
            40,
            15
        );

        $this->crearVenta(
            $admin,
            $producto,
            '2026-12-13 10:00:00',
            2,
            40,
            15
        );

        // Fuera de la semana.
        $this->crearVenta(
            $admin,
            $producto,
            '2026-12-06 10:00:00',
            5,
            40,
            15
        );

        $response = $this
            ->withToken($this->tokenDe($admin))
            ->getJson(
                '/api/reportes/semanal?fecha=2026-12-10'
            );

        $response
            ->assertOk()
            ->assertJsonPath(
                'reporte.inicio_semana',
                '2026-12-07'
            )
            ->assertJsonPath(
                'reporte.fin_semana',
                '2026-12-13'
            )
            ->assertJsonPath(
                'reporte.total_vendido',
                120
            )
            ->assertJsonPath(
                'reporte.numero_ventas',
                2
            )
            ->assertJsonPath(
                'reporte.productos_vendidos',
                3
            );

        $this->assertCount(
            7,
            $response->json(
                'reporte.ventas_por_dia'
            )
        );
    }

    public function test_reporte_mensual_solo_incluye_mes_solicitado(): void
    {
        $admin = $this->crearUsuario();
        $producto = $this->crearProducto(
            'REP005',
            'Producto mensual'
        );

        $this->crearVenta(
            $admin,
            $producto,
            '2026-12-01 10:00:00',
            2,
            50,
            20
        );

        $this->crearVenta(
            $admin,
            $producto,
            '2026-12-14 10:00:00',
            1,
            50,
            20
        );

        $this->crearVenta(
            $admin,
            $producto,
            '2026-11-30 10:00:00',
            10,
            50,
            20
        );

        $response = $this
            ->withToken($this->tokenDe($admin))
            ->getJson(
                '/api/reportes/mensual?fecha=2026-12-10'
            );

        $response
            ->assertOk()
            ->assertJsonPath(
                'reporte.total_vendido',
                150
            )
            ->assertJsonPath(
                'reporte.numero_ventas',
                2
            )
            ->assertJsonPath(
                'reporte.productos_vendidos',
                3
            );
    }

    public function test_reporte_rechaza_fecha_con_formato_invalido(): void
    {
        $admin = $this->crearUsuario();

        $response = $this
            ->withToken($this->tokenDe($admin))
            ->getJson(
                '/api/reportes/diario?fecha=10-12-2026'
            );

        $response
            ->assertStatus(422)
            ->assertJsonPath('ok', false)
            ->assertJsonStructure([
                'errores' => ['fecha'],
            ]);
    }

    public function test_reporte_rechaza_fecha_futura(): void
    {
        $admin = $this->crearUsuario();

        $response = $this
            ->withToken($this->tokenDe($admin))
            ->getJson(
                '/api/reportes/diario?fecha=2099-01-01'
            );

        $response
            ->assertStatus(422)
            ->assertJsonPath('ok', false)
            ->assertJsonStructure([
                'errores' => ['fecha'],
            ]);
    }

    public function test_empleado_no_puede_consultar_reportes_administrativos(): void
    {
        $empleado = $this->crearUsuario(
            'EMPLEADO'
        );

        $response = $this
            ->withToken(
                $this->tokenDe($empleado)
            )
            ->getJson(
                '/api/reportes/diario?fecha=2026-12-10'
            );

        $response->assertForbidden();
    }

    public function test_valorizacion_calcula_costo_venta_y_ganancia_potencial(): void
    {
        $admin = $this->crearUsuario();

        $producto = $this->crearProducto(
            'REP006',
            'Producto valorizado',
            20,
            10,
            8
        );

        $response = $this
            ->withToken($this->tokenDe($admin))
            ->getJson(
                '/api/inventario/valorizacion'
            );

        $response
            ->assertOk()
            ->assertJsonPath('ok', true)
            ->assertJsonPath(
                'reporte.valor_inventario_costo',
                80
            )
            ->assertJsonPath(
                'reporte.costo_vendible',
                80
            )
            ->assertJsonPath(
                'reporte.valor_potencial_venta',
                200
            )
            ->assertJsonPath(
                'reporte.ganancia_potencial_inventario',
                120
            )
            ->assertJsonPath(
                'reporte.total_unidades',
                10
            )
            ->assertJsonPath(
                'reporte.unidades_vendibles',
                10
            )
            ->assertJsonPath(
                'reporte.productos_con_inconsistencias',
                0
            )
            ->assertJsonPath(
                'reporte.ranking_productos.0.id_producto',
                $producto->id_producto
            );
    }

    public function test_valorizacion_detecta_inconsistencia_entre_stock_y_lotes(): void
    {
        $admin = $this->crearUsuario();

        $producto = $this->crearProducto(
            'REP007',
            'Producto inconsistente',
            20,
            10,
            8
        );

        /*
         * Provocamos deliberadamente una diferencia:
         * stock general = 12, suma de lotes = 10.
         */
        $producto->update([
            'stock_producto' => 12,
        ]);

        $response = $this
            ->withToken($this->tokenDe($admin))
            ->getJson(
                '/api/inventario/valorizacion'
            );

        $response
            ->assertOk()
            ->assertJsonPath(
                'reporte.productos_con_inconsistencias',
                1
            )
            ->assertJsonPath(
                'reporte.total_unidades',
                12
            )
            ->assertJsonPath(
                'reporte.total_unidades_lotes',
                10
            )
            ->assertJsonPath(
                'reporte.unidades_bloqueadas',
                10
            )
            ->assertJsonPath(
                'reporte.valor_potencial_venta',
                0
            )
            ->assertJsonPath(
                'reporte.ranking_productos.0.inconsistencia',
                true
            );
    }
}