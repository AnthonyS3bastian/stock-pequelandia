<?php

namespace App\Http\Controllers;

use App\Http\Requests\StoreAbastecimientoRequest;
use App\Models\Usuario;
use App\Services\AbastecimientoService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;
use Throwable;

class AbastecimientoController
extends Controller
{
    public function __construct(
        private readonly AbastecimientoService
            $abastecimientoService
    ) {
    }

    public function index():
        JsonResponse
    {
        try {
            return response()->json([
                'mensaje' =>
                    'Abastecimientos obtenidos correctamente.',

                'data' =>
                    $this
                        ->abastecimientoService
                        ->listar(),
            ]);
        } catch (Throwable $error) {
            report($error);

            return response()->json([
                'mensaje' =>
                    'No se pudieron obtener los abastecimientos.',
            ], 500);
        }
    }

    public function store(
        StoreAbastecimientoRequest
            $request
    ): JsonResponse {
        try {
            $usuario =
                $request->user();

            if (
                !$usuario
                instanceof Usuario
            ) {
                return response()->json([
                    'mensaje' =>
                        'Usuario no autenticado.',
                ], 401);
            }

            $lote =
                $this
                    ->abastecimientoService
                    ->registrar(
                        $request->validated(),
                        $usuario
                    );

            return response()->json([
                'mensaje' =>
                    'Abastecimiento registrado correctamente.',

                'data' =>
                    $lote,
            ], 201);

        } catch (
            ValidationException $error
        ) {
            $errores =
                $error->errors();

            $primerError =
                collect(
                    $errores
                )
                    ->flatten()
                    ->first();

            return response()->json([
                'mensaje' =>
                    $primerError
                    ??
                    'No se pudo registrar el abastecimiento.',

                'errors' =>
                    $errores,
            ], 422);

        } catch (Throwable $error) {
            report($error);

            return response()->json([
                'mensaje' =>
                    'Ocurrio un error al registrar el abastecimiento.',
            ], 500);
        }
    }
}