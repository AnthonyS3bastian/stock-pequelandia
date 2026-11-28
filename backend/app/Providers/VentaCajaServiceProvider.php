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

    public function boot(Router $router): void
    {
        $router->pushMiddlewareToGroup(
            'api',
            RequerirCajaAbiertaParaVenta::class
        );

        Venta::creating(
            function (Venta $venta): void {

                $caja = app(CajaVentaService::class)
                    ->obtenerCajaParaVenta(
                        (int) $venta->id_usuario,
                        true
                    );

                $venta->id_caja = $caja->id_caja;
            }
        );
    }
}