<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('venta', function (Blueprint $table) {

            $table->foreignId('id_caja')
                ->nullable()
                ->constrained('caja', 'id_caja')
                ->restrictOnDelete();
        });
    }

    public function down(): void
    {
        Schema::table('venta', function (Blueprint $table) {

            $table->dropConstrainedForeignId('id_caja');
        });
    }
};