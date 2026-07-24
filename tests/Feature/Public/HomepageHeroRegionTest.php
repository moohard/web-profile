<?php

declare(strict_types=1);

use App\Models\ContentType;
use App\Models\Language;
use App\Models\Page;
use App\Models\PageTranslation;
use App\Models\Post;
use App\Settings\SiteSettings;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;

uses(RefreshDatabase::class);

beforeEach(function () {
    $this->withoutVite();
    $this->seed();
    Language::flushCache();
});

it('beranda mengirim hero dari SiteSettings dan menonaktifkan sidebar', function () {
    $site = app(SiteSettings::class);
    $site->hero_enabled = true;
    $site->hero_media_type = 'video';
    $site->hero_media_path = '/storage/hero.mp4';
    $site->hero_heading = 'Layanan Pengadilan Agama Penajam';
    $site->hero_subheading = 'Melayani dengan integritas';
    $site->hero_cta_text = 'Lihat Layanan';
    $site->hero_cta_link = '/layanan';
    $site->save();

    $this->get('/')
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('public/home')
            ->where('region.hero.enabled', true)
            ->where('region.hero.mediaType', 'video')
            ->where('region.hero.image', '/storage/hero.mp4')
            ->where('region.hero.heading', 'Layanan Pengadilan Agama Penajam')
            ->where('region.hero.subheading', 'Melayani dengan integritas')
            ->where('region.hero.ctaText', 'Lihat Layanan')
            ->where('region.hero.ctaLink', '/layanan')
            ->where('region.sidebar.enabled', false)
        );
});

it('halaman memakai hero tingkat halaman alih-alih hero beranda', function () {
    $site = app(SiteSettings::class);
    $site->hero_heading = 'Hero Beranda';
    $site->save();

    $page = Page::create([
        'mode' => 'Template',
        'hero_enabled' => true,
        'sidebar_enabled' => true,
    ]);

    PageTranslation::create([
        'page_id' => $page->id,
        'language_id' => Language::idFor('id'),
        'slug' => 'profil-pengadilan',
        'title' => 'Profil Pengadilan',
        'hero_heading' => 'Hero Halaman Profil',
        'status' => 'Published',
    ]);

    $this->get('/profil-pengadilan')
        ->assertOk()
        ->assertInertia(fn (Assert $inertia) => $inertia
            ->component('public/page-show')
            ->where('region.hero.heading', 'Hero Halaman Profil')
            ->where('region.sidebar.enabled', true)
        );
});

it('arsip tidak menerima hero beranda', function () {
    $site = app(SiteSettings::class);
    $site->hero_heading = 'Hero Khusus Beranda';
    $site->save();

    $contentType = ContentType::query()->where('slug', 'pengumuman')->firstOrFail();
    Post::factory()
        ->withTranslation('id', Language::idFor('id'), ['title' => 'Pengumuman Pengadilan'])
        ->create(['type_id' => $contentType->id]);

    $this->get('/pengumuman')
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('public/post-archive')
            ->missing('region.hero')
        );
});
