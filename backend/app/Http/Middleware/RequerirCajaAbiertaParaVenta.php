<?php

namespace App\Http\Middleware;

use App\Models\Usuario;
use App\Services\CajaVentaService;
use Closure;
use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpFoundation\Response;

class RequerirCajaAbiertaParaVenta
{
    public function __construct(
        private readonly CajaVentaService $cajaVentaService
    ) {
    }

    public function handle(
        Request $request,
        Closure $next
    ): Response {

        /*
         * Solo interviene al registrar
         * nuevas ventas.
         */

        if (
            !$request->is('api/ventas')
            || !$request->isMethod('post')
        ) {
            return $next($request);
        }

        $usuario = $request->user('sanctum');

        /*
         * La autenticacion de la ruta
         * se encarga de usuarios sin sesion.
         */

        if (!$usuario instanceof Usuario) {
            return $next($request);
        }

        if (!$usuario->estado_usuario) {

            return response()->json([
                'ok' => false,
                'mensaje' =>
                    'La cuenta se encuentra inactiva.',
            ], 403);
        }

        try {

            $this->cajaVentaService
                ->obtenerCajaParaVenta(
                    (int) $usuario->id_usuario
                );

        } catch (ValidationException $error) {

            return response()->json([
                'ok' => false,

                'codigo' =>
                    'CAJA_NO_DISPONIBLE',

                'mensaje' =>
                    collect($error->errors())
                        ->flatten()
                        ->first(),

                'errores' =>
                    $error->errors(),

            ], 422);
        }

        return $next($request);
    }
}