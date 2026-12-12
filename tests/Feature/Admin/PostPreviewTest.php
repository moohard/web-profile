<?php

declare(strict_types=1);

use App\Enums\UserRole;
use App\Models\Post;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;

uses(RefreshDatabase::class);

beforeEach(function () {
    $this->seed();
});

it('Editor dapat preview artikel yang disanitasi tanpa menyimpan Post', function () {
    $editor = User::factory()->create()->assignRole(UserRole::Editor->value);
    $countBefore = Post::query()->count();

    $this->actingAs($editor)->postJson('/admin/posts/preview', [
        'title' => 'Draft Berita',
        'body' => '<h2>Judul</h2><script>alert(1)</script><p onclick="evil()">Isi <strong>tebal</strong></p>',
    ])->assertOk()
        ->assertJsonPath('preview.title', 'Draft Berita')
        ->assertJsonPath('preview.body', '<h2>Judul</h2><p>Isi <strong>tebal</strong></p>');

    expect(Post::query()->count())->toBe($countBefore);
});

it('pengguna update-tanpa-create tetap dapat preview artikel', function () {
    $user = User::factory()->create();
    $user->givePermissionTo('access-admin', 'posts.update');

    $this->actingAs($user)->postJson('/admin/posts/preview', [
        'title' => 'Judul',
        'body' => '<p>Isi</p>',
    ])->assertOk();
});

it('tamu tidak dapat preview artikel', function () {
    $this->postJson('/admin/posts/preview', [
        'title' => 'Judul',
        'body' => '<p>Isi</p>',
    ])->assertUnauthorized();
});

it('preview artikel menolak tanpa judul', function () {
    $editor = User::factory()->create()->assignRole(UserRole::Editor->value);

    $this->actingAs($editor)->postJson('/admin/posts/preview', [
        'title' => '',
        'body' => '<p>Isi</p>',
    ])->assertUnprocessable()->assertJsonValidationErrors('title');
});
