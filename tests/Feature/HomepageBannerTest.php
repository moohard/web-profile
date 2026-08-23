<?php

declare(strict_types=1);

use App\Models\Banner;
use App\Models\Language;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;

uses(RefreshDatabase::class);

beforeEach(function () {
    $this->withoutVite();
    $this->seed();
    Language::flushCache();
});

it('mengirim daftar banner aktif ke props beranda sesuai urutan dan bahasa aktif', function () {
    $this->get('/')
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('public/home')
            ->has('banners', 3)
            ->where('banners.0.title', 'Pelayanan Terpadu & Peradilan Elektronik Modern')
            ->where('banners.0.eyebrow', 'Layanan Prioritas')
            ->where('banners.0.cta_text', 'Ajukan Perkara via e-Court')
        );
});

it('tidak menampilkan banner non-aktif pada beranda', function () {
    Banner::query()->update(['is_active' => false]);

    Banner::create([
        'title' => 'Banner Tunggal Aktif',
        'subtitle' => 'Deskripsi banner aktif',
        'eyebrow' => 'Info',
        'is_active' => true,
        'sort_order' => 1,
    ]);

    $this->get('/')
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('public/home')
            ->has('banners', 1)
            ->where('banners.0.title', 'Banner Tunggal Aktif')
        );
});

it('mengirim terjemahan banner bahasa inggris pada rute en', function () {
    $this->get('/en')
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('public/home')
            ->has('banners', 3)
            ->where('banners.0.title', 'Integrated Services & Modern Electronic Judiciary')
            ->where('banners.0.eyebrow', 'Priority Service')
            ->where('banners.0.cta_text', 'File Case via e-Court')
        );
});
