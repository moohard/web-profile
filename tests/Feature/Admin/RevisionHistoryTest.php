<?php

declare(strict_types=1);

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

function historyEditor(): User
{
    return User::factory()->create()->assignRole(UserRole::Editor->value);
}

it('endpoint revisi mengembalikan seluruh retensi (50), bukan 25', function () {
    $editor = historyEditor();
    $post = Post::factory()->withTranslation('id', $this->idLang, [
        'title' => 'V1',
    ])->create(['type_id' => $this->type->id]);

    for ($i = 1; $i <= 55; $i++) {
        ContentRevision::snapshotFor($post, $this->idLang, "V{$i}", null);
    }

    $this->actingAs($editor)
        ->getJson("/admin/posts/{$post->id}/revisions?language_id={$this->idLang}")
        ->assertOk()
        ->assertJsonCount(ContentRevision::RETENTION_LIMIT, 'revisions');
});

it('GET revisi artikel mengembalikan snapshot terbaru dulu', function () {
    $editor = historyEditor();
    $post = Post::factory()->withTranslation('id', $this->idLang, [
        'title' => 'V1',
        'body' => '<p>V1</p>',
    ])->create(['type_id' => $this->type->id]);

    foreach (['V2', 'V3'] as $title) {
        $this->actingAs($editor)->put("/admin/posts/{$post->id}", [
            'lock_version' => $post->fresh()->lock_version,
            'type_id' => $this->type->id,
            'translations' => [[
                'language_id' => $this->idLang,
                'title' => $title,
                'body' => "<p>{$title}</p>",
                'status' => 'Draft',
            ]],
        ])->assertRedirect();
    }

    $this->actingAs($editor)
        ->getJson("/admin/posts/{$post->id}/revisions?language_id={$this->idLang}")
        ->assertOk()
        ->assertJsonCount(2, 'revisions')
        ->assertJsonPath('revisions.0.title', 'V2')
        ->assertJsonPath('revisions.0.body', '<p>V2</p>')
        ->assertJsonPath('revisions.0.author_name', $editor->name)
        ->assertJsonPath('revisions.1.title', 'V1');
});

it('GET revisi halaman mengembalikan snapshot konten lama', function () {
    $editor = historyEditor();
    $page = Page::factory()->create();
    PageTranslation::factory()->create([
        'page_id' => $page->id,
        'language_id' => $this->idLang,
        'title' => 'Halaman V1',
        'content' => ['html' => '<p>Konten V1</p>'],
        'status' => 'Draft',
    ]);

    $this->actingAs($editor)->put("/admin/pages/{$page->id}", [
        'lock_version' => 0,
        'mode' => 'Template',
        'template_key' => 'default',
        'hero_enabled' => false,
        'sidebar_enabled' => false,
        'translations' => [[
            'language_id' => $this->idLang,
            'title' => 'Halaman V2',
            'content' => '<p>Konten V2</p>',
            'status' => 'Draft',
        ]],
    ])->assertRedirect();

    $this->actingAs($editor)
        ->getJson("/admin/pages/{$page->id}/revisions?language_id={$this->idLang}")
        ->assertOk()
        ->assertJsonCount(1, 'revisions')
        ->assertJsonPath('revisions.0.title', 'Halaman V1')
        ->assertJsonPath('revisions.0.body', '<p>Konten V1</p>');
});

it('Author tidak bisa melihat revisi milik orang lain', function () {
    $author = User::factory()->create()->assignRole(UserRole::Author->value);
    $other = User::factory()->create()->assignRole(UserRole::Author->value);
    $post = Post::factory()->withTranslation('id', $this->idLang)->create([
        'type_id' => $this->type->id,
        'author_id' => $other->id,
    ]);

    $this->actingAs($author)
        ->getJson("/admin/posts/{$post->id}/revisions?language_id={$this->idLang}")
        ->assertForbidden();
});

it('tamu tidak bisa melihat revisi', function () {
    $post = Post::factory()->withTranslation('id', $this->idLang)->create([
        'type_id' => $this->type->id,
    ]);

    $this->getJson("/admin/posts/{$post->id}/revisions?language_id={$this->idLang}")
        ->assertUnauthorized();
});

it('response revisi artikel menyanitasi data historis', function () {
    $editor = historyEditor();
    $post = Post::factory()->withTranslation('id', $this->idLang)->create([
        'type_id' => $this->type->id,
    ]);
    ContentRevision::query()->create([
        'revisionable_type' => Post::class,
        'revisionable_id' => $post->id,
        'language_id' => $this->idLang,
        'user_id' => null,
        'title' => 'Historis',
        'body' => '<p>Aman</p><script>alert(1)</script><p onclick="evil()">Klik</p>',
    ]);

    $this->actingAs($editor)
        ->getJson("/admin/posts/{$post->id}/revisions?language_id={$this->idLang}")
        ->assertOk()
        ->assertJsonPath('revisions.0.body', '<p>Aman</p><p>Klik</p>')
        ->assertJsonPath('revisions.0.author_name', 'Sistem');
});

it('response revisi halaman menyanitasi sesuai mode dan menyimpan payload utuh', function () {
    $editor = historyEditor();
    $page = Page::factory()->create();
    PageTranslation::factory()->create([
        'page_id' => $page->id,
        'language_id' => $this->idLang,
        'title' => 'Halaman Lama',
        'content' => ['html' => '<p>Lama</p>', 'custom' => 'tetap-ada'],
        'status' => 'Draft',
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
            'content' => '<p>Baru</p><script>alert(1)</script>',
            'status' => 'Draft',
        ]],
    ])->assertRedirect();

    // Data historis tak tersanitasi langsung dari database.
    ContentRevision::query()->create([
        'revisionable_type' => Page::class,
        'revisionable_id' => $page->id,
        'language_id' => $this->idLang,
        'user_id' => null,
        'title' => 'Historis',
        'body' => '<p>Aman</p><script>alert(1)</script>',
        'payload' => ['html' => '<p>Aman</p><script>alert(1)</script>'],
    ]);

    $response = $this->actingAs($editor)
        ->getJson("/admin/pages/{$page->id}/revisions?language_id={$this->idLang}")
        ->assertOk();

    $response->assertJsonPath('revisions.0.body', '<p>Aman</p>');
    $response->assertJsonPath('revisions.1.body', '<p>Lama</p>');
    $response->assertJsonPath('revisions.1.payload.custom', 'tetap-ada');
});
