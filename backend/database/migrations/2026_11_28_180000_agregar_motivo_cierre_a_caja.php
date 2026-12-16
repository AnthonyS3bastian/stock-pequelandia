<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('caja', function (Blueprint $table) {

            $table->string('motivo_cierre', 255)
                ->nullable()
                ->after('diferencia_cierre');
        });
    }

    public function down(): void
    {
        Schema::table('caja', function (Blueprint $table) {

            $table->dropColumn('motivo_cierre');
        });
    }
};