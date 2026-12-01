<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class MovimientoCaja extends Model
{
    protected $table =
        'movimiento_caja';

    protected $primaryKey =
        'id_movimiento_caja';

    protected $fillable = [
        'id_caja',
        'tipo_movimiento',
        'origen_movimiento',
        'id_referencia',
        'concepto_movimiento',
        'observacion_movimiento',
        'monto_movimiento',
        'fecha_movimiento',
        'id_usuario',
    ];

    protected function casts(): array
    {
        return [
            'id_movimiento_caja' =>
                'integer',

            'id_caja' =>
                'integer',

            'id_referencia' =>
                'integer',

            'monto_movimiento' =>
                'decimal:2',

            'fecha_movimiento' =>
                'datetime',

            'id_usuario' =>
                'integer',
        ];
    }

    public function caja():
        BelongsTo
    {
        return $this->belongsTo(
            Caja::class,
            'id_caja',
            'id_caja'
        );
    }

    public function usuario():
        BelongsTo
    {
        return $this->belongsTo(
            Usuario::class,
            'id_usuario',
            'id_usuario'
        );
    }
}