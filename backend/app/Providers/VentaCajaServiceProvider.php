<?php

namespace App\Providers;

use App\Http\Middleware\RequerirCajaAbiertaParaVenta;
use App\Models\Venta;
use App\Services\CajaVentaService;
use Illuminate\Routing\Router;
use Illuminate\Support\ServiceProvider;

class VentaCajaServiceProvider extends ServiceProvider
{
    public function register(): void
    {
        //
    }

    public function boot(
        Router $router
    ): void {

        /*
         * Validacion inicial de la peticion.
         */

        $router->pushMiddlewareToGroup(
            'api',
            RequerirCajaAbiertaParaVenta::class
        );

        /*
         * Validacion definitiva al crear
         * una venta.
         *
         * VentaService ya trabaja dentro
         * de una transaccion.
         */

        Venta::creating(
            function (Venta $venta): void {

                $servicio = app(
                    CajaVentaService::class
                );

                $caja = $servicio
                    ->obtenerCajaParaVenta(
                        (int) $venta->id_usuario,
                        true
                    );

                /*
                 * La caja se determina desde
                 * el backend.
                 *
                 * No se acepta una caja elegida
                 * arbitrariamente desde Angular.
                 */

                $venta->id_caja =
                    $caja->id_caja;
            }
        );
    }
}