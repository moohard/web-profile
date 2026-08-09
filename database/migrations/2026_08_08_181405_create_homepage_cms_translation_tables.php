<?php

declare(strict_types=1);

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('homepage_link_translations', function (Blueprint $table) {
            $table->id();
            $table->foreignId('homepage_link_id')->constrained()->cascadeOnDelete();
            $table->foreignId('language_id')->constrained()->cascadeOnDelete();
            $table->string('title');
            $table->text('description')->nullable();
            $table->string('cta_label')->nullable();
            $table->timestamps();

            $table->unique(['homepage_link_id', 'language_id']);
        });

        Schema::create('award_translations', function (Blueprint $table) {
            $table->id();
            $table->foreignId('award_id')->constrained()->cascadeOnDelete();
            $table->foreignId('language_id')->constrained()->cascadeOnDelete();
            $table->string('title');
            $table->text('description')->nullable();
            $table->timestamps();

            $table->unique(['award_id', 'language_id']);
        });

        Schema::create('innovation_translations', function (Blueprint $table) {
            $table->id();
            $table->foreignId('innovation_id')->constrained()->cascadeOnDelete();
            $table->foreignId('language_id')->constrained()->cascadeOnDelete();
            $table->string('title');
            $table->timestamps();

            $table->unique(['innovation_id', 'language_id']);
        });

        Schema::create('integrity_zone_translations', function (Blueprint $table) {
            $table->id();
            $table->foreignId('integrity_zone_id')->constrained()->cascadeOnDelete();
            $table->foreignId('language_id')->constrained()->cascadeOnDelete();
            $table->string('title');
            $table->timestamps();

            $table->unique(['integrity_zone_id', 'language_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('integrity_zone_translations');
        Schema::dropIfExists('innovation_translations');
        Schema::dropIfExists('award_translations');
        Schema::dropIfExists('homepage_link_translations');
    }
};
