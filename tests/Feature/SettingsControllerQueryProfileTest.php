<?php

declare(strict_types=1);

use App\Http\Controllers\Admin\SettingsController;
use App\Models\Language;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;

uses(RefreshDatabase::class);

beforeEach(function (): void {
    $this->seed();
    Cache::flush();
    Language::flushCache();
});

it('profiles settings controller warm query count at five or less', function (): void {
    app(SettingsController::class)->index();

    DB::flushQueryLog();
    DB::enableQueryLog();

    app(SettingsController::class)->index();

    expect(count(DB::getQueryLog()))->toBeLessThanOrEqual(5);
});
