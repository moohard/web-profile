<?php

declare(strict_types=1);

use App\Enums\PageMode;
use App\Enums\UserRole;
use App\Models\Language;
use App\Models\Page;
use App\Models\PageTranslation;
use App\Models\User;
use Inertia\Testing\AssertableInertia as Assert;

beforeEach(function () {
    $this->withoutVite();
    $this->seed();
    $this->idLang = Language::idFor('id');
    $this->admin = User::query()->where('email', config('admin.email'))->firstOrFail();
    $this->manager = User::factory()->create()->assignRole(UserRole::WebsiteManager->value);
    $this->editor = User::factory()->create()->assignRole(UserRole::Editor->value);
});

/**
 * @return array<string, mixed>
 */
function codeAccessPayload(int $languageId, string $mode, string $title, int $lockVersion = 0): array
{
    return [
        'lock_version' => $lockVersion,
        'mode' => $mode,
        'template_key' => 'default',
        'hero_enabled' => false,
        'hero_image' => null,
        'sidebar_enabled' => false,
        'translations' => [[
            'language_id' => $languageId,
            'title' => $title,
            'content' => '<div class="layout">Isi '.$title.'</div>',
            'status' => 'Draft',
        ]],
    ];
}

function codeAccessPage(int $languageId, PageMode $mode, string $title): Page
{
    $page = Page::factory()->create(['mode' => $mode]);
    PageTranslation::factory()->for($page)->create([
        'language_id' => $languageId,
        'title' => $title,
        'slug' => str($title)->slug()->value(),
        'content' => ['html' => '<div class="layout">Kode '.$title.'</div>'],
        'status' => 'Draft',
    ]);

    return $page;
}

it('menolak akses langsung GET edit halaman Code oleh WebsiteManager dan Editor tanpa use-page-code-mode', function () {
    $codePage = codeAccessPage($this->idLang, PageMode::Code, 'Halaman Kode Rahasia');

    foreach ([$this->manager, $this->editor] as $nonTechnical) {
        expect($nonTechnical->can('update', $codePage))->toBeFalse();

        $this->actingAs($nonTechnical)
            ->get("/admin/pages/{$codePage->id}/edit")
            ->assertForbidden();
    }

    // Pengguna berhak tetap bisa membuka editor Code.
    $this->actingAs($this->admin)
        ->get("/admin/pages/{$codePage->id}/edit")
        ->assertSuccessful()
        ->assertInertia(fn (Assert $page) => $page
            ->component('admin/pages/form')
            ->where('canUseCodeMode', true)
            ->where('page.mode', PageMode::Code->value)
        );
});

it('menolak update halaman Code existing menjadi Template oleh role nonteknis dan halaman tidak berubah', function () {
    $codePage = codeAccessPage($this->idLang, PageMode::Code, 'Halaman Kode Tetap');

    foreach ([$this->manager, $this->editor] as $nonTechnical) {
        // Request mode Template tidak boleh menjadi celah mengubah halaman Code.
        $this->actingAs($nonTechnical)
            ->put(
                "/admin/pages/{$codePage->id}",
                codeAccessPayload($this->idLang, PageMode::Template->value, 'Diubah Nonteknis'),
            )
            ->assertForbidden();

        // Request yang mempertahankan mode Code juga ditolak.
        $this->actingAs($nonTechnical)
            ->put(
                "/admin/pages/{$codePage->id}",
                codeAccessPayload($this->idLang, PageMode::Code->value, 'Diubah Nonteknis'),
            )
            ->assertForbidden();
    }

    $fresh = $codePage->fresh();
    $translation = $fresh?->translations()->where('language_id', $this->idLang)->firstOrFail();

    expect($fresh?->mode)->toBe(PageMode::Code)
        ->and($translation?->title)->toBe('Halaman Kode Tetap')
        ->and($translation?->content['html'] ?? null)->toContain('Kode Halaman Kode Tetap');

    // Pengguna berhak tetap bisa mengubah halaman Code, termasuk ke Template.
    $this->actingAs($this->admin)
        ->put(
            "/admin/pages/{$codePage->id}",
            codeAccessPayload($this->idLang, PageMode::Code->value, 'Halaman Kode Diubah Admin', $fresh->lock_version),
        )
        ->assertRedirect(route('admin.pages.index'));

    $afterAdminEdit = $codePage->fresh();
    expect($afterAdminEdit?->mode)->toBe(PageMode::Code)
        ->and($afterAdminEdit?->translations()->where('language_id', $this->idLang)->value('title'))
        ->toBe('Halaman Kode Diubah Admin');

    $this->actingAs($this->admin)
        ->put(
            "/admin/pages/{$codePage->id}",
            codeAccessPayload($this->idLang, PageMode::Template->value, 'Halaman Jadi Template', $afterAdminEdit->lock_version),
        )
        ->assertRedirect(route('admin.pages.index'));

    expect($codePage->fresh()?->mode)->toBe(PageMode::Template);
});

it('halaman Template biasa tetap bisa dibuka dan diubah WebsiteManager dan Editor', function () {
    $templatePage = codeAccessPage($this->idLang, PageMode::Template, 'Halaman Template Biasa');

    foreach ([$this->manager, $this->editor] as $nonTechnical) {
        expect($nonTechnical->can('update', $templatePage))->toBeTrue();

        $this->actingAs($nonTechnical)
            ->get("/admin/pages/{$templatePage->id}/edit")
            ->assertSuccessful()
            ->assertInertia(fn (Assert $page) => $page
                ->component('admin/pages/form')
                ->where('canUseCodeMode', false)
                ->where('page.mode', PageMode::Template->value)
            );
    }

    $this->actingAs($this->editor)
        ->put(
            "/admin/pages/{$templatePage->id}",
            codeAccessPayload($this->idLang, PageMode::Template->value, 'Template Diubah Editor', $templatePage->fresh()->lock_version),
        )
        ->assertRedirect(route('admin.pages.index'));

    expect($templatePage->fresh()?->translations()->where('language_id', $this->idLang)->value('title'))
        ->toBe('Template Diubah Editor');
});

it('riwayat revisi dan preview halaman Code mengikuti aturan gate yang sama', function () {
    $codePage = codeAccessPage($this->idLang, PageMode::Code, 'Halaman Kode Revisi');
    $templatePage = codeAccessPage($this->idLang, PageMode::Template, 'Halaman Template Revisi');

    foreach ([$this->manager, $this->editor] as $nonTechnical) {
        // Isi Code tidak bisa dibaca lewat riwayat revisi (jalur restore).
        $this->actingAs($nonTechnical)
            ->getJson("/admin/pages/{$codePage->id}/revisions?language_id={$this->idLang}")
            ->assertForbidden();

        // Preview mode Code juga ditolak untuk role nonteknis.
        $this->actingAs($nonTechnical)
            ->postJson('/admin/pages/preview', [
                'mode' => PageMode::Code->value,
                'template_key' => 'default',
                'title' => 'Pratinjau Kode',
                'content' => '<section>Isi</section>',
            ])
            ->assertForbidden();
    }

    $this->actingAs($this->admin)
        ->getJson("/admin/pages/{$codePage->id}/revisions?language_id={$this->idLang}")
        ->assertSuccessful()
        ->assertJsonStructure(['revisions']);

    // Riwayat halaman Template tidak ikut terblokir untuk Editor.
    $this->actingAs($this->editor)
        ->getJson("/admin/pages/{$templatePage->id}/revisions?language_id={$this->idLang}")
        ->assertSuccessful()
        ->assertJsonStructure(['revisions']);
});
