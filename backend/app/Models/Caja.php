<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Caja extends Model
{
    protected $table = 'caja';

    protected $primaryKey = 'id_caja';

    protected $fillable = [
        'fecha_apertura',
        'fecha_cierre',
        'monto_inicial',
        'total_ventas_cierre',
        'total_ingresos_cierre',
        'total_egresos_cierre',
        'efectivo_esperado_cierre',
        'efectivo_contado_cierre',
        'diferencia_cierre',
        'estado_caja',
        'id_usuario_apertura',
        'id_usuario_cierre',
    ];

    protected function casts(): array
    {
        return [
            'fecha_apertura' =>
                'datetime',

            'fecha_cierre' =>
                'datetime',

            'monto_inicial' =>
                'decimal:2',

            'total_ventas_cierre' =>
                'decimal:2',

            'total_ingresos_cierre' =>
                'decimal:2',

            'total_egresos_cierre' =>
                'decimal:2',

            'efectivo_esperado_cierre' =>
                'decimal:2',

            'efectivo_contado_cierre' =>
                'decimal:2',

            'diferencia_cierre' =>
                'decimal:2',

            'id_usuario_apertura' =>
                'integer',

            'id_usuario_cierre' =>
                'integer',
        ];
    }

    public function usuarioApertura():
        BelongsTo
    {
        return $this->belongsTo(
            Usuario::class,
            'id_usuario_apertura',
            'id_usuario'
        );
    }

    public function usuarioCierre():
        BelongsTo
    {
        return $this->belongsTo(
            Usuario::class,
            'id_usuario_cierre',
            'id_usuario'
        );
    }

    public function movimientos():
        HasMany
    {
        return $this->hasMany(
            MovimientoCaja::class,
            'id_caja',
            'id_caja'
        );
    }

    public function estaAbierta():
        bool
    {
        return strtoupper(
            trim(
                (string)
                $this->estado_caja
            )
        ) === 'ABIERTA';
    }

    public function estaCerrada():
        bool
    {
        return strtoupper(
            trim(
                (string)
                $this->estado_caja
            )
        ) === 'CERRADA';
    }
}