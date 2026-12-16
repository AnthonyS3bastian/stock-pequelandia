<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create(
            'caja',
            function (Blueprint $table): void {

                $table->id('id_caja');

                $table->dateTime(
                    'fecha_apertura'
                );

                $table->dateTime(
                    'fecha_cierre'
                )->nullable();

                $table->decimal(
                    'monto_inicial',
                    12,
                    2
                );

                /*
                 * Estos valores se congelan
                 * al momento de cerrar la caja.
                 */
                $table->decimal(
                    'total_ventas_cierre',
                    12,
                    2
                )->nullable();

                $table->decimal(
                    'total_ingresos_cierre',
                    12,
                    2
                )->nullable();

                $table->decimal(
                    'total_egresos_cierre',
                    12,
                    2
                )->nullable();

                $table->decimal(
                    'efectivo_esperado_cierre',
                    12,
                    2
                )->nullable();

                $table->decimal(
                    'efectivo_contado_cierre',
                    12,
                    2
                )->nullable();

                $table->decimal(
                    'diferencia_cierre',
                    12,
                    2
                )->nullable();

                $table->string(
                    'estado_caja',
                    20
                )->default('ABIERTA');

                $table->foreignId(
                    'id_usuario_apertura'
                )
                    ->constrained(
                        'usuario',
                        'id_usuario'
                    )
                    ->cascadeOnUpdate()
                    ->restrictOnDelete();

                $table->foreignId(
                    'id_usuario_cierre'
                )
                    ->nullable()
                    ->constrained(
                        'usuario',
                        'id_usuario'
                    )
                    ->cascadeOnUpdate()
                    ->restrictOnDelete();

                $table->timestamps();

                $table->index(
                    'estado_caja'
                );

                $table->index(
                    'fecha_apertura'
                );
            }
        );
    }

    public function down(): void
    {
        Schema::dropIfExists(
            'caja'
        );
    }
};