<?php

declare(strict_types=1);

use App\Enums\PostStatus;
use App\Enums\UserRole;
use App\Models\Banner;
use App\Models\ContentRevision;
use App\Models\ContentType;
use App\Models\Gallery;
use App\Models\GalleryImage;
use App\Models\Language;
use App\Models\MediaLibraryItem;
use App\Models\Page;
use App\Models\PageTranslation;
use App\Models\Post;
use App\Models\PostTranslation;
use App\Models\Testimonial;
use App\Models\User;
use App\Models\Widget;
use App\Services\Media\MediaUsageFinder;
use App\Settings\SiteSettings;
use Illuminate\Http\UploadedFile;
use Inertia\Testing\AssertableInertia as Assert;
use Spatie\MediaLibrary\MediaCollections\Models\Media;

beforeEach(function () {
    $this->withoutVite();
    $this->seed();
});

it('mengunggah gambar langsung ke Pustaka Media bersama tanpa model_type, model_id, atau collection', function () {
    $editor = User::factory()->create()->assignRole(UserRole::Editor->value);

    $response = $this->actingAs($editor)->post('/admin/media', [
        'file' => UploadedFile::fake()->image('kegiatan-sidang.jpg', 800, 600),
        'alt' => 'Suasana sidang keliling',
    ]);

    $response->assertRedirect();

    $media = Media::query()->latest('id')->first();
    expect($media)->not->toBeNull()
        ->and($media?->file_name)->toBe('kegiatan-sidang.jpg')
        ->and($media?->collection_name)->toBe('library')
        ->and($media?->getCustomProperty('alt'))->toBe('Suasana sidang keliling')
        ->and(class_basename((string) $media?->model_type))->toBe('MediaLibraryItem');
});

it('mendukung unggah dokumen PDF untuk publikasi profil instansi tanpa konversi gambar', function () {
    $manager = User::factory()->create()->assignRole(UserRole::WebsiteManager->value);
    $pdfContent = "%PDF-1.4\n1 0 obj << /Type /Catalog >> endobj\ntrailer << /Root 1 0 R >>\n%%EOF";

    $response = $this->actingAs($manager)->post('/admin/media', [
        'file' => UploadedFile::fake()->createWithContent('laporan-tahunan.pdf', $pdfContent),
        'alt' => 'Laporan Tahunan 2026',
    ]);

    $response->assertRedirect();

    $media = Media::query()->where('file_name', 'laporan-tahunan.pdf')->first();
    expect($media)->not->toBeNull()
        ->and($media?->mime_type)->toBe('application/pdf')
        ->and($media?->collection_name)->toBe('documents')
        ->and($media?->hasGeneratedConversion('thumb'))->toBeFalse();
});

it('Author hanya boleh mengubah atau menghapus media pustaka bersama yang diunggahnya sendiri', function () {
    $authorA = User::factory()->create()->assignRole(UserRole::Author->value);
    $authorB = User::factory()->create()->assignRole(UserRole::Author->value);

    $this->actingAs($authorA)->post('/admin/media', [
        'file' => UploadedFile::fake()->image('foto-author-a.jpg', 400, 300),
        'alt' => 'Milik A',
    ])->assertRedirect();

    $mediaA = Media::query()->where('file_name', 'foto-author-a.jpg')->firstOrFail();

    // Author B ditolak saat mencoba mengubah atau menghapus media milik Author A
    $this->actingAs($authorB)
        ->patch("/admin/media/{$mediaA->id}", ['alt' => 'Dibajak B'])
        ->assertForbidden();

    $this->actingAs($authorB)
        ->delete("/admin/media/{$mediaA->id}")
        ->assertForbidden();

    // Author A sendiri diizinkan
    $this->actingAs($authorA)
        ->patch("/admin/media/{$mediaA->id}", ['alt' => 'Diperbarui A'])
        ->assertRedirect();

    expect($mediaA->fresh()?->getCustomProperty('alt'))->toBe('Diperbarui A');

    $this->actingAs($authorA)
        ->delete("/admin/media/{$mediaA->id}")
        ->assertRedirect();

    expect(Media::query()->find($mediaA->id))->toBeNull();
});

it('mengizinkan quick-upload dari editor artikel/halaman baru tanpa harus menyimpan record terlebih dahulu', function () {
    $author = User::factory()->create()->assignRole(UserRole::Author->value);

    $response = $this->actingAs($author)->postJson('/admin/media/quick-upload', [
        'file' => UploadedFile::fake()->image('inline-baru.jpg', 600, 400),
    ]);

    $response->assertSuccessful()
        ->assertJsonStructure(['data' => ['id', 'url', 'file_name']])
        ->assertHeaderMissing('X-Inertia');

    $mediaId = (int) $response->json('data.id');
    $media = Media::query()->findOrFail($mediaId);
    expect(class_basename((string) $media->model_type))->toBe('MediaLibraryItem');
});

it('mendukung pencarian nama, filter jenis berkas, dan pagination pada pustaka media serta endpoint picker', function () {
    $editor = User::factory()->create()->assignRole(UserRole::Editor->value);
    $pdfContent = "%PDF-1.4\n1 0 obj << /Type /Catalog >> endobj\n%%EOF";

    $this->actingAs($editor)->post('/admin/media', [
        'file' => UploadedFile::fake()->image('gedung-pengadilan.jpg', 640, 480),
        'alt' => 'Gedung Utama',
    ]);
    $this->actingAs($editor)->post('/admin/media', [
        'file' => UploadedFile::fake()->createWithContent('maklumat-pelayanan.pdf', $pdfContent),
        'alt' => 'Maklumat Pelayanan',
    ]);

    // Filter jenis PDF + pencarian di halaman index Inertia
    $this->actingAs($editor)
        ->get('/admin/media?type=pdf&search=maklumat')
        ->assertSuccessful()
        ->assertInertia(fn (Assert $page) => $page
            ->component('admin/media/index')
            ->where('filters.type', 'pdf')
            ->where('filters.search', 'maklumat')
            ->has('media.data', 1)
            ->where('media.data.0.file_name', 'maklumat-pelayanan.pdf')
            ->where('media.data.0.is_pdf', true)
        );

    // Filter jenis gambar + pencarian + metadata pagination di endpoint JSON picker
    $this->actingAs($editor)
        ->getJson('/admin/media/picker?type=image&search=gedung')
        ->assertSuccessful()
        ->assertJsonCount(1, 'data')
        ->assertJsonPath('data.0.file_name', 'gedung-pengadilan.jpg')
        ->assertJsonStructure([
            'data' => [['id', 'file_name', 'url', 'thumb_url', 'alt']],
            'meta' => ['current_page', 'last_page', 'total'],
        ]);
});

it('melacak lokasi penggunaan media dan membersihkan upload sementara yatim tanpa menyentuh media yang direferensikan', function () {
    $editor = User::factory()->create()->assignRole(UserRole::Editor->value);
    $type = ContentType::query()->where('slug', 'berita')->firstOrFail();
    $langId = Language::current()->id;

    // Upload sementara 1: nantinya dipakai di isi artikel
    $usedResp = $this->actingAs($editor)->postJson('/admin/media/quick-upload', [
        'file' => UploadedFile::fake()->image('dipakai-artikel.jpg', 500, 400),
    ])->assertSuccessful();
    $usedMedia = Media::query()->findOrFail((int) $usedResp->json('data.id'));

    // Upload sementara 2: dibiarkan yatim > 7 hari
    $orphanResp = $this->actingAs($editor)->postJson('/admin/media/quick-upload', [
        'file' => UploadedFile::fake()->image('yatim-lama.jpg', 500, 400),
    ])->assertSuccessful();
    $orphanMedia = Media::query()->findOrFail((int) $orphanResp->json('data.id'));

    $post = Post::factory()->create(['type_id' => $type->id, 'author_id' => $editor->id]);
    PostTranslation::query()->create([
        'post_id' => $post->id,
        'language_id' => $langId,
        'title' => 'Berita Pelantikan Pejabat',
        'slug' => 'berita-pelantikan-pejabat',
        'body' => '<p>Dokumentasi: <img src="'.$usedMedia->getUrl().'" alt="Pelantikan" /></p>',
        'status' => PostStatus::Published,
        'published_at' => now(),
    ]);

    // Mundurkan umur kedua item sementara ke 10 hari lalu
    $usedMedia->model()->update(['created_at' => now()->subDays(10)]);
    $orphanMedia->model()->update(['created_at' => now()->subDays(10)]);

    // Index menampilkan informasi penggunaan pada media yang dipakai
    $this->actingAs($editor)
        ->get('/admin/media?search=dipakai-artikel')
        ->assertSuccessful()
        ->assertInertia(fn (Assert $page) => $page
            ->where('media.data.0.usage_count', 1)
            ->where('media.data.0.usages.0.label', 'Konten: Berita Pelantikan Pejabat')
        );

    // Jalankan pembersihan orphan > 7 hari: hanya yatim yang terhapus, yang dipakai tetap aman
    $this->artisan('media:prune-orphans', ['--days' => 7])
        ->assertSuccessful();

    expect(Media::query()->find($orphanMedia->id))->toBeNull()
        ->and(Media::query()->find($usedMedia->id))->not->toBeNull();
});

it('menutup celah IDOR media pada post di sampah, menyamarkan label pemakaian lintas-peran, melindungi foto Galeri dari prune, & menolak tanpa media.viewAny', function () {
    $editor = User::factory()->create()->assignRole(UserRole::Editor->value);
    $author = User::factory()->create()->assignRole(UserRole::Author->value);
    $noMediaUser = User::factory()->create()->givePermissionTo('access-admin');
    $type = ContentType::query()->where('slug', 'berita')->firstOrFail();
    $langId = Language::current()->id;

    // 1. User tanpa media.viewAny ditolak di GET /admin/media
    $this->actingAs($noMediaUser)->get('/admin/media')->assertForbidden();

    // 2. Post milik Editor yang dipindahkan ke Sampah tetap terlindungi dari mutasi/hapus media oleh Author
    $editorPost = Post::factory()->create(['type_id' => $type->id, 'author_id' => $editor->id]);
    PostTranslation::query()->create([
        'post_id' => $editorPost->id,
        'language_id' => $langId,
        'title' => 'Investigasi Internal Rahasia Editor',
        'slug' => 'investigasi-internal-rahasia-editor',
        'body' => '<p>Rahasia</p>',
        'status' => PostStatus::Draft,
    ]);
    $trashedMedia = $editorPost->addMedia(UploadedFile::fake()->image('bukti-sampah.jpg', 300, 300))
        ->toMediaCollection('featured');
    $editorPost->delete();

    $this->actingAs($author)
        ->patch("/admin/media/{$trashedMedia->id}", ['alt' => 'Diubah Author'])
        ->assertForbidden();

    $this->actingAs($author)
        ->delete("/admin/media/{$trashedMedia->id}")
        ->assertForbidden();

    expect(Media::query()->find($trashedMedia->id))->not->toBeNull();

    // 3. Author tidak boleh melihat judul draf rahasia milik Editor pada daftar usages
    $respAuthor = $this->actingAs($author)
        ->get('/admin/media?search=bukti-sampah')
        ->assertSuccessful();

    expect((string) $respAuthor->getContent())
        ->not->toContain('Investigasi Internal Rahasia Editor');

    $respAuthor->assertInertia(fn (Assert $page) => $page
        ->where('media.data.0.usage_count', 1)
        ->where('media.data.0.usages.0.url', null)
    );

    // 4. Foto yang dipakai di GalleryImage tidak boleh dihapus oleh media:prune-orphans
    $galleryResp = $this->actingAs($editor)->postJson('/admin/media/quick-upload', [
        'file' => UploadedFile::fake()->image('foto-galeri-resmi.jpg', 400, 300),
    ])->assertSuccessful();
    $galleryMedia = Media::query()->findOrFail((int) $galleryResp->json('data.id'));

    $gallery = Gallery::query()->create([
        'slug' => 'galeri-sidang',
        'is_active' => true,
    ]);
    GalleryImage::query()->create([
        'gallery_id' => $gallery->id,
        'path' => $galleryMedia->getUrl(),
        'sort_order' => 1,
    ]);
    $galleryMedia->model()->update(['created_at' => now()->subDays(15)]);

    $this->artisan('media:prune-orphans', ['--days' => 7])->assertSuccessful();
    expect(Media::query()->find($galleryMedia->id))->not->toBeNull();

    // 5. Gambar inline di dalam JSON PageTranslation.content juga wajib terdeteksi (baik di SQLite maupun PostgreSQL)
    $pageInlineResp = $this->actingAs($editor)->postJson('/admin/media/quick-upload', [
        'file' => UploadedFile::fake()->image('inline-halaman-json.jpg', 400, 300),
    ])->assertSuccessful();
    $pageInlineMedia = Media::query()->findOrFail((int) $pageInlineResp->json('data.id'));

    $pageModel = Page::factory()->create();
    PageTranslation::factory()->for($pageModel)->create([
        'language_id' => $langId,
        'title' => 'Sejarah Pengadilan',
        'slug' => 'sejarah-pengadilan-inline',
        'content' => ['html' => '<p><img src="'.$pageInlineMedia->getUrl().'" alt="Sejarah" /></p>'],
        'status' => 'Published',
    ]);
    $pageInlineMedia->model()->update(['created_at' => now()->subDays(15)]);

    $this->actingAs($editor)
        ->get('/admin/media?search=inline-halaman-json')
        ->assertSuccessful()
        ->assertInertia(fn (Assert $page) => $page
            ->where('media.data.0.usage_count', 1)
            ->where('media.data.0.usages.0.label', 'Halaman: Sejarah Pengadilan')
        );

    $this->artisan('media:prune-orphans', ['--days' => 7])->assertSuccessful();
    expect(Media::query()->find($pageInlineMedia->id))->not->toBeNull();
});

it('menolak Author menghapus media miliknya yang dipakai konten Author lain tanpa membocorkan judulnya', function () {
    $authorA = User::factory()->create()->assignRole(UserRole::Author->value);
    $authorB = User::factory()->create()->assignRole(UserRole::Author->value);
    $type = ContentType::query()->where('slug', 'berita')->firstOrFail();
    $langId = Language::current()->id;

    $this->actingAs($authorA)->post('/admin/media', [
        'file' => UploadedFile::fake()->image('foto-bersama.jpg', 400, 300),
    ])->assertRedirect();

    $media = Media::query()->where('file_name', 'foto-bersama.jpg')->firstOrFail();
    $mediaPath = $media->getPath();

    $postB = Post::factory()->create(['type_id' => $type->id, 'author_id' => $authorB->id]);
    $translationB = PostTranslation::query()->create([
        'post_id' => $postB->id,
        'language_id' => $langId,
        'title' => 'Draf Rahasia Milik B',
        'slug' => 'draf-rahasia-milik-b',
        'body' => '<p><img src="'.$media->getUrl().'" alt="Bersama" /></p>',
        'status' => PostStatus::Draft,
    ]);

    $response = $this->actingAs($authorA)
        ->deleteJson("/admin/media/{$media->id}")
        ->assertUnprocessable()
        ->assertJsonValidationErrors('media');

    expect((string) $response->getContent())->not->toContain('Draf Rahasia Milik B');

    // Parameter force tidak boleh menjadi celah melewati blokir.
    $this->actingAs($authorA)
        ->deleteJson("/admin/media/{$media->id}", ['force' => true])
        ->assertUnprocessable();

    expect(Media::query()->find($media->id))->not->toBeNull()
        ->and(file_exists($mediaPath))->toBeTrue()
        ->and($translationB->fresh()?->body)->toContain($media->getUrl());
});

it('menolak menghapus media yang dipakai hero beranda dan menyamarkan info pengaturannya dari Author', function () {
    $author = User::factory()->create()->assignRole(UserRole::Author->value);

    $this->actingAs($author)->post('/admin/media', [
        'file' => UploadedFile::fake()->image('hero-beranda.jpg', 800, 400),
    ])->assertRedirect();

    $media = Media::query()->where('file_name', 'hero-beranda.jpg')->firstOrFail();

    $site = app(SiteSettings::class);
    $site->hero_media_path = $media->getUrl();
    $site->save();

    $response = $this->actingAs($author)
        ->deleteJson("/admin/media/{$media->id}")
        ->assertUnprocessable()
        ->assertJsonValidationErrors('media');

    expect((string) $response->getContent())->not->toContain('Media Hero Beranda')
        ->and(Media::query()->find($media->id))->not->toBeNull()
        ->and(file_exists($media->getPath()))->toBeTrue();
});

it('tetap mengizinkan pemilik menghapus media yang tidak dipakai di tempat lain', function () {
    $author = User::factory()->create()->assignRole(UserRole::Author->value);
    $editor = User::factory()->create()->assignRole(UserRole::Editor->value);
    $type = ContentType::query()->where('slug', 'berita')->firstOrFail();

    $this->actingAs($author)->post('/admin/media', [
        'file' => UploadedFile::fake()->image('tidak-dipakai.jpg', 400, 300),
    ])->assertRedirect();

    $libraryMedia = Media::query()->where('file_name', 'tidak-dipakai.jpg')->firstOrFail();

    $this->actingAs($author)
        ->delete("/admin/media/{$libraryMedia->id}")
        ->assertRedirect();

    expect(Media::query()->find($libraryMedia->id))->toBeNull();

    // Keterkaitan kepemilikan featured saja bukan penghalang hapus.
    $post = Post::factory()->create(['type_id' => $type->id, 'author_id' => $editor->id]);
    $featured = $post->addMedia(UploadedFile::fake()->image('featured-sendiri.jpg', 400, 300))
        ->toMediaCollection('featured');

    $this->actingAs($editor)
        ->delete("/admin/media/{$featured->id}")
        ->assertRedirect();

    expect(Media::query()->find($featured->id))->toBeNull();
});

it('menolak menghapus media terikat model yang URL-nya dipakai ulang konten lain', function () {
    $editor = User::factory()->create()->assignRole(UserRole::Editor->value);
    $type = ContentType::query()->where('slug', 'berita')->firstOrFail();
    $langId = Language::current()->id;

    $ownerPost = Post::factory()->create(['type_id' => $type->id, 'author_id' => $editor->id]);
    $featured = $ownerPost->addMedia(UploadedFile::fake()->image('featured-dipakai-ulang.jpg', 400, 300))
        ->toMediaCollection('featured');

    $otherPost = Post::factory()->create(['type_id' => $type->id, 'author_id' => $editor->id]);
    PostTranslation::query()->create([
        'post_id' => $otherPost->id,
        'language_id' => $langId,
        'title' => 'Artikel Pemakai Ulang',
        'slug' => 'artikel-pemakai-ulang',
        'body' => '<p><img src="'.$featured->getUrl().'" alt="Ulang" /></p>',
        'status' => PostStatus::Published,
        'published_at' => now(),
    ]);

    $this->actingAs($editor)
        ->deleteJson("/admin/media/{$featured->id}")
        ->assertUnprocessable()
        ->assertJsonValidationErrors('media');

    expect(Media::query()->find($featured->id))->not->toBeNull()
        ->and(file_exists($featured->getPath()))->toBeTrue();
});

it('prune tidak menghapus media yang hanya direferensikan hero halaman di Sampah dan restore memulihkannya utuh', function () {
    $editor = User::factory()->create()->assignRole(UserRole::Editor->value);
    $langId = Language::current()->id;

    $response = $this->actingAs($editor)->postJson('/admin/media/quick-upload', [
        'file' => UploadedFile::fake()->image('hero-halaman-sampah.jpg', 600, 400),
    ])->assertSuccessful();
    $media = Media::query()->findOrFail((int) $response->json('data.id'));

    $page = Page::factory()->create(['hero_image' => $media->getUrl()]);
    PageTranslation::factory()->for($page)->create([
        'language_id' => $langId,
        'title' => 'Halaman Di Sampah',
        'slug' => 'halaman-di-sampah',
        'content' => ['html' => '<p>Isi</p>'],
        'status' => 'Published',
    ]);
    $page->delete();
    $media->model()->update(['created_at' => now()->subDays(15)]);

    $this->artisan('media:prune-orphans', ['--days' => 7])->assertSuccessful();

    expect(Media::query()->find($media->id))->not->toBeNull()
        ->and(file_exists($media->getPath()))->toBeTrue();

    $page->restore();

    expect($page->fresh()?->hero_image)->toBe($media->getUrl());
});

it('prune tidak menghapus media yang hanya ada di body atau payload ContentRevision', function () {
    $editor = User::factory()->create()->assignRole(UserRole::Editor->value);
    $type = ContentType::query()->where('slug', 'berita')->firstOrFail();
    $langId = Language::current()->id;
    $post = Post::factory()->create(['type_id' => $type->id, 'author_id' => $editor->id]);

    $bodyResponse = $this->actingAs($editor)->postJson('/admin/media/quick-upload', [
        'file' => UploadedFile::fake()->image('hanya-di-revisi-body.jpg', 400, 300),
    ])->assertSuccessful();
    $bodyMedia = Media::query()->findOrFail((int) $bodyResponse->json('data.id'));

    $payloadResponse = $this->actingAs($editor)->postJson('/admin/media/quick-upload', [
        'file' => UploadedFile::fake()->image('hanya-di-revisi-payload.jpg', 400, 300),
    ])->assertSuccessful();
    $payloadMedia = Media::query()->findOrFail((int) $payloadResponse->json('data.id'));

    ContentRevision::query()->create([
        'revisionable_type' => Post::class,
        'revisionable_id' => $post->id,
        'language_id' => $langId,
        'title' => 'Versi Lama Body',
        'body' => '<p><img src="'.$bodyMedia->getUrl().'" alt="Lama" /></p>',
        'payload' => null,
    ]);
    ContentRevision::query()->create([
        'revisionable_type' => Page::class,
        'revisionable_id' => Page::factory()->create()->id,
        'language_id' => $langId,
        'title' => 'Versi Lama Payload',
        'body' => null,
        'payload' => ['blocks' => [['image' => $payloadMedia->getUrl()]]],
    ]);

    $bodyMedia->model()->update(['created_at' => now()->subDays(15)]);
    $payloadMedia->model()->update(['created_at' => now()->subDays(15)]);

    $this->artisan('media:prune-orphans', ['--days' => 7])->assertSuccessful();

    expect(Media::query()->find($bodyMedia->id))->not->toBeNull()
        ->and(Media::query()->find($payloadMedia->id))->not->toBeNull()
        ->and(MediaLibraryItem::query()->find($bodyMedia->model_id)?->is_temporary)->toBeFalse()
        ->and(MediaLibraryItem::query()->find($payloadMedia->model_id)?->is_temporary)->toBeFalse();
});

it('prune memeriksa ulang referensi tepat sebelum menghapus sehingga referensi yang muncul setelah scan selamat', function () {
    $editor = User::factory()->create()->assignRole(UserRole::Editor->value);

    $response = $this->actingAs($editor)->postJson('/admin/media/quick-upload', [
        'file' => UploadedFile::fake()->image('baru-dipakai-saat-prune.jpg', 400, 300),
    ])->assertSuccessful();
    $media = Media::query()->findOrFail((int) $response->json('data.id'));
    $media->model()->update(['created_at' => now()->subDays(15)]);

    // Scan awal melihatnya yatim, tetapi recheck sebelum delete menemukan
    // referensi yang baru muncul (race scan -> delete).
    $this->mock(MediaUsageFinder::class, function ($mock) use ($media) {
        $mock->shouldReceive('mapFor')->andReturn([$media->id => []]);
        $mock->shouldReceive('blockingUsagesFor')->andReturn([
            ['type' => 'Post', 'label' => 'Konten: Baru Dipakai', 'url' => null, 'key' => 'post:999'],
        ]);
    });

    $this->artisan('media:prune-orphans', ['--days' => 7])->assertSuccessful();

    expect(Media::query()->find($media->id))->not->toBeNull()
        ->and(MediaLibraryItem::query()->find($media->model_id)?->is_temporary)->toBeFalse();
});

it('prune tidak menghapus media yang hanya direferensikan video banner, config widget, atau JSON halaman non-html', function () {
    $editor = User::factory()->create()->assignRole(UserRole::Editor->value);
    $langId = Language::current()->id;

    $uploadTemporary = function (string $fileName) use ($editor): Media {
        $response = $this->actingAs($editor)->postJson('/admin/media/quick-upload', [
            'file' => UploadedFile::fake()->image($fileName, 400, 300),
        ])->assertSuccessful();

        $media = Media::query()->findOrFail((int) $response->json('data.id'));
        $media->model()->update(['created_at' => now()->subDays(15)]);

        return $media;
    };

    $bannerMedia = $uploadTemporary('hanya-video-banner.jpg');
    Banner::factory()->create(['video_path' => $bannerMedia->getUrl()]);

    $widgetMedia = $uploadTemporary('hanya-config-widget.jpg');
    Widget::factory()->create(['config' => ['image' => $widgetMedia->getUrl()]]);

    $pageMedia = $uploadTemporary('hanya-json-blok-halaman.jpg');
    $page = Page::factory()->create();
    PageTranslation::factory()->for($page)->create([
        'language_id' => $langId,
        'title' => 'Halaman Blok JSON',
        'slug' => 'halaman-blok-json',
        'content' => ['blocks' => [['image' => $pageMedia->getUrl()]]],
        'status' => 'Published',
    ]);

    $this->artisan('media:prune-orphans', ['--days' => 7])->assertSuccessful();

    expect(Media::query()->find($bannerMedia->id))->not->toBeNull()
        ->and(Media::query()->find($widgetMedia->id))->not->toBeNull()
        ->and(Media::query()->find($pageMedia->id))->not->toBeNull();
});

it('force delete post tidak menghilangkan berkas featured yang dipakai ulang konten lain', function () {
    $editor = User::factory()->create()->assignRole(UserRole::Editor->value);
    $type = ContentType::query()->where('slug', 'berita')->firstOrFail();
    $langId = Language::current()->id;

    $ownerPost = Post::factory()->create(['type_id' => $type->id, 'author_id' => $editor->id]);
    $featured = $ownerPost->addMedia(UploadedFile::fake()->image('featured-bertahan.jpg', 400, 300))
        ->toMediaCollection('featured');
    $featuredUrl = $featured->getUrl();
    $featuredPath = $featured->getPath();

    $otherPost = Post::factory()->create(['type_id' => $type->id, 'author_id' => $editor->id]);
    $otherTranslation = PostTranslation::query()->create([
        'post_id' => $otherPost->id,
        'language_id' => $langId,
        'title' => 'Artikel Tetap Utuh',
        'slug' => 'artikel-tetap-utuh',
        'body' => '<p><img src="'.$featuredUrl.'" alt="Bertahan" /></p>',
        'status' => PostStatus::Published,
        'published_at' => now(),
    ]);

    $ownerPost->delete();
    $ownerPost->forceDelete();

    $preserved = Media::query()->find($featured->id);

    expect($preserved)->not->toBeNull()
        ->and($preserved?->model_type)->toBe(MediaLibraryItem::class)
        ->and($preserved?->getUrl())->toBe($featuredUrl)
        ->and(file_exists($featuredPath))->toBeTrue()
        ->and($otherTranslation->fresh()?->body)->toContain($featuredUrl);
});

it('menghapus testimoni tidak menghilangkan foto yang dipakai ulang konten lain', function () {
    $editor = User::factory()->create()->assignRole(UserRole::Editor->value);
    $type = ContentType::query()->where('slug', 'berita')->firstOrFail();
    $langId = Language::current()->id;

    $testimonial = Testimonial::factory()->create();
    $photo = $testimonial->addMedia(UploadedFile::fake()->image('foto-testimoni-bertahan.jpg', 300, 300))
        ->toMediaCollection('photo');
    $photoUrl = $photo->getUrl();

    $post = Post::factory()->create(['type_id' => $type->id, 'author_id' => $editor->id]);
    PostTranslation::query()->create([
        'post_id' => $post->id,
        'language_id' => $langId,
        'title' => 'Artikel Pemakai Foto Testimoni',
        'slug' => 'artikel-pemakai-foto-testimoni',
        'body' => '<p><img src="'.$photoUrl.'" alt="Testimoni" /></p>',
        'status' => PostStatus::Published,
        'published_at' => now(),
    ]);

    $testimonial->delete();

    $preserved = Media::query()->find($photo->id);

    expect($preserved)->not->toBeNull()
        ->and($preserved?->model_type)->toBe(MediaLibraryItem::class)
        ->and($preserved?->getUrl())->toBe($photoUrl)
        ->and(file_exists($photo->getPath()))->toBeTrue();
});

it('mempromosikan upload sementara menjadi permanen saat post yang mereferensikannya disimpan', function () {
    $editor = User::factory()->create()->assignRole(UserRole::Editor->value);
    $type = ContentType::query()->where('slug', 'berita')->firstOrFail();
    $langId = Language::current()->id;

    $uploadResp = $this->actingAs($editor)->postJson('/admin/media/quick-upload', [
        'file' => UploadedFile::fake()->image('inline-dipromosikan.jpg', 500, 400),
    ])->assertSuccessful();
    $media = Media::query()->findOrFail((int) $uploadResp->json('data.id'));

    expect(MediaLibraryItem::query()->find($media->model_id)?->is_temporary)->toBeTrue();

    $this->actingAs($editor)->post('/admin/posts', [
        'type_id' => $type->id,
        'translations' => [[
            'language_id' => $langId,
            'title' => 'Artikel Dengan Gambar Inline Sementara',
            'body' => '<p><img src="'.$media->getUrl().'" alt="Inline" /></p>',
            'status' => PostStatus::Draft->value,
        ]],
    ])->assertRedirect();

    expect(MediaLibraryItem::query()->find($media->model_id)?->is_temporary)->toBeFalse();
});

it('membersihkan featured post tidak menghilangkan berkas yang URL-nya dipakai ulang artikel lain', function () {
    $admin = User::query()->where('email', config('admin.email'))->firstOrFail();
    $type = ContentType::query()->where('slug', 'berita')->firstOrFail();
    $langId = Language::current()->id;

    $post = Post::factory()->create(['type_id' => $type->id, 'author_id' => $admin->id]);
    PostTranslation::query()->create([
        'post_id' => $post->id,
        'language_id' => $langId,
        'title' => 'Artikel Pemilik Featured',
        'slug' => 'artikel-pemilik-featured',
        'body' => '<p>Isi pemilik.</p>',
        'status' => PostStatus::Draft,
    ]);
    $featured = $post->addMedia(UploadedFile::fake()->image('featured-dibersihkan.jpg', 400, 300))
        ->toMediaCollection('featured');
    $featuredUrl = $featured->getUrl();

    $otherPost = Post::factory()->create(['type_id' => $type->id, 'author_id' => $admin->id]);
    PostTranslation::query()->create([
        'post_id' => $otherPost->id,
        'language_id' => $langId,
        'title' => 'Artikel Pemakai Ulang Featured',
        'slug' => 'artikel-pemakai-ulang-featured',
        'body' => '<p><img src="'.$featuredUrl.'" alt="Featured" /></p>',
        'status' => PostStatus::Published,
        'published_at' => now(),
    ]);

    $this->actingAs($admin)->put("/admin/posts/{$post->id}", [
        'type_id' => $type->id,
        'featured_media_id' => null,
        'lock_version' => $post->fresh()->lock_version,
        'translations' => [[
            'language_id' => $langId,
            'title' => 'Artikel Pemilik Featured',
            'body' => '<p>Isi pemilik.</p>',
            'status' => PostStatus::Draft->value,
        ]],
    ])->assertRedirect();

    $preserved = Media::query()->find($featured->id);

    expect($post->fresh()->getFirstMedia('featured'))->toBeNull()
        ->and($preserved)->not->toBeNull()
        ->and($preserved?->model_type)->toBe(MediaLibraryItem::class)
        ->and($preserved?->getUrl())->toBe($featuredUrl)
        ->and(file_exists($featured->getPath()))->toBeTrue();
});
