<?php

declare(strict_types=1);

use App\Enums\PostStatus;
use App\Enums\UserRole;
use App\Models\ContentType;
use App\Models\Language;
use App\Models\Page;
use App\Models\Post;
use App\Models\User;

beforeEach(function () {
    $this->withoutVite();
    $this->seed();

    $this->idLang = Language::idFor('id');
    $this->enLang = Language::idFor('en');
    $this->arLang = Language::query()->create([
        'code' => 'ar',
        'name' => 'Arabic',
        'is_default' => false,
        'is_active' => true,
        'sort_order' => 3,
    ])->id;
    Language::flushCache();

    $this->editor = User::factory()->create()->assignRole(UserRole::Editor->value);
    $this->newsType = ContentType::query()->where('slug', 'berita')->firstOrFail();
});

it('kontrak validasi terjemahan 3 bahasa pada Post & Page: bahasa tengah dilewati dan setelah diperbaiki tidak membuat terjemahan kosong', function () {
    // 1. Post: ID valid (idx 0), EN dilewati, AR invalid >255 (idx 1).
    $this->actingAs($this->editor)->post('/admin/posts', [
        'type_id' => $this->newsType->id,
        'translations' => [
            [
                'language_id' => $this->idLang,
                'title' => 'Berita Tiga Bahasa',
                'status' => PostStatus::Draft->value,
            ],
            [
                'language_id' => $this->arLang,
                'title' => str_repeat('A', 270),
                'status' => PostStatus::Draft->value,
            ],
        ],
    ])->assertSessionHasErrors(['translations.1.title'])
        ->assertSessionDoesntHaveErrors(['translations.0.title', 'translations.2.title', 'translations']);

    // Bahasa default kosong + bahasa opsional invalid -> mengembalikan `translations` DAN `translations.0.title`.
    $this->actingAs($this->editor)->post('/admin/posts', [
        'type_id' => $this->newsType->id,
        'translations' => [
            [
                'language_id' => $this->arLang,
                'title' => str_repeat('A', 270),
                'status' => PostStatus::Draft->value,
            ],
        ],
    ])->assertSessionHasErrors(['translations', 'translations.0.title']);

    // Setelah AR diperbaiki (EN tetap tidak dikirim), hanya 2 baris terjemahan (ID & AR) yang tersimpan.
    $this->actingAs($this->editor)->post('/admin/posts', [
        'type_id' => $this->newsType->id,
        'translations' => [
            [
                'language_id' => $this->idLang,
                'title' => 'Berita Tiga Bahasa Sah',
                'status' => PostStatus::Draft->value,
            ],
            [
                'language_id' => $this->arLang,
                'title' => 'Berita Bahasa Arab Sah',
                'status' => PostStatus::Draft->value,
            ],
        ],
    ])->assertSessionHasNoErrors()->assertRedirect();

    $savedPost = Post::query()->latest('id')->firstOrFail();
    expect($savedPost->translations()->pluck('language_id')->sort()->values()->all())
        ->toBe([$this->idLang, $this->arLang]);

    // 2. Page: ID valid (idx 0), EN dilewati, AR invalid >255 (idx 1), lalu simpan sukses tanpa EN kosong.
    $this->actingAs($this->editor)->post('/admin/pages', [
        'mode' => 'Template',
        'template_key' => 'default',
        'hero_enabled' => false,
        'sidebar_enabled' => false,
        'translations' => [
            [
                'language_id' => $this->idLang,
                'title' => 'Halaman Tiga Bahasa',
                'status' => PostStatus::Draft->value,
            ],
            [
                'language_id' => $this->arLang,
                'title' => str_repeat('P', 270),
                'status' => PostStatus::Draft->value,
            ],
        ],
    ])->assertSessionHasErrors(['translations.1.title'])
        ->assertSessionDoesntHaveErrors(['translations.0.title', 'translations.2.title', 'translations']);

    $this->actingAs($this->editor)->post('/admin/pages', [
        'mode' => 'Template',
        'template_key' => 'default',
        'hero_enabled' => false,
        'sidebar_enabled' => false,
        'translations' => [
            [
                'language_id' => $this->idLang,
                'title' => 'Halaman Tiga Bahasa Sah',
                'status' => PostStatus::Draft->value,
            ],
            [
                'language_id' => $this->arLang,
                'title' => 'Halaman Bahasa Arab Sah',
                'status' => PostStatus::Draft->value,
            ],
        ],
    ])->assertSessionHasNoErrors()->assertRedirect();

    $savedPage = Page::query()->latest('id')->firstOrFail();
    expect($savedPage->translations()->pluck('language_id')->sort()->values()->all())
        ->toBe([$this->idLang, $this->arLang]);
});
