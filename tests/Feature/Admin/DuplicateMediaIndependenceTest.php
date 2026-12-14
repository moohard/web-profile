<?php

declare(strict_types=1);

use App\Enums\PostStatus;
use App\Enums\UserRole;
use App\Models\ContentType;
use App\Models\Language;
use App\Models\MediaLibraryItem;
use App\Models\Page;
use App\Models\PageTranslation;
use App\Models\Post;
use App\Models\PostTranslation;
use App\Models\User;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Spatie\MediaLibrary\MediaCollections\Models\Media;

beforeEach(function () {
    $this->withoutVite();
    $this->seed();
    Storage::fake('public');
    $this->idLang = Language::idFor('id');
    $this->admin = User::query()->where('email', config('admin.email'))->firstOrFail();
    $this->editor = User::factory()->create()->assignRole(UserRole::Editor->value);
});

it('duplikat post menyalin gambar inline legacy dan menulis ulang URL sehingga tetap tampil setelah asal dihapus permanen', function () {
    $newsType = ContentType::query()->where('slug', 'berita')->firstOrFail();
    $post = Post::factory()->create([
        'type_id' => $newsType->id,
        'author_id' => $this->editor->id,
    ]);

    // Gambar inline legacy: media terikat post asal (koleksi content),
    // dirujuk body lewat URL penuh dan lewat path absolut.
    $inline = $post->addMedia(UploadedFile::fake()->image('inline-legacy.jpg', 600, 400))
        ->toMediaCollection('content');
    $featured = $post->addMedia(UploadedFile::fake()->image('featured-legacy.jpg', 800, 500))
        ->toMediaCollection('featured');
    $inlinePath = (string) parse_url($inline->getUrl(), PHP_URL_PATH);
    $inlineSourcePath = $inline->getPathRelativeToRoot();

    // URL eksternal, URL pustaka media bersama, dan URL tidak dikenal
    // tidak boleh ikut diubah.
    $externalUrl = 'https://cdn.example.test/storage/987654/inline-legacy.jpg';
    $libraryItem = MediaLibraryItem::query()->create(['uploaded_by' => $this->editor->id]);
    $libraryMedia = $libraryItem->addMedia(UploadedFile::fake()->image('pustaka.jpg', 400, 300))
        ->toMediaCollection('library');
    $unknownUrl = '/storage/999999/tidak-ada.jpg';

    PostTranslation::query()->create([
        'post_id' => $post->id,
        'language_id' => $this->idLang,
        'title' => 'Berita Inline Legacy',
        'slug' => 'berita-inline-legacy',
        'body' => '<p><img src="'.$inline->getUrl().'" alt="Inline" /></p>'
            .'<p><img src="'.$inlinePath.'" alt="Inline path" /></p>'
            .'<p><img src="'.$externalUrl.'" alt="Eksternal" /></p>'
            .'<p><img src="'.$libraryMedia->getUrl().'" alt="Pustaka" /></p>'
            .'<p><img src="'.$unknownUrl.'" alt="Tidak dikenal" /></p>',
        'status' => PostStatus::Published,
        'published_at' => now(),
    ]);

    $this->actingAs($this->editor)
        ->post("/admin/posts/{$post->id}/duplicate")
        ->assertRedirect();

    $copy = Post::query()->whereKeyNot($post->id)->latest('id')->firstOrFail();
    $copyBody = (string) $copy->translations()->where('language_id', $this->idLang)->value('body');
    $copyInline = $copy->getFirstMedia('content');
    $copyFeatured = $copy->getFirstMedia('featured');

    expect($copyInline)->not->toBeNull()
        ->and($copyInline?->id)->not->toBe($inline->id)
        ->and($copyFeatured)->not->toBeNull()
        ->and($copyFeatured?->id)->not->toBe($featured->id)
        // Hanya media terikat yang disalin; pustaka bersama tidak digandakan.
        ->and($copy->media()->count())->toBe(2)
        ->and($copyBody)->toContain('src="'.$copyInline?->getUrl().'"')
        ->and($copyBody)->toContain('src="'.parse_url((string) $copyInline?->getUrl(), PHP_URL_PATH).'"')
        ->and($copyBody)->not->toContain('src="'.$inline->getUrl().'"')
        ->and($copyBody)->not->toContain('src="'.$inlinePath.'"')
        ->and($copyBody)->toContain('src="'.$externalUrl.'"')
        ->and($copyBody)->toContain('src="'.$libraryMedia->getUrl().'"')
        ->and($copyBody)->toContain('src="'.$unknownUrl.'"');
    Storage::disk('public')->assertExists($copyInline->getPathRelativeToRoot());

    // Hapus permanen post asal beserta berkasnya: salinan wajib tetap utuh.
    $post->delete();
    $this->actingAs($this->admin)
        ->delete("/admin/posts/{$post->id}/force-delete")
        ->assertRedirect('/admin/posts/trash');

    expect(Media::query()->whereKey($inline->id)->exists())->toBeFalse()
        ->and(Media::query()->whereKey($copyInline?->id)->exists())->toBeTrue();
    Storage::disk('public')->assertMissing($inlineSourcePath);
    Storage::disk('public')->assertExists($copyInline->getPathRelativeToRoot());
    expect((string) $copy->translations()->where('language_id', $this->idLang)->value('body'))
        ->toContain('src="'.$copyInline?->getUrl().'"');
});

it('duplikat halaman menyalin gambar inline dan hero legacy lalu menulis ulang URL-nya', function () {
    $page = Page::factory()->create(['hero_enabled' => true]);

    $hero = $page->addMedia(UploadedFile::fake()->image('hero-legacy.jpg', 1200, 600))
        ->toMediaCollection('hero_image');
    $inline = $page->addMedia(UploadedFile::fake()->image('inline-halaman.jpg', 600, 400))
        ->toMediaCollection('content');
    $heroSourcePath = $hero->getPathRelativeToRoot();
    $inlineSourcePath = $inline->getPathRelativeToRoot();

    // URL hero legacy tersimpan di kolom hero_image menunjuk media terikat.
    $page->update(['hero_image' => $hero->getUrl()]);

    $externalUrl = 'https://cdn.example.test/gambar-luar.jpg';
    PageTranslation::factory()->for($page)->create([
        'language_id' => $this->idLang,
        'title' => 'Profil Legacy',
        'slug' => 'profil-legacy',
        'content' => ['html' => '<p><img src="'.$inline->getUrl().'" alt="Inline" /></p>'
            .'<p><img src="'.$externalUrl.'" alt="Eksternal" /></p>'],
        'status' => 'Published',
    ]);

    $this->actingAs($this->editor)
        ->post("/admin/pages/{$page->id}/duplicate")
        ->assertRedirect();

    $copy = Page::query()->whereKeyNot($page->id)->latest('id')->firstOrFail();
    $copyHero = $copy->getFirstMedia('hero_image');
    $copyInline = $copy->getFirstMedia('content');
    $copyContent = $copy->translations()->where('language_id', $this->idLang)->firstOrFail()->content;
    $copyHtml = is_array($copyContent) ? (string) ($copyContent['html'] ?? '') : '';

    expect($copyHero)->not->toBeNull()
        ->and($copyHero?->id)->not->toBe($hero->id)
        ->and($copyInline)->not->toBeNull()
        ->and($copyInline?->id)->not->toBe($inline->id)
        ->and($copy->hero_image)->toBe($copyHero?->getUrl())
        ->and($copy->hero_image)->not->toBe($hero->getUrl())
        ->and($copyHtml)->toContain('src="'.$copyInline?->getUrl().'"')
        ->and($copyHtml)->not->toContain('src="'.$inline->getUrl().'"')
        ->and($copyHtml)->toContain('src="'.$externalUrl.'"');
    Storage::disk('public')->assertExists($copyHero->getPathRelativeToRoot());
    Storage::disk('public')->assertExists($copyInline->getPathRelativeToRoot());

    // Hapus permanen halaman asal beserta berkasnya: salinan tetap tampil.
    $page->delete();
    $this->actingAs($this->admin)
        ->delete("/admin/pages/{$page->id}/force-delete")
        ->assertRedirect('/admin/pages/trash');

    expect(Media::query()->whereKey($hero->id)->exists())->toBeFalse()
        ->and(Media::query()->whereKey($inline->id)->exists())->toBeFalse()
        ->and($copy->fresh()?->hero_image)->toBe($copyHero?->getUrl());
    Storage::disk('public')->assertMissing($heroSourcePath);
    Storage::disk('public')->assertMissing($inlineSourcePath);
    Storage::disk('public')->assertExists($copyHero->getPathRelativeToRoot());
    Storage::disk('public')->assertExists($copyInline->getPathRelativeToRoot());
});

it('duplikasi dibatalkan dengan error jelas dan tanpa salinan setengah jadi bila berkas inline asal hilang', function () {
    $newsType = ContentType::query()->where('slug', 'berita')->firstOrFail();
    $post = Post::factory()->create([
        'type_id' => $newsType->id,
        'author_id' => $this->editor->id,
    ]);
    $inline = $post->addMedia(UploadedFile::fake()->image('inline-hilang.jpg', 400, 300))
        ->toMediaCollection('content');

    PostTranslation::query()->create([
        'post_id' => $post->id,
        'language_id' => $this->idLang,
        'title' => 'Berita Berkas Hilang',
        'slug' => 'berita-berkas-hilang',
        'body' => '<p><img src="'.$inline->getUrl().'" alt="Hilang" /></p>',
        'status' => PostStatus::Draft,
    ]);

    Storage::disk('public')->delete($inline->getPathRelativeToRoot());
    $postCountBefore = Post::query()->count();

    $this->from('/admin/posts')
        ->actingAs($this->editor)
        ->post("/admin/posts/{$post->id}/duplicate")
        ->assertRedirect('/admin/posts')
        ->assertSessionHasErrors('duplicate');

    expect(Post::query()->count())->toBe($postCountBefore)
        ->and(PostTranslation::query()->where('title', 'like', '%(Salinan)%')->exists())->toBeFalse();
});
