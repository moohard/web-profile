<?php

use App\Models\User;
use Illuminate\Support\Facades\DB;

const VISIT_UA = ['HTTP_USER_AGENT' => 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/126.0 Safari/537.36'];

beforeEach(function () {
    $this->seed();
});

it('kunjungan tamu ke halaman publik tercatat (views + visitors)', function () {
    $this->get('/', VISIT_UA)->assertOk();

    $row = DB::table('visit_daily_stats')->where('date', now()->toDateString())->first();

    expect($row)->not->toBeNull()
        ->and((int) $row->views)->toBe(1)
        ->and((int) $row->visitors)->toBe(1);
});

it('pengunjung sama di hari sama hanya dihitung sekali sebagai visitor', function () {
    $this->get('/', VISIT_UA)->assertOk();
    $this->get('/berita', VISIT_UA)->assertOk();

    $row = DB::table('visit_daily_stats')->where('date', now()->toDateString())->first();

    expect((int) $row->views)->toBe(2)
        ->and((int) $row->visitors)->toBe(1);
});

it('halaman admin dan pengguna login tidak dihitung', function () {
    $admin = User::where('email', config('admin.email'))->firstOrFail();

    $this->actingAs($admin)->get('/admin', VISIT_UA)->assertOk();
    $this->actingAs($admin)->get('/', VISIT_UA)->assertOk();

    expect(DB::table('visit_daily_stats')->count())->toBe(0);
});

it('bot dan user-agent kosong tidak dihitung', function () {
    $this->get('/', ['HTTP_USER_AGENT' => 'Googlebot/2.1 (+http://www.google.com/bot.html)'])->assertOk();
    $this->get('/', ['HTTP_USER_AGENT' => ''])->assertOk();

    expect(DB::table('visit_daily_stats')->count())->toBe(0);
});

it('mengekspor statistik kunjungan bulanan sebagai CSV dengan baris total', function () {
    DB::table('visit_daily_stats')->insert([
        ['date' => '2026-06-15', 'views' => 100, 'visitors' => 40],
        ['date' => '2026-07-01', 'views' => 12, 'visitors' => 5],
        ['date' => '2026-07-02', 'views' => 8, 'visitors' => 3],
    ]);

    $admin = User::where('email', config('admin.email'))->firstOrFail();

    $response = $this->actingAs($admin)->get('/admin/visits/export');

    $response->assertOk();
    $content = $response->streamedContent();

    expect($content)->toStartWith("\xEF\xBB\xBF")
        ->and($content)->toContain('Bulan;"Nama bulan";Pengunjung;Tayangan')
        ->and($content)->toContain('2026-06;"Juni 2026";40;100')
        ->and($content)->toContain('2026-07;"Juli 2026";8;20')
        ->and($content)->toContain('TOTAL;"Sejak pencatatan";48;120');
});

it('dashboard admin memuat prop statistik kunjungan', function () {
    DB::table('visit_daily_stats')->insert([
        ['date' => now()->toDateString(), 'views' => 12, 'visitors' => 5],
        ['date' => now()->subMonth()->toDateString(), 'views' => 100, 'visitors' => 40],
    ]);

    $admin = User::where('email', config('admin.email'))->firstOrFail();

    $this->actingAs($admin)
        ->get('/admin')
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->component('admin/dashboard')
            ->where('visits.today.views', 12)
            ->where('visits.today.visitors', 5)
            ->where('visits.totalViews', 112)
            ->where('visits.totalVisitors', 45)
            ->has('visits.monthly', 2)
        );
});
