<?php

declare(strict_types=1);

use App\Enums\LinkType;
use App\Enums\MenuLocation;
use App\Enums\UserRole;
use App\Models\Language;
use App\Models\Menu;
use App\Models\MenuItem;
use App\Models\Page;
use App\Models\PageTranslation;
use App\Models\User;
use App\Models\WritingStyle;
use App\Settings\SeoSettings;
use App\Settings\SiteSettings;
use App\Settings\WhatsappSettings;
use Illuminate\Support\Facades\Cache;
use Inertia\Testing\AssertableInertia as Assert;

beforeEach(function () {
    $this->withoutVite();
    $this->seed();
    Cache::flush();
    $this->idLang = Language::idFor('id');
});

it('mendeteksi peringatan tautan menu rusak ketika halaman tujuan dihapus', function () {
    $manager = User::factory()->create()->assignRole(UserRole::WebsiteManager->value);

    $validPage = Page::factory()->create();
    PageTranslation::factory()->for($validPage)->create([
        'language_id' => $this->idLang,
        'title' => 'Halaman Aktif',
        'slug' => 'halaman-aktif',
        'status' => 'Published',
    ]);

    $deletedPage = Page::factory()->create();
    PageTranslation::factory()->for($deletedPage)->create([
        'language_id' => $this->idLang,
        'title' => 'Halaman Terhapus',
        'slug' => 'halaman-terhapus',
        'status' => 'Published',
    ]);
    $deletedPage->delete();

    $menu = Menu::query()->create([
        'name' => 'Menu Uji Validasi',
        'location' => MenuLocation::Header,
    ]);

    $okItem = MenuItem::query()->create([
        'menu_id' => $menu->id,
        'link_type' => LinkType::Page,
        'link_ref' => (string) $validPage->id,
        'sort_order' => 1,
    ]);
    $okItem->translations()->create(['language_id' => $this->idLang, 'label' => 'Menu Valid']);

    $brokenItem = MenuItem::query()->create([
        'menu_id' => $menu->id,
        'link_type' => LinkType::Page,
        'link_ref' => (string) $deletedPage->id,
        'sort_order' => 2,
    ]);
    $brokenItem->translations()->create(['language_id' => $this->idLang, 'label' => 'Menu Rusak']);

    $this->actingAs($manager)
        ->get('/admin/menus')
        ->assertSuccessful()
        ->assertInertia(fn (Assert $page) => $page
            ->where('menus', function ($menus) use ($menu, $okItem, $brokenItem): bool {
                $targetMenu = collect($menus)->firstWhere('id', $menu->id);

                if ($targetMenu === null) {
                    return false;
                }

                $items = collect($targetMenu['items'])->keyBy('id');

                return ($items->get($okItem->id)['isBrokenLink'] ?? null) === false
                    && ($items->get($brokenItem->id)['isBrokenLink'] ?? null) === true;
            })
        );
});

it('menyediakan daftar judul halaman dan konten pada Widget agar admin tidak memasukkan ID mentah', function () {
    $manager = User::factory()->create()->assignRole(UserRole::WebsiteManager->value);

    $this->actingAs($manager)
        ->get('/admin/widgets')
        ->assertSuccessful()
        ->assertInertia(fn (Assert $page) => $page
            ->component('admin/widgets/index')
            ->has('pageTargets')
            ->has('postTargets')
        );
});

it('memisahkan pengaturan Identitas & Kontak untuk Pengelola Website dengan simpan parsial, sementara SEO & Sistem hanya untuk Admin', function () {
    $admin = User::query()->where('email', config('admin.email'))->firstOrFail();
    $manager = User::factory()->create()->assignRole(UserRole::WebsiteManager->value);

    $seo = app(SeoSettings::class);
    $seo->default_meta_title = 'Judul SEO Awal';
    $seo->save();

    $site = app(SiteSettings::class);
    $site->retention_contact_months = 24;
    $site->save();

    // Pengelola Website dapat membuka halaman Identitas & Kontak Website
    $this->actingAs($manager)
        ->get('/admin/website-settings')
        ->assertSuccessful()
        ->assertInertia(fn (Assert $page) => $page
            ->component('admin/settings/index')
            ->where('canAccessSystem', false)
        );

    // Pengelola Website dapat memperbarui bagian identity dan contact secara parsial
    $this->actingAs($manager)
        ->patch('/admin/settings/section/identity', [
            'site_name' => 'Pengadilan Agama Penajam Paser Utara',
            'logo_path' => '/storage/logo-baru.png',
            'favicon_path' => '/storage/favicon.ico',
            'footer_text' => [
                ['language_id' => $this->idLang, 'value' => 'Hak Cipta PA Penajam'],
            ],
        ])
        ->assertRedirect();

    $this->actingAs($manager)
        ->patch('/admin/settings/section/contact', [
            'phone' => '(0542) 7211234',
            'email' => 'info@pa-penajam.go.id',
            'address' => 'Jl. Provinsi Km. 9 Nipah-Nipah',
            'contact_notification_email' => 'humas@pa-penajam.go.id',
            'maps_embed' => null,
            'social_links' => ['instagram' => 'https://instagram.com/papenajam'],
            'whatsapp_enabled' => true,
            'whatsapp_number' => '628115400123',
            'whatsapp_default_message' => 'Assalamualaikum, mohon informasi layanan.',
            'ecourt_url' => 'https://ecourt.mahkamahagung.go.id',
        ])
        ->assertRedirect();

    app()->forgetInstance(SiteSettings::class);
    app()->forgetInstance(SeoSettings::class);
    app()->forgetInstance(WhatsappSettings::class);

    expect(app(SiteSettings::class)->site_name)->toBe('Pengadilan Agama Penajam Paser Utara')
        ->and(app(SiteSettings::class)->phone)->toBe('(0542) 7211234')
        ->and(app(WhatsappSettings::class)->number)->toBe('628115400123')
        // Bagian SEO & Sistem tetap utuh tidak tersentuh
        ->and(app(SeoSettings::class)->default_meta_title)->toBe('Judul SEO Awal')
        ->and(app(SiteSettings::class)->retention_contact_months)->toBe(24);

    // Pengelola Website DITOLAK memperbarui bagian SEO atau Sistem
    $this->actingAs($manager)
        ->patch('/admin/settings/section/seo', [
            'default_meta_title' => 'Dibajak',
            'default_og_type' => 'website',
        ])
        ->assertForbidden();

    $this->actingAs($manager)
        ->patch('/admin/settings/section/system', [
            'retention_contact_months' => 1,
            'retention_rating_months' => 1,
        ])
        ->assertForbidden();

    // Admin Sistem DIIZINKAN memperbarui bagian SEO dan Sistem
    $this->actingAs($admin)
        ->patch('/admin/settings/section/seo', [
            'default_meta_title' => 'PA Penajam Resmi',
            'default_meta_description' => 'Website resmi PA Penajam',
            'og_default_image_path' => '/storage/og.jpg',
            'default_og_type' => 'website',
        ])
        ->assertRedirect();

    app()->forgetInstance(SeoSettings::class);
    expect(app(SeoSettings::class)->default_meta_title)->toBe('PA Penajam Resmi');
});

it('menyatukan Asisten AI dengan menyembunyikan konfigurasi provider teknis dari Pengelola Website', function () {
    $admin = User::query()->where('email', config('admin.email'))->firstOrFail();
    $manager = User::factory()->create()->assignRole(UserRole::WebsiteManager->value);
    $editor = User::factory()->create()->assignRole(UserRole::Editor->value);
    $style = WritingStyle::query()->firstOrFail();

    // Admin melihat konfigurasi provider + gaya bahasa
    $this->actingAs($admin)
        ->get('/admin/ai-assistant')
        ->assertSuccessful()
        ->assertInertia(fn (Assert $page) => $page
            ->component('admin/ai-assistant/index')
            ->where('canManageProviders', true)
            ->has('configs')
            ->has('writingStyles')
        );

    // Pengelola Website hanya melihat gaya bahasa, configs bernilai null
    $this->actingAs($manager)
        ->get('/admin/ai-assistant')
        ->assertSuccessful()
        ->assertInertia(fn (Assert $page) => $page
            ->component('admin/ai-assistant/index')
            ->where('canManageProviders', false)
            ->where('configs', null)
            ->has('writingStyles')
        );

    $this->actingAs($manager)
        ->put("/admin/ai-assistant/writing-styles/{$style->id}", [
            'name' => $style->name,
            'prompt' => 'Gunakan bahasa pelayanan publik yang sopan, lugas, dan ramah.',
        ])
        ->assertRedirect();

    expect($style->fresh()?->prompt)->toContain('sopan, lugas, dan ramah');

    $this->actingAs($editor)->get('/admin/ai-assistant')->assertForbidden();
});

it('menyusun sidebar ke dalam 7 kelompok utama, menyediakan tombol Lihat website, serta pemilih kartu template halaman', function () {
    $sidebarConfig = (string) file_get_contents(resource_path('js/components/admin/sidebar-nav-config.ts'));
    $headerSource = (string) file_get_contents(resource_path('js/components/app-sidebar-header.tsx'));
    $pageFormSource = (string) file_get_contents(resource_path('js/pages/admin/pages/form.tsx'));

    expect($sidebarConfig)
        ->toContain("'dashboard'")
        ->toContain("'content'")
        ->toContain("'media'")
        ->toContain("'website'")
        ->toContain("'interaction'")
        ->toContain("'reports'")
        ->toContain("'settings'");

    expect($headerSource)->toContain('Lihat website');
    expect($pageFormSource)->toContain('template-card-');
});

it('menolak XSS pada maps_embed, mendeteksi tautan menu ke halaman Draft, serta memakai enum Only/Except pada UI Widget', function () {
    $manager = User::factory()->create()->assignRole(UserRole::WebsiteManager->value);

    // 1. Tolak skema javascript: dan data: pada maps_embed
    foreach (['javascript:alert(1)', 'data:text/html,<script>alert(1)</script>', '<iframe src="javascript:alert(1)"></iframe>'] as $malicious) {
        $this->actingAs($manager)
            ->from('/admin/website-settings')
            ->patch('/admin/settings/section/contact', [
                'phone' => '0542',
                'maps_embed' => $malicious,
                'whatsapp_enabled' => false,
            ])
            ->assertRedirect('/admin/website-settings')
            ->assertSessionHasErrors('maps_embed');
    }

    // Terima URL peta HTTPS maupun snippet iframe HTTPS
    $this->actingAs($manager)
        ->patch('/admin/settings/section/contact', [
            'phone' => '0542',
            'maps_embed' => '<iframe src="https://www.google.com/maps/embed?pb=!1m18"></iframe>',
            'whatsapp_enabled' => false,
        ])
        ->assertRedirect()
        ->assertSessionHasNoErrors();

    // 2. Menu menuju halaman yang hanya berstatus Draft ditandai isBrokenLink = true
    $draftPage = Page::factory()->create();
    PageTranslation::factory()->for($draftPage)->create([
        'language_id' => $this->idLang,
        'title' => 'Halaman Masih Draf',
        'slug' => 'halaman-masih-draf',
        'status' => 'Draft',
    ]);
    $menu = Menu::query()->create(['name' => 'Menu Cek Draf', 'location' => MenuLocation::Footer]);
    $draftItem = MenuItem::query()->create([
        'menu_id' => $menu->id,
        'link_type' => LinkType::Page,
        'link_ref' => (string) $draftPage->id,
        'sort_order' => 1,
    ]);
    $draftItem->translations()->create(['language_id' => $this->idLang, 'label' => 'Ke Draf']);

    $this->actingAs($manager)
        ->get('/admin/menus')
        ->assertSuccessful()
        ->assertInertia(fn (Assert $page) => $page
            ->where('menus', function ($menus) use ($menu, $draftItem): bool {
                $targetMenu = collect($menus)->firstWhere('id', $menu->id);
                $item = collect($targetMenu['items'] ?? [])->firstWhere('id', $draftItem->id);

                return ($item['isBrokenLink'] ?? null) === true;
            })
        );

    // 3. UI Widget memakai nilai enum PlacementScope yang sah ('Only' dan 'Except')
    $widgetSource = (string) file_get_contents(resource_path('js/pages/admin/widgets/index.tsx'));
    expect($widgetSource)
        ->toContain("'Only'")
        ->toContain("'Except'")
        ->not->toContain("'Include'")
        ->not->toContain("'Exclude'");
});
