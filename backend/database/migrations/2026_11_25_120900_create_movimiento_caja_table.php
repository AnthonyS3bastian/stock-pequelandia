<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create(
            'movimiento_caja',
            function (Blueprint $table): void {

                $table->id(
                    'id_movimiento_caja'
                );

                $table->foreignId(
                    'id_caja'
                )
                    ->constrained(
                        'caja',
                        'id_caja'
                    )
                    ->cascadeOnUpdate()
                    ->restrictOnDelete();

                $table->string(
                    'tipo_movimiento',
                    20
                );

                /*
                 * Por ahora:
                 * MANUAL
                 *
                 * Más adelante podremos usar:
                 * ABASTECIMIENTO
                 * ANULACION
                 */
                $table->string(
                    'origen_movimiento',
                    30
                )->default('MANUAL');

                /*
                 * Preparado para enlazar
                 * un abastecimiento u otra
                 * operación en el futuro.
                 */
                $table->unsignedBigInteger(
                    'id_referencia'
                )->nullable();

                $table->string(
                    'concepto_movimiento',
                    150
                );

                $table->string(
                    'observacion_movimiento',
                    255
                )->nullable();

                $table->decimal(
                    'monto_movimiento',
                    12,
                    2
                );

                $table->dateTime(
                    'fecha_movimiento'
                );

                $table->foreignId(
                    'id_usuario'
                )
                    ->constrained(
                        'usuario',
                        'id_usuario'
                    )
                    ->cascadeOnUpdate()
                    ->restrictOnDelete();

                $table->timestamps();

                $table->index([
                    'id_caja',
                    'tipo_movimiento',
                ]);

                $table->index(
                    'fecha_movimiento'
                );
            }
        );
    }

    public function down(): void
    {
        Schema::dropIfExists(
            'movimiento_caja'
        );
    }
};