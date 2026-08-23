<?php

declare(strict_types=1);

use App\Enums\PostStatus;
use App\Models\Award;
use App\Models\ContentType;
use App\Models\Innovation;
use App\Models\IntegrityZone;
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

it('beranda mengirim props section dengan data yang terurut', function () {
    $site = app(SiteSettings::class);
    $site->stats_perkara_masuk = 12;
    $site->stats_perkara_putus = 10;
    $site->stats_sidang_hari_ini = 3;
    $site->stats_kunjungan = 1250;
    $site->save();

    Award::query()->delete();
    Innovation::query()->delete();
    IntegrityZone::query()->delete();

    $secondAward = Award::factory()->create(['sort_order' => 2]);
    $firstAward = Award::factory()->create(['sort_order' => 1]);
    $secondInnovation = Innovation::factory()->create(['sort_order' => 2]);
    $firstInnovation = Innovation::factory()->create(['sort_order' => 1]);
    $secondIntegrityZone = IntegrityZone::factory()->create(['sort_order' => 2]);
    $firstIntegrityZone = IntegrityZone::factory()->create(['sort_order' => 1]);

    $languageId = Language::idFor('id');
    $announcementType = ContentType::query()->where('slug', 'pengumuman')->firstOrFail();
    $summonsType = ContentType::query()->where('slug', 'panggilan-sidang')->firstOrFail();

    $announcement = Post::factory()
        ->withTranslation('id', $languageId, [
            'slug' => 'pengumuman-pengadilan',
            'title' => 'Pengumuman Pengadilan',
            'status' => PostStatus::Published,
            'published_at' => now(),
        ])
        ->create(['type_id' => $announcementType->id]);
    $summons = Post::factory()
        ->withTranslation('id', $languageId, [
            'slug' => 'panggilan-sidang',
            'title' => 'Panggilan Sidang',
            'status' => PostStatus::Published,
            'published_at' => now(),
        ])
        ->create(['type_id' => $summonsType->id]);

    $this->get('/')
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('public/home')
            ->where('stats', [
                'perkaraMasuk' => 12,
                'perkaraPutus' => 10,
                'sidangHariIni' => 3,
                'kunjunganWebsite' => 1250,
            ])
            ->has('awards', 2)
            ->has('awards.0', fn (Assert $page) => $page
                ->hasAll(['id', 'title', 'description', 'image_path', 'year', 'link', 'sort_order'])
            )
            ->where('awards.0.id', $firstAward->id)
            ->where('awards.0.title', $firstAward->title)
            ->where('awards.0.sort_order', 1)
            ->where('awards.1.id', $secondAward->id)
            ->where('awards.1.sort_order', 2)
            ->has('innovations', 2)
            ->has('innovations.0', fn (Assert $page) => $page
                ->hasAll(['id', 'title', 'icon', 'link', 'sort_order'])
            )
            ->where('innovations.0.id', $firstInnovation->id)
            ->where('innovations.0.title', $firstInnovation->title)
            ->where('innovations.0.icon', $firstInnovation->icon)
            ->where('innovations.0.sort_order', 1)
            ->where('innovations.1.id', $secondInnovation->id)
            ->where('innovations.1.sort_order', 2)
            ->has('integrityZones', 2)
            ->has('integrityZones.0', fn (Assert $page) => $page
                ->hasAll(['id', 'title', 'image_path', 'link', 'sort_order'])
            )
            ->where('integrityZones.0.id', $firstIntegrityZone->id)
            ->where('integrityZones.0.title', $firstIntegrityZone->title)
            ->where('integrityZones.0.sort_order', 1)
            ->where('integrityZones.1.id', $secondIntegrityZone->id)
            ->where('integrityZones.1.sort_order', 2)
            ->has('latestPosts')
            ->has('announcements', 1)
            ->has('announcements.0', fn (Assert $page) => $page
                ->hasAll(['id', 'title', 'url', 'published_at', 'excerpt', 'featured'])
            )
            ->where('announcements.0.id', $announcement->translations->first()->id)
            ->where('announcements.0.title', 'Pengumuman Pengadilan')
            ->where('announcements.0.url', '/pengumuman/pengumuman-pengadilan')
            ->has('panggilanSidang', 1)
            ->has('panggilanSidang.0', fn (Assert $page) => $page
                ->hasAll(['id', 'title', 'url', 'published_at', 'excerpt', 'featured'])
            )
            ->where('panggilanSidang.0.id', $summons->translations->first()->id)
            ->where('panggilanSidang.0.title', 'Panggilan Sidang')
            ->where('panggilanSidang.0.url', '/panggilan-sidang/panggilan-sidang')
        );
});

it('beranda mengirim array kosong saat ContentType section tidak ada', function () {
    ContentType::query()
        ->whereIn('slug', ['pengumuman', 'panggilan-sidang'])
        ->delete();

    $this->get('/')
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('public/home')
            ->where('announcements', [])
            ->where('panggilanSidang', [])
        );
});
