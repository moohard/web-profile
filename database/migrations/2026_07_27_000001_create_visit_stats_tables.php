<?php

declare(strict_types=1);

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // Agregat harian: sumber laporan keterbukaan informasi.
        Schema::create('visit_daily_stats', function (Blueprint $table): void {
            $table->id();
            $table->date('date')->unique();
            $table->unsignedBigInteger('views')->default(0);
            $table->unsignedBigInteger('visitors')->default(0);
        });

        // Dedup pengunjung unik per hari (hash non-reversibel, dibersihkan tiap hari).
        Schema::create('visit_daily_visitors', function (Blueprint $table): void {
            $table->id();
            $table->date('date');
            $table->string('visitor_hash', 64);
            $table->unique(['date', 'visitor_hash']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('visit_daily_visitors');
        Schema::dropIfExists('visit_daily_stats');
    }
};
