<?php

declare(strict_types=1);

use App\Models\Gallery;
use App\Models\Language;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;

uses(RefreshDatabase::class);

beforeEach(function (): void {
    $this->seed();
    $this->withoutVite();
});

function makeGallery(string $slug = 'kegiatan', bool $active = true): Gallery
{
    $langId = Language::idFor('id');
    $gallery = Gallery::create(['slug' => $slug, 'is_active' => $active]);
    $gallery->translations()->create([
        'language_id' => $langId,
        'title' => 'Kegiatan Pelayanan',
        'description' => 'Dokumentasi kegiatan.',
    ]);
    $image = $gallery->images()->create(['path' => '/storage/foto-1.webp', 'sort_order' => 0]);
    $image->translations()->create(['language_id' => $langId, 'caption' => 'Upacara pagi']);

    return $gallery;
}

it('arsip galeri publik menampilkan galeri aktif', function (): void {
    makeGallery();

    $this->get('/galeri')
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('public/gallery-archive')
            ->has('galleries', 1)
            ->where('galleries.0.title', 'Kegiatan Pelayanan')
            ->where('galleries.0.url', '/galeri/kegiatan')
            ->where('galleries.0.imageCount', 1)
            ->where('seo.title', 'Galeri')
        );
});

it('detail galeri publik menampilkan foto dan caption', function (): void {
    makeGallery();

    $this->get('/galeri/kegiatan')
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('public/gallery-show')
            ->where('gallery.title', 'Kegiatan Pelayanan')
            ->has('gallery.images', 1)
            ->where('gallery.images.0.caption', 'Upacara pagi')
            ->where('jsonLd.@type', 'ImageGallery')
        );
});

it('galeri nonaktif menghasilkan 404', function (): void {
    makeGallery('arsip-lama', false);

    $this->get('/galeri/arsip-lama')->assertNotFound();
});

it('galeri masuk sitemap.xml', function (): void {
    makeGallery();

    $this->artisan('sitemap:generate')->assertSuccessful();

    $sitemap = file_get_contents(public_path('sitemap.xml'));

    expect($sitemap)->toContain('/galeri')
        ->and($sitemap)->toContain('/galeri/kegiatan')
        ->and($sitemap)->toContain('xhtml:link');
});
