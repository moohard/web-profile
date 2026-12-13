<?php

declare(strict_types=1);

use App\Enums\PageMode;
use App\Enums\UserRole;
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

function lockingEditor(): User
{
    return User::factory()->create()->assignRole(UserRole::Editor->value);
}

/** Pesan penolakan saat token dasar tak diketahui (tab lama / snapshot lama). */
function unknownTokenMessage(): string
{
    return 'Perubahan belum bisa disimpan karena versi data form ini tidak diketahui. Salin dulu pekerjaan yang belum tersimpan sebelum meninggalkan atau memuat ulang halaman ini.';
}

it('update artikel dengan lock_version basi ditolak tanpa mengubah data', function () {
    $editor = lockingEditor();
    $post = Post::factory()->withTranslation('id', $this->idLang, [
        'title' => 'Judul Awal',
        'body' => '<p>Awal</p>',
    ])->create(['type_id' => $this->type->id]);

    // Editor B menyimpan dulu — lock naik 0 -> 1.
    $this->actingAs($editor)->put("/admin/posts/{$post->id}", [
        'lock_version' => 0,
        'type_id' => $this->type->id,
        'translations' => [[
            'language_id' => $this->idLang,
            'title' => 'Judul B',
            'body' => '<p>B</p>',
            'status' => 'Draft',
        ]],
    ])->assertRedirect();

    // Editor A menyimpan dengan token basi 0.
    $this->actingAs($editor)->put("/admin/posts/{$post->id}", [
        'lock_version' => 0,
        'type_id' => $this->type->id,
        'translations' => [[
            'language_id' => $this->idLang,
            'title' => 'Judul A',
            'body' => '<p>A</p>',
            'status' => 'Draft',
        ]],
    ])->assertRedirect()
        ->assertSessionHasErrors('lock_version');

    $post->refresh();

    expect($post->lock_version)->toBe(1)
        ->and($post->translations()->firstOrFail()->title)->toBe('Judul B');
});

it('update artikel sukses menaikkan lock_version', function () {
    $editor = lockingEditor();
    $post = Post::factory()->withTranslation('id', $this->idLang, [
        'title' => 'Judul',
    ])->create(['type_id' => $this->type->id]);

    $this->actingAs($editor)->put("/admin/posts/{$post->id}", [
        'lock_version' => 0,
        'type_id' => $this->type->id,
        'translations' => [[
            'language_id' => $this->idLang,
            'title' => 'Judul Baru',
            'body' => '<p>Baru</p>',
            'status' => 'Draft',
        ]],
    ])->assertRedirect();

    expect($post->refresh()->lock_version)->toBe(1);
});

it('update halaman dengan lock_version basi ditolak tanpa mengubah data', function () {
    $editor = lockingEditor();
    $page = Page::factory()->create();
    PageTranslation::factory()->for($page)->create([
        'language_id' => $this->idLang,
        'title' => 'Judul Awal',
    ]);

    $payload = fn (int $lock, string $title): array => [
        'lock_version' => $lock,
        'mode' => PageMode::Template->value,
        'template_key' => 'landing',
        'hero_enabled' => false,
        'sidebar_enabled' => false,
        'translations' => [[
            'language_id' => $this->idLang,
            'title' => $title,
            'content' => "<p>{$title}</p>",
            'status' => 'Draft',
        ]],
    ];

    $this->actingAs($editor)->put("/admin/pages/{$page->id}", $payload(0, 'Judul B'))
        ->assertRedirect();

    $this->actingAs($editor)->put("/admin/pages/{$page->id}", $payload(0, 'Judul A'))
        ->assertRedirect()
        ->assertSessionHasErrors('lock_version');

    $page->refresh();

    expect($page->lock_version)->toBe(1)
        ->and(PageTranslation::query()->where('page_id', $page->id)->firstOrFail()->title)
        ->toBe('Judul B');
});

it('update artikel tanpa lock_version ditolak tanpa mengubah data', function () {
    $editor = lockingEditor();
    $post = Post::factory()->withTranslation('id', $this->idLang, [
        'title' => 'Judul Awal',
    ])->create(['type_id' => $this->type->id]);

    // Tab lama / klien tanpa token — mis. dibuka sebelum deploy locking.
    // Pesan wajib menyuruh menyalin pekerjaan dulu: tab lama tidak punya
    // tombol rebase, dan "muat ulang" tanpa salinan kehilangan data.
    $this->actingAs($editor)->put("/admin/posts/{$post->id}", [
        'type_id' => $this->type->id,
        'translations' => [[
            'language_id' => $this->idLang,
            'title' => 'Judul Tanpa Token',
            'body' => '<p>X</p>',
            'status' => 'Draft',
        ]],
    ])->assertRedirect()
        ->assertSessionHasErrors(['lock_version' => unknownTokenMessage()]);

    $post->refresh();

    expect($post->lock_version)->toBe(0)
        ->and($post->translations()->firstOrFail()->title)->toBe('Judul Awal');
});

it('update halaman tanpa lock_version ditolak tanpa mengubah data', function () {
    $editor = lockingEditor();
    $page = Page::factory()->create();
    PageTranslation::factory()->for($page)->create([
        'language_id' => $this->idLang,
        'title' => 'Judul Awal',
    ]);

    $this->actingAs($editor)->put("/admin/pages/{$page->id}", [
        'mode' => PageMode::Template->value,
        'template_key' => 'landing',
        'hero_enabled' => false,
        'sidebar_enabled' => false,
        'translations' => [[
            'language_id' => $this->idLang,
            'title' => 'Judul Tanpa Token',
            'content' => '<p>X</p>',
            'status' => 'Draft',
        ]],
    ])->assertRedirect()
        ->assertSessionHasErrors(['lock_version' => unknownTokenMessage()]);

    $page->refresh();

    expect($page->lock_version)->toBe(0)
        ->and(PageTranslation::query()->where('page_id', $page->id)->firstOrFail()->title)
        ->toBe('Judul Awal');
});

it('update artikel dengan lock_version null eksplisit ditolak pesan token tak dikenal', function () {
    $editor = lockingEditor();
    $post = Post::factory()->withTranslation('id', $this->idLang, [
        'title' => 'Judul Awal',
    ])->create(['type_id' => $this->type->id]);

    // Restore snapshot lama mengirim null — lolos validasi, ditolak
    // assertFresh dengan pesan token tak dikenal (bukan pesan validasi
    // integer, dan bukan pesan "diubah orang lain" yang tidak benar di sini).
    $this->actingAs($editor)->put("/admin/posts/{$post->id}", [
        'lock_version' => null,
        'type_id' => $this->type->id,
        'translations' => [[
            'language_id' => $this->idLang,
            'title' => 'Judul Null',
            'body' => '<p>X</p>',
            'status' => 'Draft',
        ]],
    ])->assertRedirect()
        ->assertSessionHasErrors(['lock_version' => unknownTokenMessage()]);

    $post->refresh();

    expect($post->lock_version)->toBe(0)
        ->and($post->translations()->firstOrFail()->title)->toBe('Judul Awal');
});

it('form artikel dan halaman mengirim token dan menampilkan konflik lock', function () {
    $postSource = file_get_contents(resource_path('js/pages/admin/posts/form.tsx'));
    $pageSource = file_get_contents(resource_path('js/pages/admin/pages/form.tsx'));

    expect($postSource)->toBeString()
        ->toContain('lock_version')
        ->toContain('lock-conflict');
    expect($pageSource)->toBeString()
        ->toContain('lock_version')
        ->toContain('lock-conflict');
});

it('simpan artikel baru tanpa lock_version tetap jalan', function () {
    $editor = lockingEditor();

    $this->actingAs($editor)->post('/admin/posts', [
        'type_id' => $this->type->id,
        'translations' => [[
            'language_id' => $this->idLang,
            'title' => 'Judul Baru',
            'body' => '<p>Baru</p>',
            'status' => 'Draft',
        ]],
    ])->assertRedirect();

    expect(Post::query()->whereHas('translations', fn ($q) => $q->where('title', 'Judul Baru'))->exists())->toBeTrue();
});
