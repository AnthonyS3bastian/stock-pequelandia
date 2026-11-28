<?php

namespace App\Services;

use App\Models\Caja;
use Illuminate\Validation\ValidationException;

class CajaVentaService
{
    private const ZONA_HORARIA = 'America/Lima';

    public function obtenerCajaParaVenta(
        int $idUsuario,
        bool $bloquear = false
    ): Caja {

        $consulta = Caja::query()
            ->where('estado_caja', 'ABIERTA');

        if ($bloquear) {
            $consulta->lockForUpdate();
        }

        $cajas = $consulta->get();

        if ($cajas->isEmpty()) {

            throw ValidationException::withMessages([
                'caja' => [
                    'Debe abrir una caja antes de registrar ventas.',
                ],
            ]);
        }

        if ($cajas->count() > 1) {

            throw ValidationException::withMessages([
                'caja' => [
                    'Existe mas de una caja abierta. Comuniquese con el administrador.',
                ],
            ]);
        }

        $caja = $cajas->first();

        $fechaActual = now(
            self::ZONA_HORARIA
        )->toDateString();

        $fechaApertura = substr(
            (string) $caja->getRawOriginal(
                'fecha_apertura'
            ),
            0,
            10
        );

        /*
         * Una jornada anterior debe cerrarse
         * antes de continuar vendiendo.
         */

        if ($fechaApertura !== $fechaActual) {

            throw ValidationException::withMessages([
                'caja' => [
                    'Existe una caja de una jornada anterior. Debe cerrarla antes de continuar.',
                ],
            ]);
        }

        /*
         * Solo el responsable del turno
         * puede registrar ventas.
         */

        if (
            (int) $caja->id_usuario_apertura
            !== $idUsuario
        ) {

            $caja->loadMissing(
                'usuarioApertura'
            );

            $responsable =
                $caja->usuarioApertura
                    ?->nombre_usuario
                ?? 'otro usuario';

            throw ValidationException::withMessages([
                'caja' => [
                    "La caja actual pertenece a {$responsable}. "
                    . 'Debe finalizar ese turno antes de registrar ventas con su cuenta.',
                ],
            ]);
        }

        return $caja;
    }
}