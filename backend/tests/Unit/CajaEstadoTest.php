<?php

namespace Tests\Unit;

use App\Models\Caja;
use PHPUnit\Framework\TestCase;

class CajaEstadoTest extends TestCase
{
    public function test_reconoce_caja_abierta(): void
    {
        $caja = new Caja();

        $caja->estado_caja = 'ABIERTA';

        $this->assertTrue(
            $caja->estaAbierta()
        );

        $this->assertFalse(
            $caja->estaCerrada()
        );
    }

    public function test_reconoce_caja_cerrada(): void
    {
        $caja = new Caja();

        $caja->estado_caja = 'CERRADA';

        $this->assertTrue(
            $caja->estaCerrada()
        );

        $this->assertFalse(
            $caja->estaAbierta()
        );
    }

    public function test_estado_acepta_minusculas_y_espacios(): void
    {
        $caja = new Caja();

        $caja->estado_caja =
            '  abierta  ';

        $this->assertTrue(
            $caja->estaAbierta()
        );
    }

    public function test_estado_desconocido_no_es_valido(): void
    {
        $caja = new Caja();

        $caja->estado_caja = 'OTRO';

        $this->assertFalse(
            $caja->estaAbierta()
        );

        $this->assertFalse(
            $caja->estaCerrada()
        );
    }
}
