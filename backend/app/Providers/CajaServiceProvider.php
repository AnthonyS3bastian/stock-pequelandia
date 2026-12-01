<?php

namespace App\Providers;

use App\Http\Controllers\CajaController;
use Illuminate\Support\Facades\Route;
use Illuminate\Support\ServiceProvider;

class CajaServiceProvider
extends ServiceProvider
{
    public function register(): void
    {
        //
    }

    public function boot(): void
    {
        Route::middleware([
            'api',
            'auth:sanctum',
        ])
            ->prefix('api/caja')
            ->group(
                function (): void {

                    /*
                     * ADMINISTRADOR y EMPLEADO
                     *
                     * Ambos necesitan conocer,
                     * abrir y cerrar la Caja.
                     */

                    Route::get(
                        '/actual',
                        [
                            CajaController::class,
                            'actual',
                        ]
                    );

                    Route::post(
                        '/abrir',
                        [
                            CajaController::class,
                            'abrir',
                        ]
                    );

                    Route::post(
                        '/cerrar',
                        [
                            CajaController::class,
                            'cerrar',
                        ]
                    );

                    /*
                     * Solamente ADMINISTRADOR.
                     *
                     * Los movimientos manuales
                     * pueden alterar la cuadratura
                     * de Caja.
                     */

                    Route::post(
                        '/movimientos',
                        [
                            CajaController::class,
                            'registrarMovimiento',
                        ]
                    )
                        ->middleware(
                            'administrador'
                        );

                    /*
                     * El historial financiero
                     * completo queda reservado
                     * al administrador.
                     */

                    Route::get(
                        '/historial',
                        [
                            CajaController::class,
                            'historial',
                        ]
                    )
                        ->middleware(
                            'administrador'
                        );

                    Route::get(
                        '/{id}',
                        [
                            CajaController::class,
                            'show',
                        ]
                    )
                        ->whereNumber('id')
                        ->middleware(
                            'administrador'
                        );
                }
            );
    }
}