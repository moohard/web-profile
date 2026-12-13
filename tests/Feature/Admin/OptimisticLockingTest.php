<?php

declare(strict_types=1);

use App\Enums\PageMode;
use App\Enums\UserRole;
use App\Http\Middleware\HandleInertiaRequests;
use App\Models\ContentType;
use App\Models\Language;
use App\Models\Page;
use App\Models\PageTranslation;
use App\Models\Post;
use App\Models\User;
use App\Support\OptimisticLock;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia;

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

it('penolakan token basi tidak mengirim toast — form kini menampilkan error fieldnya', function () {
    $editor = lockingEditor();
    $post = Post::factory()->withTranslation('id', $this->idLang, [
        'title' => 'Judul Awal',
    ])->create(['type_id' => $this->type->id]);

    // Editor lain sudah menyimpan (token 1); form ini masih mengirim 0.
    $post->increment('lock_version');

    $this->actingAs($editor)->put("/admin/posts/{$post->id}", [
        'lock_version' => 0,
        'type_id' => $this->type->id,
        'translations' => [[
            'language_id' => $this->idLang,
            'title' => 'Judul Basi',
            'status' => 'Draft',
        ]],
    ])->assertRedirect()
        ->assertSessionHasErrors(['lock_version' => OptimisticLock::message()])
        ->assertInertiaFlashMissing('toast');
});

it('update artikel tanpa lock_version ditolak tanpa mengubah data', function () {
    $editor = lockingEditor();
    $post = Post::factory()->withTranslation('id', $this->idLang, [
        'title' => 'Judul Awal',
    ])->create(['type_id' => $this->type->id]);

    // Tab lama / klien tanpa token — mis. dibuka sebelum deploy locking.
    // Pesan wajib menyuruh menyalin pekerjaan dulu: tab lama tidak punya
    // tombol rebase, dan "muat ulang" tanpa salinan kehilangan data.
    $toast = ['type' => 'error', 'message' => unknownTokenMessage()];

    $this->actingAs($editor)->put("/admin/posts/{$post->id}", [
        'type_id' => $this->type->id,
        'translations' => [[
            'language_id' => $this->idLang,
            'title' => 'Judul Tanpa Token',
            'body' => '<p>X</p>',
            'status' => 'Draft',
        ]],
    ])->assertRedirect()
        ->assertSessionHasErrors(['lock_version' => unknownTokenMessage()])
        // Form lama tak merender error field lock_version: pesan juga
        // dikirim lewat toast flash, satu-satunya jalur UI yang dikenalnya.
        ->assertInertiaFlash('toast', $toast);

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
        ->assertSessionHasErrors(['lock_version' => unknownTokenMessage()])
        ->assertInertiaFlash('toast', ['type' => 'error', 'message' => unknownTokenMessage()]);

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
        ->assertSessionHasErrors(['lock_version' => unknownTokenMessage()])
        // Field lock_version dikirim, jadi ini klien kini: ia merender
        // error fieldnya sendiri — toast flash hanya untuk form pra-deploy.
        ->assertInertiaFlashMissing('toast');

    $post->refresh();

    expect($post->lock_version)->toBe(0)
        ->and($post->translations()->firstOrFail()->title)->toBe('Judul Awal');
});

/**
 * Fixture tab pra-deploy: record tersimpan (token 0) dan payload update
 * form lama, yang belum mengenal field lock_version.
 *
 * @return array{record: Post|Page, editUrl: string, payload: array<string, mixed>}
 */
function preDeployTabFixture(string $kind): array
{
    $languageId = Language::idFor('id');
    $translation = [
        'language_id' => $languageId,
        'title' => 'Judul Tanpa Token',
        'status' => 'Draft',
    ];

    if ($kind === 'post') {
        $post = Post::factory()->withTranslation('id', $languageId, [
            'title' => 'Judul Awal',
        ])->create(['type_id' => ContentType::query()->firstOrFail()->id]);

        return [
            'record' => $post,
            'editUrl' => "/admin/posts/{$post->id}/edit",
            'payload' => [
                'type_id' => $post->type_id,
                'translations' => [$translation],
            ],
        ];
    }

    $page = Page::factory()->create();
    PageTranslation::factory()->for($page)->create([
        'language_id' => $languageId,
        'title' => 'Judul Awal',
    ]);

    return [
        'record' => $page,
        'editUrl' => "/admin/pages/{$page->id}/edit",
        'payload' => [
            'mode' => PageMode::Template->value,
            'template_key' => 'landing',
            'hero_enabled' => false,
            'sidebar_enabled' => false,
            'translations' => [[...$translation, 'content' => '<p>X</p>']],
        ],
    ];
}

/**
 * Header request tab yang dibuka sebelum deploy — browser mengirim ulang
 * header yang sama saat mengikuti redirect.
 *
 * @param  string  $assetVersion  Versi aset yang dikirim tab ('pra-deploy' = versi lama).
 */
function preDeployTabHeaders(string $editUrl, string $assetVersion): array
{
    return [
        'Accept' => 'text/html, application/xhtml+xml',
        'Referer' => url($editUrl),
        'X-Requested-With' => 'XMLHttpRequest',
        'X-Inertia' => 'true',
        'X-Inertia-Version' => $assetVersion,
    ];
}

/**
 * Versi aset yang dikirim klien yang asetnya sudah terbaru. ASSET_URL diisi
 * agar versi konstan (hash-nya) dan tak bergantung pada hasil build.
 */
function currentAssetVersion(): string
{
    config()->set('app.asset_url', 'https://papenajam.test');

    return (string) app(HandleInertiaRequests::class)->version(request());
}

it('pesan token tak dikenal bertahan melewati 409 versi aset sampai full reload tab pra-deploy', function (string $kind) {
    // ASSET_URL kosong: versi aset mengikuti hash manifest, jadi redirect back
    // dari tab lama berakhir 409 → full reload. Klien lama tak sempat
    // merender apa pun dari penolakan.
    ['record' => $record, 'editUrl' => $editUrl, 'payload' => $payload] = preDeployTabFixture($kind);
    $headers = preDeployTabHeaders($editUrl, 'pra-deploy');

    // 1. Simpanan pertama tab pra-deploy: form lama tanpa lock_version.
    //    Isi pesan sesi sengaja tak diperiksa di sini: assertSessionHas*
    //    men-start ulang sesi driver array di luar request, dan dengan
    //    serialisasi JSON langkah itu mengosongkan error bag (artefak harness,
    //    bukan perilaku produksi). Pesan cukup dibuktikan sampai di langkah 3.
    $this->actingAs(lockingEditor())->withHeaders($headers)->put("/admin/{$kind}s/{$record->id}", $payload)
        ->assertStatus(303)
        ->assertRedirect($editUrl);

    // 2. Klien mengikuti redirect membawa versi aset pra-deploy: server minta
    //    full reload.
    $this->withHeaders($headers)->get($editUrl)
        ->assertStatus(409)
        ->assertHeader('X-Inertia-Location', url($editUrl));

    // 3. Full reload (tanpa header Inertia): error sesi bertahan, jadi pesan
    //    penolakan masih dibawa halaman — satu-satunya pembawa yang sampai.
    //    Toast flash TIDAK bertahan: sudah ditarik respons yang dibuang.
    $this->flushHeaders()->get($editUrl)
        ->assertOk()
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->component("admin/{$kind}s/form")
            ->where('errors.lock_version', unknownTokenMessage())
            ->missingFlash('toast'));

    expect($record->refresh()->lock_version)->toBe(0);
})->with(['post', 'page']);

it('pesan token tak dikenal tiba di tab pra-deploy sebagai toast flash saat versi aset tak berubah', function (string $kind) {
    // ASSET_URL diisi: versi aset konstan, jadi tab lama tidak dimuat ulang —
    // ia memproses redirect back dengan JavaScript lamanya, yang tidak
    // merender error lock_version. Toast flash satu-satunya jalur UI yang
    // dikenalnya; isi form lamanya tetap utuh.
    ['record' => $record, 'editUrl' => $editUrl, 'payload' => $payload] = preDeployTabFixture($kind);
    $headers = preDeployTabHeaders($editUrl, currentAssetVersion());

    $this->actingAs(lockingEditor())->withHeaders($headers)->put("/admin/{$kind}s/{$record->id}", $payload)
        ->assertStatus(303)
        ->assertRedirect($editUrl);

    $this->withHeaders($headers)->get($editUrl)
        ->assertOk()
        ->assertJsonPath('flash.toast', ['type' => 'error', 'message' => unknownTokenMessage()])
        ->assertJsonPath('props.errors.lock_version', unknownTokenMessage());

    expect($record->refresh()->lock_version)->toBe(0);
})->with(['post', 'page']);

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
