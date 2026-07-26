<?php

declare(strict_types=1);

use App\Enums\PostStatus;
use App\Models\Category;
use App\Models\ContentType;
use App\Models\Language;
use App\Models\Post;
use App\Models\Tag;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;

uses(RefreshDatabase::class);

beforeEach(function (): void {
    $this->seed();
    $this->withoutVite();
});

function makeTaxonomyPost(): array
{
    $langId = Language::idFor('id');
    $type = ContentType::query()->where('is_active', true)->firstOrFail();

    $category = Category::create(['slug' => 'pengumuman', 'sort_order' => 0]);
    $category->translations()->create(['language_id' => $langId, 'name' => 'Pengumuman']);

    $tag = Tag::create(['slug' => 'sidang']);
    $tag->translations()->create(['language_id' => $langId, 'name' => 'Sidang']);

    $post = Post::create(['type_id' => $type->id, 'category_id' => $category->id]);
    $post->tags()->attach($tag->id);
    $post->translations()->create([
        'language_id' => $langId,
        'slug' => 'jadwal-sidang-terbaru',
        'title' => 'Jadwal Sidang Terbaru',
        'body' => '<p>Isi pengumuman.</p>',
        'status' => PostStatus::Published->value,
        'published_at' => now()->subDay(),
    ]);

    return [$type, $category, $tag];
}

it('arsip kategori menampilkan post terbit dari kategori tersebut', function (): void {
    makeTaxonomyPost();

    $this->get('/kategori/pengumuman')
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('public/taxonomy-archive')
            ->where('taxonomy.eyebrow', 'Kategori')
            ->where('taxonomy.name', 'Pengumuman')
            ->has('posts.data', 1)
            ->where('posts.data.0.title', 'Jadwal Sidang Terbaru')
        );
});

it('arsip tag menampilkan post terbit dengan tag tersebut', function (): void {
    makeTaxonomyPost();

    $this->get('/tag/sidang')
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('public/taxonomy-archive')
            ->where('taxonomy.name', 'Sidang')
            ->has('posts.data', 1)
        );
});

it('kategori & tag yang tidak ada menghasilkan 404', function (): void {
    $this->get('/kategori/tidak-ada')->assertNotFound();
    $this->get('/tag/tidak-ada')->assertNotFound();
});

it('detail post mengirim url kategori & tag agar bisa diklik', function (): void {
    [$type] = makeTaxonomyPost();

    $this->get("/{$type->slug}/jadwal-sidang-terbaru")
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('public/post-show')
            ->where('post.category.url', '/kategori/pengumuman')
            ->where('post.tags.0.url', '/tag/sidang')
        );
});
