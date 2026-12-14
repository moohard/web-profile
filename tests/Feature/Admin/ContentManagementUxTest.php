<?php

declare(strict_types=1);

use App\Enums\PageMode;
use App\Enums\PostStatus;
use App\Enums\UserRole;
use App\Models\Category;
use App\Models\ContentType;
use App\Models\Language;
use App\Models\Page;
use App\Models\PageTranslation;
use App\Models\Post;
use App\Models\PostTranslation;
use App\Models\User;
use Inertia\Testing\AssertableInertia as Assert;

beforeEach(function () {
    $this->withoutVite();
    $this->seed();
    $this->idLang = Language::idFor('id');
    $this->enLang = Language::idFor('en');
});

it('menyaring daftar konten berdasarkan kata kunci pencarian, kategori, kelengkapan terjemahan, serta menandai URL publik dan jadwal', function () {
    $editor = User::factory()->create()->assignRole(UserRole::Editor->value);
    $newsType = ContentType::query()->where('slug', 'berita')->firstOrFail();
    $category = Category::factory()->create();

    Post::withTrashed()->forceDelete();

    $publishedComplete = Post::factory()->create([
        'type_id' => $newsType->id,
        'category_id' => $category->id,
        'author_id' => $editor->id,
    ]);
    PostTranslation::query()->create([
        'post_id' => $publishedComplete->id,
        'language_id' => $this->idLang,
        'title' => 'Sidang Keliling Kecamatan Babulu',
        'slug' => 'sidang-keliling-kecamatan-babulu',
        'body' => '<p>Isi berita</p>',
        'status' => PostStatus::Published,
        'published_at' => now()->subHour(),
    ]);
    PostTranslation::query()->create([
        'post_id' => $publishedComplete->id,
        'language_id' => $this->enLang,
        'title' => 'Mobile Court in Babulu',
        'slug' => 'mobile-court-in-babulu',
        'body' => '<p>News body</p>',
        'status' => PostStatus::Published,
        'published_at' => now()->subHour(),
    ]);

    $scheduledIncomplete = Post::factory()->create([
        'type_id' => $newsType->id,
        'author_id' => $editor->id,
    ]);
    PostTranslation::query()->create([
        'post_id' => $scheduledIncomplete->id,
        'language_id' => $this->idLang,
        'title' => 'Pengumuman Libur Lebaran',
        'slug' => 'pengumuman-libur-lebaran',
        'body' => '<p>Jadwal</p>',
        'status' => PostStatus::Published,
        'published_at' => now()->addDays(3),
    ]);

    // Filter pencarian + kategori + publicUrl aktif
    $this->actingAs($editor)
        ->get("/admin/posts?search=Babulu&category_id={$category->id}")
        ->assertSuccessful()
        ->assertInertia(fn (Assert $page) => $page
            ->has('posts.data', 1)
            ->where('posts.data.0.id', $publishedComplete->id)
            ->where('posts.data.0.publicUrl', fn ($url): bool => is_string($url) && str_contains($url, '/berita/sidang-keliling-kecamatan-babulu'))
            ->where('filters.search', 'Babulu')
            ->where('filters.category_id', $category->id)
        );

    // Filter terjemahan belum lengkap + deteksi status terjadwal
    $this->actingAs($editor)
        ->get('/admin/posts?translation=incomplete')
        ->assertSuccessful()
        ->assertInertia(fn (Assert $page) => $page
            ->has('posts.data', 1)
            ->where('posts.data.0.id', $scheduledIncomplete->id)
            ->where('posts.data.0.publicUrl', null)
            ->where('posts.data.0.statuses.0.isScheduled', true)
        );
});

it('meneruskan konteks jenis konten aktif pada form pembuatan konten baru', function () {
    $editor = User::factory()->create()->assignRole(UserRole::Editor->value);

    $this->actingAs($editor)
        ->get('/admin/posts/create?type=pengumuman')
        ->assertSuccessful()
        ->assertInertia(fn (Assert $page) => $page
            ->component('admin/posts/form')
            ->where('initialTypeSlug', 'pengumuman')
        );
});

it('menduplikat konten dan halaman sebagai draf baru dengan otorisasi ketat', function () {
    $authorA = User::factory()->create()->assignRole(UserRole::Author->value);
    $authorB = User::factory()->create()->assignRole(UserRole::Author->value);
    $editor = User::factory()->create()->assignRole(UserRole::Editor->value);
    $newsType = ContentType::query()->where('slug', 'berita')->firstOrFail();

    $postA = Post::factory()->create([
        'type_id' => $newsType->id,
        'author_id' => $authorA->id,
    ]);
    PostTranslation::query()->create([
        'post_id' => $postA->id,
        'language_id' => $this->idLang,
        'title' => 'Berita Asli',
        'slug' => 'berita-asli',
        'body' => '<p>Konten asli</p>',
        'status' => PostStatus::Published,
        'published_at' => now(),
    ]);

    // Author B ditolak menduplikat post milik Author A
    $this->actingAs($authorB)
        ->post("/admin/posts/{$postA->id}/duplicate")
        ->assertForbidden();

    // Author A berhasil menduplikat miliknya sendiri sebagai Draft
    $resp = $this->actingAs($authorA)
        ->post("/admin/posts/{$postA->id}/duplicate");

    $copyPost = Post::query()->latest('id')->firstOrFail();
    $resp->assertRedirect(route('admin.posts.edit', $copyPost->id));

    $copyTr = $copyPost->translations()->where('language_id', $this->idLang)->firstOrFail();
    expect($copyPost->id)->not->toBe($postA->id)
        ->and($copyPost->author_id)->toBe($authorA->id)
        ->and($copyTr->status)->toBe(PostStatus::Draft)
        ->and($copyTr->published_at)->toBeNull()
        ->and($copyTr->title)->toContain('(Salinan)');

    // Duplikat halaman oleh Editor
    $pageModel = Page::factory()->create();
    PageTranslation::factory()->for($pageModel)->create([
        'language_id' => $this->idLang,
        'title' => 'Profil Instansi',
        'slug' => 'profil-instansi',
        'status' => 'Published',
    ]);

    $pageResp = $this->actingAs($editor)
        ->post("/admin/pages/{$pageModel->id}/duplicate");

    $copyPage = Page::query()->latest('id')->firstOrFail();
    $pageResp->assertRedirect(route('admin.pages.edit', $copyPage->id));

    $copyPageTr = $copyPage->translations()->where('language_id', $this->idLang)->firstOrFail();
    expect($copyPageTr->status)->toBe('Draft')
        ->and($copyPageTr->title)->toContain('(Salinan)');
});

it('menjalankan aksi massal pindahkan ke sampah secara atomik dan menolak bila ada item tanpa izin', function () {
    $authorA = User::factory()->create()->assignRole(UserRole::Author->value);
    $authorB = User::factory()->create()->assignRole(UserRole::Author->value);
    $editor = User::factory()->create()->assignRole(UserRole::Editor->value);
    $newsType = ContentType::query()->where('slug', 'berita')->firstOrFail();

    $own1 = Post::factory()->create(['type_id' => $newsType->id, 'author_id' => $authorA->id]);
    $own2 = Post::factory()->create(['type_id' => $newsType->id, 'author_id' => $authorA->id]);
    $foreign = Post::factory()->create(['type_id' => $newsType->id, 'author_id' => $authorB->id]);

    // Bila Author A menyisipkan ID post milik Author B, seluruh transaksi ditolak (own1 tidak ikut terhapus)
    $this->actingAs($authorA)
        ->post('/admin/posts/bulk', [
            'action' => 'trash',
            'ids' => [$own1->id, $foreign->id],
        ])
        ->assertForbidden();

    expect($own1->fresh()?->trashed())->toBeFalse()
        ->and($foreign->fresh()?->trashed())->toBeFalse();

    // Bila semua milik Author A sendiri, berhasil dipindahkan ke sampah
    $this->actingAs($authorA)
        ->post('/admin/posts/bulk', [
            'action' => 'trash',
            'ids' => [$own1->id, $own2->id],
        ])
        ->assertRedirect();

    expect($own1->fresh()?->trashed())->toBeTrue()
        ->and($own2->fresh()?->trashed())->toBeTrue();

    // Aksi massal pada Halaman oleh Editor + pencarian judul halaman
    $page1 = Page::factory()->create();
    PageTranslation::factory()->for($page1)->create([
        'language_id' => $this->idLang,
        'title' => 'Piagam Layanan Eksklusif Babulu',
        'slug' => 'piagam-layanan-eksklusif-babulu',
        'status' => 'Published',
    ]);

    $this->actingAs($editor)
        ->get('/admin/pages?search=Eksklusif')
        ->assertSuccessful()
        ->assertInertia(fn (Assert $page) => $page
            ->has('pages.data', 1)
            ->where('pages.data.0.id', $page1->id)
            ->where('pages.data.0.publicUrl', fn ($url): bool => is_string($url) && str_contains($url, '/piagam-layanan-eksklusif-babulu'))
        );

    $this->actingAs($editor)
        ->post('/admin/pages/bulk', [
            'action' => 'trash',
            'ids' => [$page1->id],
        ])
        ->assertRedirect();

    expect($page1->fresh()?->trashed())->toBeTrue();
});

it('mengabaikan filter tanggal tidak valid tanpa error SQL dan menolak duplikasi halaman Code oleh non-Admin', function () {
    $manager = User::factory()->create()->assignRole(UserRole::WebsiteManager->value);
    $editor = User::factory()->create()->assignRole(UserRole::Editor->value);

    // Filter tanggal tidak valid tidak boleh melempar SQL exception (baik SQLite maupun PostgreSQL)
    $this->actingAs($editor)
        ->get('/admin/posts?date_from=bukan-tanggal&date_to=2026-02-31')
        ->assertSuccessful()
        ->assertInertia(fn (Assert $page) => $page
            ->where('filters.date_from', null)
            ->where('filters.date_to', null)
        );

    // Halaman bermode Code tidak boleh diduplikat oleh WebsiteManager maupun Editor
    $codePage = Page::factory()->create(['mode' => PageMode::Code]);
    PageTranslation::factory()->for($codePage)->create([
        'language_id' => $this->idLang,
        'title' => 'Halaman Kode Kustom',
        'slug' => 'halaman-kode-kustom',
        'status' => 'Published',
    ]);

    $this->actingAs($manager)
        ->post("/admin/pages/{$codePage->id}/duplicate")
        ->assertForbidden();

    $this->actingAs($editor)
        ->post("/admin/pages/{$codePage->id}/duplicate")
        ->assertForbidden();
});
