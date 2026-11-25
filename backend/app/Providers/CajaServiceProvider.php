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
            'administrador',
        ])
            ->prefix('api/caja')
            ->group(
                function (): void {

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
                        '/movimientos',
                        [
                            CajaController::class,
                            'registrarMovimiento',
                        ]
                    );

                    Route::post(
                        '/cerrar',
                        [
                            CajaController::class,
                            'cerrar',
                        ]
                    );

                    Route::get(
                        '/historial',
                        [
                            CajaController::class,
                            'historial',
                        ]
                    );

                    Route::get(
                        '/{id}',
                        [
                            CajaController::class,
                            'show',
                        ]
                    )
                        ->whereNumber('id');
                }
            );
    }
}