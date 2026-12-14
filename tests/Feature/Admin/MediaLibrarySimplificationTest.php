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
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Event;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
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

it('mengosongkan atau mengganti featured post mempertahankan berkas lama yang URL-nya masih dipakai di body pemilik sendiri', function () {
    $editor = User::factory()->create()->assignRole(UserRole::Editor->value);
    $type = ContentType::query()->where('slug', 'berita')->firstOrFail();
    $langId = Language::current()->id;

    // 1. Kasus clear featured ketika body sendiri merujuk URL featured tersebut.
    $postClear = Post::factory()->create(['type_id' => $type->id, 'author_id' => $editor->id]);
    $oldFeatured = $postClear->addMedia(UploadedFile::fake()->image('featured-di-body-sendiri.jpg', 400, 300))
        ->toMediaCollection('featured');
    $oldFeaturedUrl = $oldFeatured->getUrl();
    $oldFeaturedPath = $oldFeatured->getPath();

    PostTranslation::query()->create([
        'post_id' => $postClear->id,
        'language_id' => $langId,
        'title' => 'Artikel Body Pakai Featured Sendiri',
        'slug' => 'artikel-body-pakai-featured-sendiri',
        'body' => '<p>Lihat gambar: <img src="'.$oldFeaturedUrl.'" alt="Sendiri" /></p>',
        'status' => PostStatus::Draft,
    ]);

    $this->actingAs($editor)->put("/admin/posts/{$postClear->id}", [
        'type_id' => $type->id,
        'featured_media_id' => null,
        'lock_version' => $postClear->fresh()->lock_version,
        'translations' => [[
            'language_id' => $langId,
            'title' => 'Artikel Body Pakai Featured Sendiri',
            'body' => '<p>Lihat gambar: <img src="'.$oldFeaturedUrl.'" alt="Sendiri" /></p>',
            'status' => PostStatus::Draft->value,
        ]],
    ])->assertRedirect();

    $preservedClear = Media::query()->find($oldFeatured->id);
    expect($postClear->fresh()->getFirstMedia('featured'))->toBeNull()
        ->and($preservedClear)->not->toBeNull()
        ->and($preservedClear?->model_type)->toBe(MediaLibraryItem::class)
        ->and($preservedClear?->getUrl())->toBe($oldFeaturedUrl)
        ->and(file_exists($oldFeaturedPath))->toBeTrue();

    // 2. Kasus replace featured ke gambar baru ketika body sendiri masih merujuk featured lama.
    $postReplace = Post::factory()->create(['type_id' => $type->id, 'author_id' => $editor->id]);
    $replacedOld = $postReplace->addMedia(UploadedFile::fake()->image('featured-diganti-di-body.jpg', 400, 300))
        ->toMediaCollection('featured');
    $replacedOldUrl = $replacedOld->getUrl();
    $replacedOldPath = $replacedOld->getPath();

    PostTranslation::query()->create([
        'post_id' => $postReplace->id,
        'language_id' => $langId,
        'title' => 'Artikel Ganti Featured',
        'slug' => 'artikel-ganti-featured',
        'body' => '<p><img src="'.$replacedOldUrl.'" alt="Masih Dipakai" /></p>',
        'status' => PostStatus::Draft,
    ]);

    $replacementItem = MediaLibraryItem::query()->create(['uploaded_by' => $editor->id, 'is_temporary' => false]);
    $replacementMedia = $replacementItem->addMedia(UploadedFile::fake()->image('featured-pengganti.jpg', 500, 350))
        ->toMediaCollection('library');

    $this->actingAs($editor)->put("/admin/posts/{$postReplace->id}", [
        'type_id' => $type->id,
        'featured_media_id' => $replacementMedia->id,
        'lock_version' => $postReplace->fresh()->lock_version,
        'translations' => [[
            'language_id' => $langId,
            'title' => 'Artikel Ganti Featured',
            'body' => '<p><img src="'.$replacedOldUrl.'" alt="Masih Dipakai" /></p>',
            'status' => PostStatus::Draft->value,
        ]],
    ])->assertRedirect();

    $preservedReplace = Media::query()->find($replacedOld->id);
    expect($postReplace->fresh()->getFirstMedia('featured')?->id)->not->toBe($replacedOld->id)
        ->and($preservedReplace)->not->toBeNull()
        ->and($preservedReplace?->model_type)->toBe(MediaLibraryItem::class)
        ->and($preservedReplace?->getUrl())->toBe($replacedOldUrl)
        ->and(file_exists($replacedOldPath))->toBeTrue();
});

it('mengganti featured post mempertahankan berkas lama yang hanya tersisa di ContentRevision milik post sendiri', function () {
    $editor = User::factory()->create()->assignRole(UserRole::Editor->value);
    $type = ContentType::query()->where('slug', 'berita')->firstOrFail();
    $langId = Language::current()->id;

    $post = Post::factory()->create(['type_id' => $type->id, 'author_id' => $editor->id]);
    $oldFeatured = $post->addMedia(UploadedFile::fake()->image('featured-di-revisi-sendiri.jpg', 400, 300))
        ->toMediaCollection('featured');
    $oldFeaturedUrl = $oldFeatured->getUrl();
    $oldFeaturedPath = $oldFeatured->getPath();

    PostTranslation::query()->create([
        'post_id' => $post->id,
        'language_id' => $langId,
        'title' => 'Versi Aktif Tanpa Gambar',
        'slug' => 'versi-aktif-tanpa-gambar',
        'body' => '<p>Body aktif sudah tidak memuat gambar lama.</p>',
        'status' => PostStatus::Draft,
    ]);

    $revision = ContentRevision::query()->create([
        'revisionable_type' => Post::class,
        'revisionable_id' => $post->id,
        'language_id' => $langId,
        'title' => 'Versi Lama Bergambar',
        'body' => '<p><img src="'.$oldFeaturedUrl.'" alt="Revisi Sendiri" /></p>',
        'payload' => null,
    ]);

    $replacementItem = MediaLibraryItem::query()->create(['uploaded_by' => $editor->id, 'is_temporary' => false]);
    $replacementMedia = $replacementItem->addMedia(UploadedFile::fake()->image('featured-baru.jpg', 500, 350))
        ->toMediaCollection('library');

    $this->actingAs($editor)->put("/admin/posts/{$post->id}", [
        'type_id' => $type->id,
        'featured_media_id' => $replacementMedia->id,
        'lock_version' => $post->fresh()->lock_version,
        'translations' => [[
            'language_id' => $langId,
            'title' => 'Versi Aktif Tanpa Gambar',
            'body' => '<p>Body aktif sudah tidak memuat gambar lama.</p>',
            'status' => PostStatus::Draft->value,
        ]],
    ])->assertRedirect();

    $preserved = Media::query()->find($oldFeatured->id);
    $revisionsJson = $this->actingAs($editor)
        ->getJson("/admin/posts/{$post->id}/revisions?language_id={$langId}")
        ->assertSuccessful()
        ->json('revisions');

    $restorableRevision = collect($revisionsJson)->firstWhere('id', $revision->id);

    expect($preserved)->not->toBeNull()
        ->and($preserved?->model_type)->toBe(MediaLibraryItem::class)
        ->and($preserved?->getUrl())->toBe($oldFeaturedUrl)
        ->and(file_exists($oldFeaturedPath))->toBeTrue()
        ->and((string) ($restorableRevision['body'] ?? ''))->toContain($oldFeaturedUrl);
});

it('submit yang mengubah body dan mengganti featured sekaligus mempertahankan berkas lama untuk revisi lama maupun body baru', function () {
    $editor = User::factory()->create()->assignRole(UserRole::Editor->value);
    $type = ContentType::query()->where('slug', 'berita')->firstOrFail();
    $langId = Language::current()->id;

    // Skenario A: body lama memuat URL featured F; dalam satu submit admin menghapus F dari body sekaligus mengosongkan featured.
    // Revisi yang baru dibuat untuk body lama tetap harus memiliki berkas F.
    $postToRevision = Post::factory()->create(['type_id' => $type->id, 'author_id' => $editor->id]);
    $featuredA = $postToRevision->addMedia(UploadedFile::fake()->image('featured-pindah-ke-revisi.jpg', 400, 300))
        ->toMediaCollection('featured');
    $featuredAUrl = $featuredA->getUrl();
    $featuredAPath = $featuredA->getPath();

    PostTranslation::query()->create([
        'post_id' => $postToRevision->id,
        'language_id' => $langId,
        'title' => 'Artikel Sebelum Edit Sekaligus',
        'slug' => 'artikel-sebelum-edit-sekaligus',
        'body' => '<p><img src="'.$featuredAUrl.'" alt="Akan Masuk Revisi" /></p>',
        'status' => PostStatus::Draft,
    ]);

    $this->actingAs($editor)->put("/admin/posts/{$postToRevision->id}", [
        'type_id' => $type->id,
        'featured_media_id' => null,
        'lock_version' => $postToRevision->fresh()->lock_version,
        'translations' => [[
            'language_id' => $langId,
            'title' => 'Artikel Sesudah Edit Sekaligus',
            'body' => '<p>Body baru tanpa gambar lama.</p>',
            'status' => PostStatus::Draft->value,
        ]],
    ])->assertRedirect();

    $preservedA = Media::query()->find($featuredA->id);
    $createdRevision = ContentRevision::query()
        ->where('revisionable_type', Post::class)
        ->where('revisionable_id', $postToRevision->id)
        ->latest('id')
        ->first();

    expect($preservedA)->not->toBeNull()
        ->and($preservedA?->model_type)->toBe(MediaLibraryItem::class)
        ->and($preservedA?->getUrl())->toBe($featuredAUrl)
        ->and(file_exists($featuredAPath))->toBeTrue()
        ->and((string) $createdRevision?->body)->toContain($featuredAUrl);

    // Skenario B: body lama BELUM memuat URL featured B; dalam satu submit admin menyalin URL B ke body baru sekaligus mengosongkan featured.
    $postToNewBody = Post::factory()->create(['type_id' => $type->id, 'author_id' => $editor->id]);
    $featuredB = $postToNewBody->addMedia(UploadedFile::fake()->image('featured-pindah-ke-body-baru.jpg', 400, 300))
        ->toMediaCollection('featured');
    $featuredBUrl = $featuredB->getUrl();
    $featuredBPath = $featuredB->getPath();

    PostTranslation::query()->create([
        'post_id' => $postToNewBody->id,
        'language_id' => $langId,
        'title' => 'Artikel Pindah Featured Ke Body',
        'slug' => 'artikel-pindah-featured-ke-body',
        'body' => '<p>Body awal polos.</p>',
        'status' => PostStatus::Draft,
    ]);

    $this->actingAs($editor)->put("/admin/posts/{$postToNewBody->id}", [
        'type_id' => $type->id,
        'featured_media_id' => null,
        'lock_version' => $postToNewBody->fresh()->lock_version,
        'translations' => [[
            'language_id' => $langId,
            'title' => 'Artikel Pindah Featured Ke Body',
            'body' => '<p>Kini disisipkan ke body: <img src="'.$featuredBUrl.'" alt="Baru di Body" /></p>',
            'status' => PostStatus::Draft->value,
        ]],
    ])->assertRedirect();

    $preservedB = Media::query()->find($featuredB->id);
    expect($preservedB)->not->toBeNull()
        ->and($preservedB?->model_type)->toBe(MediaLibraryItem::class)
        ->and($preservedB?->getUrl())->toBe($featuredBUrl)
        ->and(file_exists($featuredBPath))->toBeTrue();
});

it('mengganti hero_image halaman atau foto testimoni lewat unggahan terikat mempertahankan berkas lama yang masih dipakai pemilik sendiri', function () {
    $editor = User::factory()->create()->assignRole(UserRole::Editor->value);
    $langId = Language::current()->id;

    // 1. Page bound upload replacement ketika hero lama masih dirujuk content halaman sendiri.
    $page = Page::factory()->create();
    $oldHero = $page->addMedia(UploadedFile::fake()->image('hero-terikat-lama.jpg', 800, 400))
        ->toMediaCollection('hero_image');
    $oldHeroUrl = $oldHero->getUrl();
    $oldHeroPath = $oldHero->getPath();

    PageTranslation::factory()->for($page)->create([
        'language_id' => $langId,
        'title' => 'Halaman Dengan Hero Di Isi',
        'slug' => 'halaman-dengan-hero-di-isi',
        'content' => ['html' => '<p><img src="'.$oldHeroUrl.'" alt="Hero Lama" /></p>'],
        'status' => 'Published',
    ]);

    $this->actingAs($editor)->post('/admin/media', [
        'file' => UploadedFile::fake()->image('hero-terikat-baru.jpg', 800, 400),
        'model_type' => 'Page',
        'model_id' => $page->id,
        'collection' => 'hero_image',
        'alt' => 'Hero Baru',
    ])->assertRedirect();

    $preservedHero = Media::query()->find($oldHero->id);
    expect($page->fresh()->getFirstMedia('hero_image')?->id)->not->toBe($oldHero->id)
        ->and($preservedHero)->not->toBeNull()
        ->and($preservedHero?->model_type)->toBe(MediaLibraryItem::class)
        ->and($preservedHero?->getUrl())->toBe($oldHeroUrl)
        ->and(file_exists($oldHeroPath))->toBeTrue();

    // 2. Testimonial bound upload replacement ketika foto lama dirujuk di content testimoni sendiri.
    $testimonial = Testimonial::factory()->create(['content' => 'Awal']);
    $oldPhoto = $testimonial->addMedia(UploadedFile::fake()->image('foto-lama.jpg', 300, 300))
        ->toMediaCollection('photo');
    $oldPhotoUrl = $oldPhoto->getUrl();
    $oldPhotoPath = $oldPhoto->getPath();
    $testimonial->update([
        'photo_media_id' => $oldPhoto->id,
        'content' => 'Testimoni dengan lampiran '.$oldPhotoUrl,
    ]);

    $this->actingAs($editor)->post('/admin/media', [
        'file' => UploadedFile::fake()->image('foto-baru.jpg', 300, 300),
        'model_type' => 'Testimonial',
        'model_id' => $testimonial->id,
        'collection' => 'photo',
        'alt' => 'Foto Baru',
    ])->assertRedirect();

    $preservedPhoto = Media::query()->find($oldPhoto->id);
    $freshTestimonial = $testimonial->fresh();
    expect($freshTestimonial?->getFirstMedia('photo')?->id)->not->toBe($oldPhoto->id)
        ->and($freshTestimonial?->photo_media_id)->toBe($freshTestimonial?->getFirstMedia('photo')?->id)
        ->and($preservedPhoto)->not->toBeNull()
        ->and($preservedPhoto?->model_type)->toBe(MediaLibraryItem::class)
        ->and($preservedPhoto?->getUrl())->toBe($oldPhotoUrl)
        ->and(file_exists($oldPhotoPath))->toBeTrue();
});

it('menolak penyimpanan referensi media internal yang sudah dihapus pada post, halaman, beranda, dan pengaturan, namun mengizinkan URL eksternal dan aset statis', function () {
    $admin = User::query()->where('email', config('admin.email'))->firstOrFail();
    $type = ContentType::query()->where('slug', 'berita')->firstOrFail();
    $langId = Language::current()->id;

    $uploadResp = $this->actingAs($admin)->postJson('/admin/media/quick-upload', [
        'file' => UploadedFile::fake()->image('sudah-dihapus-sebelum-simpan.jpg', 400, 300),
    ])->assertSuccessful();
    $deletedMedia = Media::query()->findOrFail((int) $uploadResp->json('data.id'));
    $deletedUrl = $deletedMedia->getUrl();
    $deletedPath = (string) parse_url($deletedUrl, PHP_URL_PATH);

    // Simulasikan prune/delete menang tepat sebelum penulis menyimpan referensi.
    $parentItem = MediaLibraryItem::query()->find($deletedMedia->model_id);
    $deletedMedia->delete();
    $parentItem?->delete();

    // 1. Post baru dengan URL media internal yang sudah terhapus ditolak dan rollback.
    $postCountBefore = Post::query()->count();
    $this->actingAs($admin)->post('/admin/posts', [
        'type_id' => $type->id,
        'translations' => [[
            'language_id' => $langId,
            'title' => 'Artikel Referensi Rusak',
            'body' => '<p><img src="'.$deletedUrl.'" alt="Rusak" /></p>',
            'status' => PostStatus::Draft->value,
        ]],
    ])->assertSessionHasErrors('translations');
    expect(Post::query()->count())->toBe($postCountBefore);

    // 2. Page baru dengan hero_image menunjuk path media internal yang sudah terhapus ditolak.
    $pageCountBefore = Page::query()->count();
    $this->actingAs($admin)->post('/admin/pages', [
        'mode' => 'Template',
        'template_key' => 'default',
        'hero_enabled' => true,
        'hero_image' => $deletedPath,
        'sidebar_enabled' => false,
        'translations' => [[
            'language_id' => $langId,
            'title' => 'Halaman Hero Rusak',
            'content' => '<p>Isi aman.</p>',
            'status' => 'Draft',
        ]],
    ])->assertSessionHasErrors('hero_image');
    expect(Page::query()->count())->toBe($pageCountBefore);

    // 3. Beranda hero dengan hero_media_path menunjuk media internal yang sudah terhapus ditolak.
    $originalHeroPath = app(SiteSettings::class)->hero_media_path;
    $this->actingAs($admin)->patch('/admin/homepage/hero', [
        'hero_enabled' => true,
        'hero_media_type' => 'image',
        'hero_media_path' => $deletedPath,
    ])->assertSessionHasErrors('hero_media_path');
    app()->forgetInstance(SiteSettings::class);
    expect(app(SiteSettings::class)->hero_media_path)->toBe($originalHeroPath);

    // 4. Pengaturan identitas dengan logo_path menunjuk media internal yang sudah terhapus ditolak.
    $originalLogoPath = app(SiteSettings::class)->logo_path;
    $this->actingAs($admin)->patch('/admin/settings/section/identity', [
        'site_name' => 'PA Penajam',
        'logo_path' => $deletedPath,
    ])->assertSessionHasErrors('logo_path');
    app()->forgetInstance(SiteSettings::class);
    expect(app(SiteSettings::class)->logo_path)->toBe($originalLogoPath);

    // 5. URL eksternal yang kebetulan berpola /storage/{angka}/... dan path statis non-Spatie tetap diterima.
    $this->actingAs($admin)->post('/admin/posts', [
        'type_id' => $type->id,
        'translations' => [[
            'language_id' => $langId,
            'title' => 'Artikel Eksternal & Statis Sah',
            'body' => '<p><img src="https://cdn.example.test/storage/987654/eksternal.jpg" alt="Eksternal" /></p>'
                .'<p><a href="/storage/homepage-documents/formulir.pdf">Formulir</a></p>',
            'status' => PostStatus::Draft->value,
        ]],
    ])->assertSessionHasNoErrors()->assertRedirect();

    $this->actingAs($admin)->patch('/admin/homepage/hero', [
        'hero_enabled' => true,
        'hero_media_type' => 'video',
        'hero_media_path' => '/storage/hero.mp4',
    ])->assertSessionHasNoErrors()->assertRedirect();
});

it('mempromosikan media sementara secara terarah di dalam transaksi tanpa melakukan scan seluruh pustaka maupun tabel lain', function () {
    $manager = User::factory()->create()->assignRole(UserRole::WebsiteManager->value);
    $type = ContentType::query()->where('slug', 'berita')->firstOrFail();
    $langId = Language::current()->id;

    // Pustaka besar: 120 item temporary lain yang tidak disentuh simpanan ini.
    $untouchedIds = [];
    for ($i = 1; $i <= 120; $i++) {
        $item = MediaLibraryItem::query()->create([
            'uploaded_by' => $manager->id,
            'title' => "Temp #{$i}",
            'is_temporary' => true,
        ]);
        $untouchedIds[] = $item->id;
        Media::query()->create([
            'model_type' => MediaLibraryItem::class,
            'model_id' => $item->id,
            'uuid' => (string) Str::uuid(),
            'collection_name' => 'library',
            'name' => "temp-{$i}",
            'file_name' => "temp-{$i}.jpg",
            'mime_type' => 'image/jpeg',
            'disk' => 'public',
            'conversions_disk' => 'public',
            'size' => 1024,
            'manipulations' => [],
            'custom_properties' => [],
            'generated_conversions' => [],
            'responsive_images' => [],
        ]);
    }

    $targetPostUpload = $this->actingAs($manager)->postJson('/admin/media/quick-upload', [
        'file' => UploadedFile::fake()->image('target-post-terarah.jpg', 400, 300),
    ])->assertSuccessful();
    $targetPostMedia = Media::query()->findOrFail((int) $targetPostUpload->json('data.id'));

    $targetHeroUpload = $this->actingAs($manager)->postJson('/admin/media/quick-upload', [
        'file' => UploadedFile::fake()->image('target-hero-beranda.jpg', 800, 400),
    ])->assertSuccessful();
    $targetHeroMedia = Media::query()->findOrFail((int) $targetHeroUpload->json('data.id'));

    DB::enableQueryLog();
    DB::flushQueryLog();

    $this->actingAs($manager)->post('/admin/posts', [
        'type_id' => $type->id,
        'translations' => [[
            'language_id' => $langId,
            'title' => 'Artikel Promosi Terarah',
            'body' => '<p><img src="'.$targetPostMedia->getUrl().'" alt="Target" /></p>',
            'status' => PostStatus::Draft->value,
        ]],
    ])->assertSessionHasNoErrors()->assertRedirect();

    $queries = array_map(
        static fn (array $entry): string => strtolower((string) ($entry['query'] ?? '')),
        DB::getQueryLog(),
    );
    DB::disableQueryLog();

    // Pastikan tidak lagi melakukan full-scan ke tabel modul tampilan saat menyimpan post.
    $scannedUnrelatedTables = array_filter(
        $queries,
        static fn (string $sql): bool => str_contains($sql, 'banners')
            || str_contains($sql, 'integrity_zones')
            || str_contains($sql, 'innovations')
            || str_contains($sql, 'awards'),
    );

    expect(MediaLibraryItem::query()->find($targetPostMedia->model_id)?->is_temporary)->toBeFalse()
        ->and(MediaLibraryItem::query()->whereIn('id', $untouchedIds)->where('is_temporary', true)->count())->toBe(120)
        ->and($scannedUnrelatedTables)->toBe([]);

    // Jalur Kelola Beranda juga mempromosikan upload sementara yang dipilih.
    $this->actingAs($manager)->patch('/admin/homepage/hero', [
        'hero_enabled' => true,
        'hero_media_type' => 'image',
        'hero_media_path' => (string) parse_url($targetHeroMedia->getUrl(), PHP_URL_PATH),
    ])->assertSessionHasNoErrors()->assertRedirect();

    expect(MediaLibraryItem::query()->find($targetHeroMedia->model_id)?->is_temporary)->toBeFalse();
});

it('fault injection pada item kedua dalam batch prune tidak menghapus berkas fisik item pertama apabila transaksi batch rollback', function () {
    Storage::fake('public');

    $editor = User::factory()->create()->assignRole(UserRole::Editor->value);

    $resp1 = $this->actingAs($editor)->postJson('/admin/media/quick-upload', [
        'file' => UploadedFile::fake()->image('orphan-batch-1.jpg', 500, 400),
    ])->assertSuccessful();
    $media1 = Media::query()->findOrFail((int) $resp1->json('data.id'));
    $item1 = MediaLibraryItem::query()->findOrFail((int) $media1->model_id);
    $item1->forceFill(['created_at' => now()->subDays(14)])->save();

    $resp2 = $this->actingAs($editor)->postJson('/admin/media/quick-upload', [
        'file' => UploadedFile::fake()->image('orphan-batch-2.jpg', 500, 400),
    ])->assertSuccessful();
    $media2 = Media::query()->findOrFail((int) $resp2->json('data.id'));
    $item2 = MediaLibraryItem::query()->findOrFail((int) $media2->model_id);
    $item2->forceFill(['created_at' => now()->subDays(14)])->save();

    $path1 = $media1->getPathRelativeToRoot();
    $thumb1 = $media1->getPathRelativeToRoot('thumb');
    $path2 = $media2->getPathRelativeToRoot();

    Storage::disk('public')->assertExists($path1);
    Storage::disk('public')->assertExists($thumb1);
    Storage::disk('public')->assertExists($path2);

    $injectFault = true;
    Event::listen(
        'eloquent.deleting: '.MediaLibraryItem::class,
        function (MediaLibraryItem $deleting) use ($item2, &$injectFault): void {
            if ($injectFault && $deleting->id === $item2->id) {
                throw new RuntimeException('Simulasi kegagalan DB pada item kedua setelah item pertama diproses.');
            }
        },
    );

    expect(fn () => Artisan::call('media:prune-orphans', ['--days' => 7]))
        ->toThrow(RuntimeException::class);

    // Transaksi rollback: metadata item 1 & 2 kembali, DAN berkas fisik + konversi item 1 WAJIB tetap utuh!
    expect(MediaLibraryItem::query()->whereKey($item1->id)->exists())->toBeTrue()
        ->and(Media::query()->whereKey($media1->id)->exists())->toBeTrue()
        ->and(MediaLibraryItem::query()->whereKey($item2->id)->exists())->toBeTrue()
        ->and(Media::query()->whereKey($media2->id)->exists())->toBeTrue();
    Storage::disk('public')->assertExists($path1);
    Storage::disk('public')->assertExists($thumb1);
    Storage::disk('public')->assertExists($path2);

    // Setelah gangguan hilang, prune berikutnya menghapus DB beserta seluruh berkas fisik & konversi setelah commit.
    $injectFault = false;
    $this->artisan('media:prune-orphans', ['--days' => 7])
        ->expectsOutputToContain('2')
        ->assertSuccessful();

    expect(MediaLibraryItem::query()->whereKey($item1->id)->exists())->toBeFalse()
        ->and(Media::query()->whereKey($media1->id)->exists())->toBeFalse()
        ->and(MediaLibraryItem::query()->whereKey($item2->id)->exists())->toBeFalse()
        ->and(Media::query()->whereKey($media2->id)->exists())->toBeFalse();
    Storage::disk('public')->assertMissing($path1);
    Storage::disk('public')->assertMissing($thumb1);
    Storage::disk('public')->assertMissing($path2);
});

it('paritas prefilter PostgreSQL regex dan SQLite LIKE mendeteksi metacharacter literal, URL encoded, konversi, JSON, dan referensi retained', function () {
    Storage::fake('public');

    $manager = User::factory()->create()->assignRole(UserRole::WebsiteManager->value);
    $type = ContentType::query()->where('slug', 'berita')->firstOrFail();
    $langId = Language::current()->id;

    // 1. Nama berkas dengan metacharacter regex & SQL LIKE: ( ) [ ] + . $ % _
    $metaItem = MediaLibraryItem::query()->create(['uploaded_by' => $manager->id, 'is_temporary' => true]);
    $metaMedia = $metaItem->addMedia(
        UploadedFile::fake()->create('laporan (2026) [final]+v1.2$_100%.pdf', 64, 'application/pdf'),
    )->toMediaCollection('documents');

    $post = Post::factory()->create(['type_id' => $type->id, 'author_id' => $manager->id]);
    PostTranslation::query()->create([
        'post_id' => $post->id,
        'language_id' => $langId,
        'title' => 'Artikel Dokumen Metacharacter',
        'slug' => 'artikel-dokumen-metacharacter',
        'body' => '<p><a href="'.$metaMedia->getUrl().'">Unduh Laporan</a></p>',
        'status' => PostStatus::Published,
        'published_at' => now(),
    ]);

    // 2. Nama berkas berspasi yang direferensikan dalam bentuk URL-encoded (%20) di dalam JSON PageTranslation.content
    $encodedItem = MediaLibraryItem::query()->create(['uploaded_by' => $manager->id, 'is_temporary' => true]);
    $encodedMedia = $encodedItem->addMedia(
        UploadedFile::fake()->image('spanduk kegiatan [2026].jpg', 600, 400),
    )->toMediaCollection('library');
    $encodedPath = implode('/', array_map(
        static fn (string $seg): string => rawurlencode($seg),
        explode('/', (string) parse_url($encodedMedia->getUrl(), PHP_URL_PATH)),
    ));

    $page = Page::factory()->create();
    PageTranslation::factory()->for($page)->create([
        'language_id' => $langId,
        'title' => 'Halaman JSON Encoded',
        'slug' => 'halaman-json-encoded',
        'content' => ['html' => '<p><img src="'.$encodedPath.'" alt="Encoded" /></p>'],
        'status' => 'Published',
    ]);

    // 3. Hanya URL konversi (/conversions/...-thumb.webp) di dalam JSON ContentRevision.payload & Widget.config
    $convItem = MediaLibraryItem::query()->create(['uploaded_by' => $manager->id, 'is_temporary' => true]);
    $convMedia = $convItem->addMedia(
        UploadedFile::fake()->image('foto+sidang(1).jpg', 800, 600),
    )->toMediaCollection('library');
    $thumbUrl = $convMedia->getUrl('thumb');

    $trashedPage = Page::factory()->create();
    $trashedPage->delete();
    ContentRevision::query()->create([
        'revisionable_type' => Page::class,
        'revisionable_id' => $trashedPage->id,
        'language_id' => $langId,
        'title' => 'Revisi Halaman Sampah Konversi',
        'body' => null,
        'payload' => ['hero_thumb' => $thumbUrl],
    ]);
    Widget::factory()->create(['config' => ['banner_thumb' => $thumbUrl]]);

    $usageMap = app(MediaUsageFinder::class)->mapFor(
        collect([$metaMedia, $encodedMedia, $convMedia]),
        $manager,
    );

    expect(collect($usageMap[$metaMedia->id] ?? [])->pluck('type')->all())->toContain('Post')
        ->and(collect($usageMap[$encodedMedia->id] ?? [])->pluck('type')->all())->toContain('Page')
        ->and(collect($usageMap[$convMedia->id] ?? [])->pluck('type')->all())->toContain('Revision', 'Widget');
});
