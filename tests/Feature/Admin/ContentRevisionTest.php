<?php

declare(strict_types=1);

use App\Enums\PostStatus;
use App\Enums\UserRole;
use App\Models\ContentRevision;
use App\Models\ContentType;
use App\Models\Language;
use App\Models\Page;
use App\Models\PageTranslation;
use App\Models\Post;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Schema;

uses(RefreshDatabase::class);

beforeEach(function () {
    $this->seed();
    $this->idLang = Language::idFor('id');
    $this->type = ContentType::query()->firstOrFail();
});

function revisionEditor(): User
{
    return User::factory()->create()->assignRole(UserRole::Editor->value);
}

it('nama index content_revisions muat di batas MySQL 64 karakter', function () {
    $indexes = Schema::getIndexes('content_revisions');

    expect($indexes)->not->toBeEmpty();

    foreach ($indexes as $index) {
        expect(strlen($index['name']))->toBeLessThanOrEqual(64);
    }
});

it('update terjemahan menyentuh updated_at induk untuk deteksi konflik', function () {
    $post = Post::factory()->withTranslation('id', $this->idLang, [
        'title' => 'Judul',
    ])->create(['type_id' => $this->type->id]);
    $post->forceFill(['updated_at' => now()->subHour()])->saveQuietly();

    $post->translations()->firstOrFail()->update(['title' => 'Judul Baru']);

    $post->refresh();

    expect($post->updated_at->greaterThan(now()->subMinute()))->toBeTrue();
});

it('update terjemahan halaman menyentuh updated_at induk', function () {
    $page = Page::factory()->create();
    PageTranslation::query()->create([
        'page_id' => $page->id,
        'language_id' => $this->idLang,
        'slug' => 'halaman-uji',
        'title' => 'Judul',
        'content' => ['html' => '<p>Isi</p>'],
        'status' => 'Draft',
    ]);
    $page->forceFill(['updated_at' => now()->subHour()])->saveQuietly();

    PageTranslation::query()->where('page_id', $page->id)->firstOrFail()
        ->update(['title' => 'Judul Baru']);

    $page->refresh();

    expect($page->updated_at->greaterThan(now()->subMinute()))->toBeTrue();
});

it('update artikel menyimpan revisi berisi judul dan isi lama', function () {
    $editor = revisionEditor();
    $post = Post::factory()->withTranslation('id', $this->idLang, [
        'title' => 'Judul Lama',
        'body' => '<p>Isi lama</p>',
    ])->create(['type_id' => $this->type->id]);

    $this->actingAs($editor)->put("/admin/posts/{$post->id}", [
        'lock_version' => 0,
        'type_id' => $this->type->id,
        'translations' => [[
            'language_id' => $this->idLang,
            'title' => 'Judul Baru',
            'body' => '<p>Isi baru</p>',
            'status' => 'Draft',
        ]],
    ])->assertRedirect();

    $revisions = ContentRevision::query()
        ->where('revisionable_type', Post::class)
        ->where('revisionable_id', $post->id)
        ->get();

    expect($revisions)->toHaveCount(1)
        ->and($revisions->first()->title)->toBe('Judul Lama')
        ->and($revisions->first()->body)->toBe('<p>Isi lama</p>')
        ->and($revisions->first()->language_id)->toBe($this->idLang)
        ->and($revisions->first()->user_id)->toBe($editor->id);
});

it('update halaman menyimpan revisi berisi konten html lama', function () {
    $editor = revisionEditor();
    $page = Page::factory()->create();
    PageTranslation::factory()->create([
        'page_id' => $page->id,
        'language_id' => $this->idLang,
        'title' => 'Halaman Lama',
        'content' => ['html' => '<p>Konten lama</p>'],
        'status' => PostStatus::Draft->value,
    ]);

    $this->actingAs($editor)->put("/admin/pages/{$page->id}", [
        'lock_version' => 0,
        'mode' => 'Template',
        'template_key' => 'default',
        'hero_enabled' => false,
        'sidebar_enabled' => false,
        'translations' => [[
            'language_id' => $this->idLang,
            'title' => 'Halaman Baru',
            'content' => '<p>Konten baru</p>',
            'status' => 'Draft',
        ]],
    ])->assertRedirect();

    $revisions = ContentRevision::query()
        ->where('revisionable_type', Page::class)
        ->where('revisionable_id', $page->id)
        ->get();

    expect($revisions)->toHaveCount(1)
        ->and($revisions->first()->title)->toBe('Halaman Lama')
        ->and($revisions->first()->body)->toBe('<p>Konten lama</p>')
        ->and($revisions->first()->language_id)->toBe($this->idLang)
        ->and($revisions->first()->user_id)->toBe($editor->id);
});

it('update tanpa perubahan judul dan isi tidak membuat revisi', function () {
    $post = Post::factory()->withTranslation('id', $this->idLang, [
        'title' => 'Tetap',
        'body' => '<p>Tetap</p>',
        'status' => PostStatus::Draft,
    ])->create(['type_id' => $this->type->id]);

    $this->actingAs(revisionEditor())->put("/admin/posts/{$post->id}", [
        'lock_version' => 0,
        'type_id' => $this->type->id,
        'translations' => [[
            'language_id' => $this->idLang,
            'title' => 'Tetap',
            'body' => '<p>Tetap</p>',
            'status' => 'Published',
            'published_at' => now()->toDateTimeString(),
        ]],
    ])->assertRedirect();

    expect(ContentRevision::query()->count())->toBe(0);
});

it('force delete artikel menghapus revisinya, soft delete mempertahankannya', function () {
    $editor = revisionEditor();
    $post = Post::factory()->withTranslation('id', $this->idLang, [
        'title' => 'Judul Lama',
        'body' => '<p>Isi lama</p>',
    ])->create(['type_id' => $this->type->id]);

    $this->actingAs($editor)->put("/admin/posts/{$post->id}", [
        'lock_version' => 0,
        'type_id' => $this->type->id,
        'translations' => [[
            'language_id' => $this->idLang,
            'title' => 'Judul Baru',
            'body' => '<p>Isi baru</p>',
            'status' => 'Draft',
        ]],
    ])->assertRedirect();

    expect(ContentRevision::query()->count())->toBe(1);

    $this->actingAs($editor)->delete("/admin/posts/{$post->id}")->assertRedirect();

    expect(ContentRevision::query()->count())->toBe(1);

    $this->actingAs($editor)->delete("/admin/posts/{$post->id}/force-delete")->assertRedirect();

    expect(ContentRevision::query()->count())->toBe(0);
});

it('force delete halaman menghapus revisinya', function () {
    $editor = revisionEditor();
    $page = Page::factory()->create();
    PageTranslation::factory()->create([
        'page_id' => $page->id,
        'language_id' => $this->idLang,
        'title' => 'Halaman Lama',
        'content' => ['html' => '<p>Konten lama</p>'],
        'status' => PostStatus::Draft->value,
    ]);

    $this->actingAs($editor)->put("/admin/pages/{$page->id}", [
        'lock_version' => 0,
        'mode' => 'Template',
        'template_key' => 'default',
        'hero_enabled' => false,
        'sidebar_enabled' => false,
        'translations' => [[
            'language_id' => $this->idLang,
            'title' => 'Halaman Baru',
            'content' => '<p>Konten baru</p>',
            'status' => 'Draft',
        ]],
    ])->assertRedirect();

    expect(ContentRevision::query()->count())->toBe(1);

    $this->actingAs($editor)->delete("/admin/pages/{$page->id}")->assertRedirect();
    $this->actingAs($editor)->delete("/admin/pages/{$page->id}/force-delete")->assertRedirect();

    expect(ContentRevision::query()->count())->toBe(0);
});

it('retensi revisi maksimal 50 per terjemahan', function () {
    $editor = revisionEditor();
    $post = Post::factory()->withTranslation('id', $this->idLang)->create([
        'type_id' => $this->type->id,
    ]);

    foreach (range(1, 51) as $i) {
        ContentRevision::query()->create([
            'revisionable_type' => Post::class,
            'revisionable_id' => $post->id,
            'language_id' => $this->idLang,
            'user_id' => $editor->id,
            'title' => "Revisi {$i}",
            'body' => "<p>Isi {$i}</p>",
        ]);
    }

    $this->actingAs($editor)->put("/admin/posts/{$post->id}", [
        'lock_version' => 0,
        'type_id' => $this->type->id,
        'translations' => [[
            'language_id' => $this->idLang,
            'title' => 'Judul Pemicu',
            'body' => '<p>Isi pemicu</p>',
            'status' => 'Draft',
        ]],
    ])->assertRedirect();

    $titles = ContentRevision::query()
        ->where('revisionable_type', Post::class)
        ->where('revisionable_id', $post->id)
        ->orderBy('id')
        ->pluck('title');

    expect($titles)->toHaveCount(50)
        ->and($titles->first())->not->toBe('Revisi 1');
});
