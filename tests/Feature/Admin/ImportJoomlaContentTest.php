<?php

declare(strict_types=1);

use App\Models\Category;
use App\Models\Post;
use Illuminate\Foundation\Testing\RefreshDatabase;

uses(RefreshDatabase::class);

beforeEach(function (): void {
    $this->seed();
});

it('dapat menjalankan simulasi import:joomla dengan opsi --dry-run', function (): void {
    $initialPosts = Post::count();

    $this->artisan('import:joomla', ['--dry-run' => true, '--file' => 'tests/Fixtures/joomla-minimal.sql'])
        ->assertSuccessful()
        ->expectsOutputToContain('MIGRASI KONTEN DATABASE JOOMLA')
        ->expectsOutputToContain('DRY RUN');

    expect(Post::count())->toBe($initialPosts);
});

it('dapat mengimpor artikel dan kategori joomla secara nyata dengan opsi --limit', function (): void {
    $initialPosts = Post::count();

    $this->artisan('import:joomla', ['--limit' => 10, '--file' => 'tests/Fixtures/joomla-minimal.sql'])
        ->assertSuccessful()
        ->expectsOutputToContain('Status: Migrasi Konten Berhasil diselesaikan!');

    expect(Post::count())->toBeGreaterThan($initialPosts)
        ->and(Category::count())->toBeGreaterThan(0);
});
