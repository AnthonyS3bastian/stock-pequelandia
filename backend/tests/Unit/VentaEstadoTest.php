<?php

namespace Tests\Unit;

use App\Models\Venta;
use PHPUnit\Framework\TestCase;

class VentaEstadoTest extends TestCase
{
    public function test_reconoce_venta_registrada(): void
    {
        $venta = new Venta();

        $venta->estado_venta = 'REGISTRADA';

        $this->assertTrue(
            $venta->estaRegistrada()
        );

        $this->assertFalse(
            $venta->estaAnulada()
        );
    }

    public function test_reconoce_venta_anulada(): void
    {
        $venta = new Venta();

        $venta->estado_venta = 'ANULADA';

        $this->assertTrue(
            $venta->estaAnulada()
        );

        $this->assertFalse(
            $venta->estaRegistrada()
        );
    }

    public function test_estado_es_tolerante_a_mayusculas_y_espacios(): void
    {
        $venta = new Venta();

        $venta->estado_venta =
            '  registrada  ';

        $this->assertTrue(
            $venta->estaRegistrada()
        );
    }

    public function test_estado_desconocido_no_es_valido(): void
    {
        $venta = new Venta();

        $venta->estado_venta = 'OTRO';

        $this->assertFalse(
            $venta->estaRegistrada()
        );

        $this->assertFalse(
            $venta->estaAnulada()
        );
    }
}
