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

it('update artikel menyimpan revisi berisi judul dan isi lama', function () {
    $editor = revisionEditor();
    $post = Post::factory()->withTranslation('id', $this->idLang, [
        'title' => 'Judul Lama',
        'body' => '<p>Isi lama</p>',
    ])->create(['type_id' => $this->type->id]);

    $this->actingAs($editor)->put("/admin/posts/{$post->id}", [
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
