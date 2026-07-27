<?php

declare(strict_types=1);

use App\Http\Controllers\Admin\SettingsController;
use App\Http\Controllers\Public\HomeController;
use App\Http\Controllers\Public\SearchController;
use App\Models\Language;
use App\Support\PublicLayoutProps;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;

uses(RefreshDatabase::class);

beforeEach(function (): void {
    $this->seed();
    Cache::flush();
    Language::flushCache();
});

it('memakai ulang bahasa aktif dalam request yang sama', function (): void {
    DB::enableQueryLog();

    Language::current();
    Language::current();
    Language::current();

    $languageQueries = collect(DB::getQueryLog())
        ->filter(fn (array $query): bool => str_contains($query['query'], 'from "languages"'));

    expect($languageQueries)->toHaveCount(1);
});

it('mengurangi query homepage setelah cache hangat', function (): void {
    app(HomeController::class)->index();
    DB::flushQueryLog();
    DB::enableQueryLog();

    app(HomeController::class)->index();

    expect(count(DB::getQueryLog()))->toBeLessThanOrEqual(16);
});

it('meng-cache hasil pencarian per bahasa dan query', function (): void {
    $request = Request::create('/pencarian', 'GET', ['q' => 'layanan']);

    app(SearchController::class)->index($request);
    DB::flushQueryLog();
    DB::enableQueryLog();
    app(SearchController::class)->index($request);

    expect(count(DB::getQueryLog()))->toBeLessThanOrEqual(14);
});

it('mengambil semua footer translation settings dalam satu query', function (): void {
    DB::enableQueryLog();

    app(SettingsController::class)->index();

    $footerQueries = collect(DB::getQueryLog())
        ->filter(fn (array $query): bool => str_contains($query['query'], 'from "setting_translations"'));

    expect($footerQueries)->toHaveCount(1);
});

it('mengganti versi cache region dan search saat cache publik di-flush', function (): void {
    Cache::forever('public_region.version', 4);
    Cache::forever('public_search.version', 7);

    PublicLayoutProps::flushCache();

    expect(Cache::get('public_region.version'))->toBe(5)
        ->and(Cache::get('public_search.version'))->toBe(8);
});
