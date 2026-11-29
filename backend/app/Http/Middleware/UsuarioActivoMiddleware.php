<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class UsuarioActivoMiddleware
{
    public function handle(
        Request $request,
        Closure $next
    ): Response {

        $usuario = $request->user();

        if (!$usuario) {

            return response()->json([
                'mensaje' => 'No autenticado.',
            ], 401);
        }

        if (!$usuario->estado_usuario) {

            $usuario->tokens()->delete();

            return response()->json([
                'mensaje' => 'La cuenta se encuentra inactiva.',
            ], 403);
        }

        if (!in_array(
            strtoupper((string) $usuario->rol_usuario),
            ['ADMINISTRADOR', 'EMPLEADO'],
            true
        )) {

            return response()->json([
                'mensaje' => 'El usuario no tiene un rol autorizado.',
            ], 403);
        }

        return $next($request);
    }
}