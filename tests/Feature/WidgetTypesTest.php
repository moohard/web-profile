<?php

declare(strict_types=1);

use App\Enums\PostStatus;
use App\Enums\WidgetType;
use App\Models\ContentType;
use App\Models\Language;
use App\Models\Post;
use App\Models\User;
use App\Models\Widget;
use App\Settings\SiteSettings;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Cache;
use Inertia\Testing\AssertableInertia as Assert;

uses(RefreshDatabase::class);

beforeEach(function (): void {
    $this->seed();
    $this->withoutVite();
    Cache::flush();
});

function placeWidget(string $type, ?array $config = null): Widget
{
    $widget = Widget::create(['type' => $type, 'config' => $config, 'is_active' => true]);
    $widget->translations()->create([
        'language_id' => Language::idFor('id'),
        'title' => 'Widget Uji',
        'content' => null,
    ]);
    $widget->placements()->create(['position' => 'Footer', 'scope' => 'All', 'sort_order' => 0]);

    return $widget;
}

it('widget konten terbaru mengirim daftar post terbit ke frontend', function (): void {
    $langId = Language::idFor('id');
    $type = ContentType::query()->where('is_active', true)->firstOrFail();
    $post = Post::create(['type_id' => $type->id]);
    $post->translations()->create([
        'language_id' => $langId,
        'slug' => 'berita-widget',
        'title' => 'Berita Widget',
        'body' => '<p>Isi.</p>',
        'status' => PostStatus::Published->value,
        'published_at' => now()->subHour(),
    ]);

    placeWidget(WidgetType::LatestPosts->value, ['content_type_id' => $type->id, 'limit' => 3]);

    $this->get('/')
        ->assertOk()
        ->assertInertia(function (Assert $page) {
            $widgets = collect($page->toArray()['props']['region']['widgets']['footer'] ?? []);
            $latest = $widgets->firstWhere('type', WidgetType::LatestPosts->value);

            expect($latest)->not->toBeNull()
                ->and($latest['data']['posts'][0]['title'] ?? null)->toBe('Berita Widget');
        });
});

it('widget info kontak & sosial mengirim data dari pengaturan situs', function (): void {
    $site = app(SiteSettings::class);
    $site->address = 'Jl. Contoh No. 1';
    $site->phone = '+62 811';
    $site->email = 'kontak@example.test';
    $site->social_links = ['instagram' => 'https://instagram.com/contoh'];
    $site->save();
    Cache::flush();

    placeWidget(WidgetType::ContactInfo->value);
    placeWidget(WidgetType::SocialLinks->value);

    $this->get('/')
        ->assertOk()
        ->assertInertia(function (Assert $page) {
            $widgets = collect($page->toArray()['props']['region']['widgets']['footer'] ?? []);

            expect($widgets->firstWhere('type', WidgetType::ContactInfo->value)['data']['address'] ?? null)
                ->toBe('Jl. Contoh No. 1')
                ->and($widgets->firstWhere('type', WidgetType::SocialLinks->value)['data']['links']['instagram'] ?? null)
                ->toBe('https://instagram.com/contoh');
        });
});

it('admin dapat menyimpan widget tipe baru beserta config', function (): void {
    $admin = User::query()->firstOrFail();

    $this->actingAs($admin)
        ->post('/admin/widgets', [
            'type' => WidgetType::Menu->value,
            'config' => ['menu_location' => 'Header'],
            'is_active' => true,
            'translations' => [
                ['language_id' => Language::idFor('id'), 'title' => 'Navigasi', 'content' => null],
            ],
            'placements' => [
                ['position' => 'Sidebar', 'scope' => 'All', 'sort_order' => 0, 'targets' => []],
            ],
        ])
        ->assertRedirect();

    $widget = Widget::query()->where('type', WidgetType::Menu->value)->firstOrFail();

    expect($widget->config['menu_location'] ?? null)->toBe('Header');
});

it('menolak tipe widget di luar enum', function (): void {
    $admin = User::query()->firstOrFail();

    $this->actingAs($admin)
        ->from('/admin/widgets')
        ->post('/admin/widgets', [
            'type' => 'EvilWidget',
            'is_active' => true,
            'translations' => [
                ['language_id' => Language::idFor('id'), 'title' => 'X', 'content' => null],
            ],
            'placements' => [
                ['position' => 'Sidebar', 'scope' => 'All', 'sort_order' => 0, 'targets' => []],
            ],
        ])
        ->assertSessionHasErrors('type');
});
