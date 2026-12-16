<?php

use App\Http\Middleware\AdministradorMiddleware;
use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;
use Illuminate\Http\Request;

return Application::configure(
    basePath: dirname(__DIR__)
)
    ->withRouting(
        web: __DIR__.'/../routes/web.php',
        api: __DIR__.'/../routes/api.php',
        commands: __DIR__.'/../routes/console.php',
        health: '/up',
    )
    ->withMiddleware(
        function (Middleware $middleware): void {

            $middleware->alias([
                'administrador' => AdministradorMiddleware::class,
            ]);

        }
    )
    ->withExceptions(
        function (Exceptions $exceptions): void {

            $exceptions->shouldRenderJsonWhen(
                fn (Request $request): bool =>
                    $request->is('api/*'),
            );

            $exceptions->render(
                function (
                    \Illuminate\Validation\ValidationException $error,
                    Request $request
                ) {
                    if (
                        !$request->is('api/*')
                        || $error->response !== null
                    ) {
                        return null;
                    }

                    return response()->json([
                        'mensaje' => 'Revisa los datos indicados.',
                        'message' => 'Revisa los datos indicados.',
                        'errors' => $error->errors(),
                    ], $error->status);
                }
            );

            $exceptions->respond(
                function (
                    \Symfony\Component\HttpFoundation\Response $response,
                    \Throwable $error,
                    Request $request
                ) {
                    if (
                        !$request->is('api/*')
                        || $response->getStatusCode() !== 500
                    ) {
                        return $response;
                    }

                    $referencia = (string)
                        \Illuminate\Support\Str::uuid();

                    \Illuminate\Support\Facades\Log::error(
                        'Incidencia interna de Stock Pequelandia.',
                        [
                            'referencia' => $referencia,
                            'exception' => $error,
                        ]
                    );

                    return response()->json([
                        'mensaje' => 'El servidor no pudo completar la operación.',
                        'referencia' => $referencia,
                    ], 500);
                }
            );

        }
    )
    ->create();