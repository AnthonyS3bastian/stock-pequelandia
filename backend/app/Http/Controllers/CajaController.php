<?php

namespace App\Http\Controllers;

use App\Http\Requests\AbrirCajaRequest;
use App\Http\Requests\CerrarCajaRequest;
use App\Http\Requests\RegistrarMovimientoCajaRequest;
use App\Models\Usuario;
use App\Services\CajaService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class CajaController extends Controller
{
    public function __construct(
        private readonly CajaService
            $cajaService
    ) {
    }

    public function actual(
        Request $request
    ): JsonResponse {
        return response()->json([
            'ok' => true,
            'mensaje' =>
                'Estado de caja obtenido correctamente.',
            ...$this->cajaService
                ->obtenerEstadoActual(),
        ]);
    }

    public function abrir(
        AbrirCajaRequest $request
    ): JsonResponse {
        $usuario =
            $this->obtenerUsuario(
                $request
            );

        $resultado =
            $this->cajaService
                ->abrirCaja(
                    $usuario,
                    (float)
                    $request->validated()[
                        'monto_inicial'
                    ]
                );

        return response()->json([
            'ok' => true,
            'mensaje' =>
                'Caja abierta correctamente.',
            ...$resultado,
        ], 201);
    }

    public function registrarMovimiento(
        RegistrarMovimientoCajaRequest
            $request
    ): JsonResponse {
        $usuario =
            $this->obtenerUsuario(
                $request
            );

        $resultado =
            $this->cajaService
                ->registrarMovimiento(
                    $usuario,
                    $request->validated()
                );

        return response()->json([
            'ok' => true,
            'mensaje' =>
                'Movimiento registrado correctamente.',
            ...$resultado,
        ], 201);
    }

    public function cerrar(
        CerrarCajaRequest $request
    ): JsonResponse {
        $usuario =
            $this->obtenerUsuario(
                $request
            );

        $resultado =
            $this->cajaService
                ->cerrarCaja(
                    $usuario,
                    (float)
                    $request->validated()[
                        'efectivo_contado'
                    ]
                );

        return response()->json([
            'ok' => true,
            'mensaje' =>
                'Caja cerrada correctamente.',
            ...$resultado,
        ]);
    }

    public function historial(
        Request $request
    ): JsonResponse {
        $limite =
            (int)
            $request->query(
                'limite',
                30
            );

        return response()->json([
            'ok' => true,
            'mensaje' =>
                'Historial de caja obtenido correctamente.',

            'historial' =>
                $this->cajaService
                    ->obtenerHistorial(
                        $limite
                    ),
        ]);
    }

    public function show(
        int $id
    ): JsonResponse {
        return response()->json([
            'ok' => true,
            'mensaje' =>
                'Caja obtenida correctamente.',

            ...$this->cajaService
                ->obtenerDetalle(
                    $id
                ),
        ]);
    }

    private function obtenerUsuario(
        Request $request
    ): Usuario {
        $usuario =
            $request->user();

        abort_unless(
            $usuario
            instanceof Usuario,
            401,
            'Usuario no autenticado.'
        );

        return $usuario;
    }
}