<?php

declare(strict_types=1);

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    private const INDEX_NAME = 'media_library_items_temp_created_idx';

    public function up(): void
    {
        Schema::table('media_library_items', function (Blueprint $table): void {
            $table->index(['is_temporary', 'created_at'], self::INDEX_NAME);
        });
    }

    public function down(): void
    {
        Schema::table('media_library_items', function (Blueprint $table): void {
            $table->dropIndex(self::INDEX_NAME);
        });
    }
};
