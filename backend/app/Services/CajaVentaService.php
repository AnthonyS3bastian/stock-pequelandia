<?php

namespace App\Services;

use App\Models\Caja;
use App\Models\MovimientoCaja;
use App\Models\Usuario;
use App\Models\Venta;
use Illuminate\Validation\ValidationException;

class CajaVentaService
{
    private const ZONA_HORARIA = 'America/Lima';

    public function __construct(
        private readonly CajaService $cajaService
    ) {
    }

    public function obtenerCajaParaVenta(
        int $idUsuario,
        bool $bloquear = false
    ): Caja {

        $caja = $this->obtenerCajaActiva($bloquear);

        if ((int) $caja->id_usuario_apertura !== $idUsuario) {

            $caja->loadMissing('usuarioApertura');

            $responsable =
                $caja->usuarioApertura?->nombre_usuario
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

    public function obtenerCajaParaAnulacion(
        Usuario $usuario,
        bool $bloquear = false
    ): Caja {

        $this->validarUsuario($usuario);

        $caja = $this->obtenerCajaActiva($bloquear);

        if (
            !$this->esAdministrador($usuario)
            && (int) $caja->id_usuario_apertura
                !== (int) $usuario->id_usuario
        ) {
            throw ValidationException::withMessages([
                'caja' => [
                    'Debe ser responsable de la caja actual para realizar una anulacion.',
                ],
            ]);
        }

        return $caja;
    }

    public function validarAnulacion(
        Venta $venta,
        Usuario $usuario,
        ?Caja $caja = null
    ): Caja {

        $this->validarUsuario($usuario);

        if (!$venta->estaRegistrada()) {
            throw ValidationException::withMessages([
                'venta' => [
                    'La venta ya fue anulada o no tiene un estado valido.',
                ],
            ]);
        }

        if (!$venta->id_caja) {
            throw ValidationException::withMessages([
                'venta' => [
                    'La venta antigua no tiene una caja de origen asociada.',
                ],
            ]);
        }

        $fechaVenta = substr(
            (string) $venta->getRawOriginal('fecha_venta'),
            0,
            10
        );

        if (
            $fechaVenta !== now(self::ZONA_HORARIA)->toDateString()
            && !$this->esAdministrador($usuario)
        ) {
            throw ValidationException::withMessages([
                'venta' => [
                    'Las ventas de dias anteriores requieren la intervencion del administrador.',
                ],
            ]);
        }

        $caja ??= $this->obtenerCajaParaAnulacion($usuario);

        $existeReembolso = MovimientoCaja::query()
            ->where('origen_movimiento', 'ANULACION')
            ->where('id_referencia', $venta->id_venta)
            ->exists();

        if ($existeReembolso) {
            throw ValidationException::withMessages([
                'venta' => [
                    'Esta venta ya tiene una devolucion registrada.',
                ],
            ]);
        }

        $resumen = $this->cajaService
            ->calcularResumenDinamico($caja);

        if (
            round((float) $resumen['efectivo_esperado'], 2)
            < round((float) $venta->total_venta, 2)
        ) {
            throw ValidationException::withMessages([
                'caja' => [
                    'El efectivo disponible en caja no es suficiente para devolver el importe de esta venta.',
                ],
            ]);
        }

        return $caja;
    }

    public function registrarReembolso(
        Venta $venta,
        Caja $caja,
        Usuario $usuario
    ): MovimientoCaja {

        return MovimientoCaja::create([
            'id_caja' => $caja->id_caja,

            'tipo_movimiento' => 'EGRESO',

            'origen_movimiento' => 'ANULACION',

            'id_referencia' => $venta->id_venta,

            'concepto_movimiento' =>
                'Anulacion - ' . $venta->numero_comprobante,

            'observacion_movimiento' =>
                'Devolucion total. Caja de origen #'
                . $venta->id_caja,

            'monto_movimiento' =>
                round((float) $venta->total_venta, 2),

            'fecha_movimiento' =>
                now(self::ZONA_HORARIA),

            'id_usuario' => $usuario->id_usuario,
        ]);
    }

    private function obtenerCajaActiva(
        bool $bloquear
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
                    'Debe existir una caja abierta para realizar esta operacion.',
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

        $fechaApertura = substr(
            (string) $caja->getRawOriginal('fecha_apertura'),
            0,
            10
        );

        if (
            $fechaApertura
            !== now(self::ZONA_HORARIA)->toDateString()
        ) {
            throw ValidationException::withMessages([
                'caja' => [
                    'Existe una caja de una jornada anterior. Debe cerrarla antes de continuar.',
                ],
            ]);
        }

        return $caja;
    }

    private function validarUsuario(
        Usuario $usuario
    ): void {

        if (
            !$usuario->estado_usuario
            || !in_array(
                strtoupper($usuario->rol_usuario),
                ['ADMINISTRADOR', 'EMPLEADO'],
                true
            )
        ) {
            throw ValidationException::withMessages([
                'usuario' => [
                    'No tiene permiso para realizar esta operacion.',
                ],
            ]);
        }
    }

    private function esAdministrador(
        Usuario $usuario
    ): bool {

        return strtoupper(
            $usuario->rol_usuario
        ) === 'ADMINISTRADOR';
    }
}