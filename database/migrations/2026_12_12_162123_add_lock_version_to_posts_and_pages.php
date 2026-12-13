<?php

declare(strict_types=1);

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Token optimistic locking: naik tiap simpan sukses agar dua editor
     * tak saling menimpa tanpa sadar. Integer (bukan timestamp) agar tak
     * bergantung pada resolusi detik database.
     */
    public function up(): void
    {
        Schema::table('posts', function (Blueprint $table) {
            $table->unsignedInteger('lock_version')->default(0)->after('id');
        });

        Schema::table('pages', function (Blueprint $table) {
            $table->unsignedInteger('lock_version')->default(0)->after('id');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('pages', function (Blueprint $table) {
            $table->dropColumn('lock_version');
        });

        Schema::table('posts', function (Blueprint $table) {
            $table->dropColumn('lock_version');
        });
    }
};
