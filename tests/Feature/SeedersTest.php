<?php

use App\Enums\UserRole;
use App\Models\ContentType;
use App\Models\Language;
use App\Models\Post;
use App\Models\RatingCriterion;
use App\Models\User;
use Database\Seeders\ContentTypeSeeder;
use Database\Seeders\LanguageSeeder;
use Database\Seeders\WritingStyleSeeder;
use Spatie\Permission\Models\Permission;
use Spatie\Permission\Models\Role;

it('seed menghasilkan data lengkap', function () {
    $this->seed();

    Language::flushCache();
    expect(Language::count())->toBe(2)
        ->and(Language::where('code', 'id')->value('is_default'))->toBeTrue()
        ->and(ContentType::count())->toBe(5)
        ->and(ContentType::where('slug', 'berita')->exists())->toBeTrue()
        ->and(ContentType::where('slug', 'agenda')->exists())->toBeTrue()
        ->and(RatingCriterion::count())->toBe(5)
        ->and(Role::where('name', UserRole::Admin->value)->exists())->toBeTrue()
        ->and(Role::where('name', UserRole::Editor->value)->exists())->toBeTrue()
        ->and(Role::where('name', UserRole::Author->value)->exists())->toBeTrue()
        ->and(User::where('email', env('ADMIN_EMAIL', 'admin@papenajam.test'))->exists())->toBeTrue();
});

it('ContentTypeSeeder menyediakan pengumuman dan panggilan sidang yang aktif secara idempoten', function () {
    $this->seed([
        LanguageSeeder::class,
        WritingStyleSeeder::class,
        ContentTypeSeeder::class,
    ]);
    $this->seed(ContentTypeSeeder::class);

    foreach ([
        'pengumuman' => ['id' => 'Pengumuman', 'en' => 'Announcements'],
        'panggilan-sidang' => ['id' => 'Panggilan Sidang', 'en' => 'Court Summons'],
    ] as $slug => $translations) {
        $contentType = ContentType::query()->where('slug', $slug)->first();

        expect($contentType)->not->toBeNull()
            ->and($contentType->is_active)->toBeTrue()
            ->and(ContentType::query()->where('slug', $slug)->count())->toBe(1)
            ->and($contentType->translate('id')?->name)->toBe($translations['id'])
            ->and($contentType->translate('en')?->name)->toBe($translations['en']);
    }
});

it('Admin user memiliki role Admin', function () {
    $this->seed();

    $admin = User::where('email', env('ADMIN_EMAIL', 'admin@papenajam.test'))->first();
    expect($admin)->not->toBeNull()
        ->and($admin->hasRole(UserRole::Admin->value))->toBeTrue();
});

it('role mendapat capability sesuai matriks PRD', function () {
    $this->seed();

    $editor = Role::findByName(UserRole::Editor->value);
    $author = Role::findByName(UserRole::Author->value);

    expect(Permission::where('name', 'categories.viewAny')->exists())->toBeTrue()
        ->and(Permission::where('name', 'tags.viewAny')->exists())->toBeTrue()
        ->and($editor->hasAllPermissions([
            'categories.viewAny',
            'categories.create',
            'categories.update',
            'categories.delete',
            'tags.viewAny',
            'tags.create',
            'tags.update',
            'tags.delete',
            'ai.create',
            'ai.update',
        ]))->toBeTrue()
        ->and($editor->hasPermissionTo('ai.viewAny'))->toBeFalse()
        ->and($editor->hasPermissionTo('ai.delete'))->toBeFalse()
        ->and($editor->hasPermissionTo('content-types.viewAny'))->toBeFalse()
        ->and($editor->hasPermissionTo('admin.access-system'))->toBeFalse()
        ->and($editor->hasPermissionTo('admin.access-appearance'))->toBeFalse()
        ->and($author->hasPermissionTo('ai.update'))->toBeFalse()
        ->and($author->hasPermissionTo('media.viewAny'))->toBeTrue()
        ->and($author->hasPermissionTo('posts.update'))->toBeTrue();
});

it('DemoPost ter-seed dengan translation ID+EN', function () {
    $this->seed();

    $post = Post::whereHas('translations', fn ($q) => $q->where('slug', 'selamat-datang'))->first();
    expect($post)->not->toBeNull()
        ->and($post->translate('id')?->slug)->toBe('selamat-datang')
        ->and($post->translate('en')?->slug)->toBe('welcome');
});
