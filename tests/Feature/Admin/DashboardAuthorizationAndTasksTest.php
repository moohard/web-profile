<?php

declare(strict_types=1);

use App\Enums\ContactStatus;
use App\Enums\PostStatus;
use App\Enums\TestimonialStatus;
use App\Enums\UserRole;
use App\Models\ContactMessage;
use App\Models\ContentType;
use App\Models\Language;
use App\Models\Page;
use App\Models\Post;
use App\Models\PostTranslation;
use App\Models\Testimonial;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Inertia\Testing\AssertableInertia as Assert;
use Spatie\Permission\Models\Role;

beforeEach(function () {
    $this->withoutVite();
    $this->seed();
});

it('membatasi payload dashboard Author hanya ke konten miliknya tanpa membocorkan pesan kontak atau kunjungan', function () {
    $author = User::factory()->create()->assignRole(UserRole::Author->value);
    $otherAuthor = User::factory()->create()->assignRole(UserRole::Author->value);
    $type = ContentType::query()->where('slug', 'berita')->firstOrFail();
    $langId = Language::current()->id;

    // Bersihkan post bawaan seeder agar hitungan presisi
    Post::withTrashed()->forceDelete();

    $ownPost = Post::factory()->create([
        'type_id' => $type->id,
        'author_id' => $author->id,
    ]);
    $ownTranslation = PostTranslation::query()->create([
        'post_id' => $ownPost->id,
        'language_id' => $langId,
        'title' => 'Draf Milik Author Sendiri',
        'slug' => 'draf-milik-author-sendiri',
        'body' => '<p>Isi draf</p>',
        'status' => PostStatus::Draft,
    ]);

    $otherPost = Post::factory()->create([
        'type_id' => $type->id,
        'author_id' => $otherAuthor->id,
    ]);
    PostTranslation::query()->create([
        'post_id' => $otherPost->id,
        'language_id' => $langId,
        'title' => 'Draf Rahasia Penulis Lain',
        'slug' => 'draf-rahasia-penulis-lain',
        'body' => '<p>Rahasia</p>',
        'status' => PostStatus::Draft,
    ]);

    // Draf milik sendiri yang sudah dihapus ke sampah tidak boleh tampil di draf terbaru
    $trashedOwn = Post::factory()->create([
        'type_id' => $type->id,
        'author_id' => $author->id,
    ]);
    PostTranslation::query()->create([
        'post_id' => $trashedOwn->id,
        'language_id' => $langId,
        'title' => 'Draf Di Sampah',
        'slug' => 'draf-di-sampah',
        'body' => '<p>Sampah</p>',
        'status' => PostStatus::Draft,
    ]);
    $trashedOwn->delete();

    ContactMessage::factory()->create([
        'name' => 'Pelapor Rahasia',
        'subject' => 'Pengaduan Sensitif Internal',
        'status' => ContactStatus::New,
    ]);

    Testimonial::factory()->create([
        'status' => TestimonialStatus::Pending,
    ]);

    DB::table('visit_daily_stats')->insert([
        'date' => now()->toDateString(),
        'views' => 99,
        'visitors' => 42,
    ]);

    $response = $this->actingAs($author)->get('/admin');

    $response->assertSuccessful()
        ->assertInertia(fn (Assert $page) => $page
            ->component('admin/dashboard')
            ->where('stats.posts', 1)
            ->where('stats.pages', null)
            ->where('stats.contactNew', null)
            ->where('stats.testimonialsPending', null)
            ->where('stats.ratingAverage', null)
            ->where('stats.ratingTotal', null)
            ->where('newContactMessages', null)
            ->where('visits', null)
            ->has('draftPosts', 1)
            ->where('draftPosts.0.id', $ownTranslation->id)
            ->where('draftPosts.0.post_id', $ownPost->id)
            ->where('draftPosts.0.title', 'Draf Milik Author Sendiri')
            ->where('draftPosts.0.edit_url', route('admin.posts.edit', $ownPost->id))
            ->has('quickActions')
            ->has('attentionItems')
            ->where('quickActions', function ($actions): bool {
                $keys = collect($actions)->pluck('key')->all();

                return in_array('write_news', $keys, true)
                    && in_array('upload_media', $keys, true)
                    && in_array('view_site', $keys, true)
                    && ! in_array('manage_homepage', $keys, true);
            })
            ->where('attentionItems', function ($items): bool {
                $keys = collect($items)->pluck('key')->all();

                return ! in_array('new_contacts', $keys, true)
                    && ! in_array('pending_testimonials', $keys, true);
            })
        );

    // Pastikan string rahasia sama sekali tidak bocor ke HTML Inertia response
    $html = (string) $response->getContent();
    expect($html)
        ->not->toContain('Pelapor Rahasia')
        ->not->toContain('Pengaduan Sensitif Internal')
        ->not->toContain('Draf Rahasia Penulis Lain')
        ->not->toContain('Draf Di Sampah');

    // Author juga ditolak saat mengunduh CSV kunjungan situs
    $this->actingAs($author)
        ->get('/admin/visits/export')
        ->assertForbidden();
});

it('menyediakan data berbasis tugas dan tautan langsung untuk Admin serta Editor sesuai hak akses', function () {
    $editor = User::factory()->create()->assignRole(UserRole::Editor->value);
    $admin = User::query()->where('email', config('admin.email'))->firstOrFail();

    $contact = ContactMessage::factory()->create([
        'name' => 'Pemohon Informasi',
        'subject' => 'Jadwal Sidang',
        'status' => ContactStatus::New,
    ]);

    $this->actingAs($editor)
        ->get('/admin')
        ->assertSuccessful()
        ->assertInertia(fn (Assert $page) => $page
            ->component('admin/dashboard')
            ->where('stats.contactNew', fn ($count): bool => is_int($count) && $count >= 1)
            ->has('newContactMessages')
            ->where('newContactMessages.0.detail_url', route('admin.contact-messages.show', $contact->id))
            ->where('quickActions', function ($actions): bool {
                $keys = collect($actions)->pluck('key')->all();

                return in_array('write_news', $keys, true)
                    && ! in_array('manage_homepage', $keys, true);
            })
            ->where('attentionItems', function ($items): bool {
                $keys = collect($items)->pluck('key')->all();

                return in_array('drafts', $keys, true)
                    && in_array('incomplete_translations', $keys, true)
                    && in_array('new_contacts', $keys, true)
                    && in_array('pending_testimonials', $keys, true);
            })
        );

    $this->actingAs($editor)
        ->get('/admin/visits/export')
        ->assertSuccessful();

    $this->actingAs($admin)
        ->get('/admin')
        ->assertSuccessful()
        ->assertInertia(fn (Assert $page) => $page
            ->where('quickActions', function ($actions): bool {
                $keys = collect($actions)->pluck('key')->all();

                return in_array('manage_homepage', $keys, true);
            })
        );
});

it('menerapkan matriks least-privilege untuk role Pengelola Website (Website Manager)', function () {
    expect(Role::query()->where('name', UserRole::WebsiteManager->value)->exists())->toBeTrue()
        ->and(UserRole::WebsiteManager->label())->toBe('Pengelola Website');

    $manager = User::factory()->create()->assignRole(UserRole::WebsiteManager->value);
    $otherAuthor = User::factory()->create()->assignRole(UserRole::Author->value);
    $type = ContentType::query()->where('slug', 'berita')->firstOrFail();

    $post = Post::factory()->create([
        'type_id' => $type->id,
        'author_id' => $otherAuthor->id,
    ]);
    $page = Page::factory()->create();

    // Boleh mengelola konten siapa pun, halaman, menu, widget, banner, beranda, media, interaksi
    expect($manager->can('update', $post))->toBeTrue()
        ->and($manager->can('delete', $post))->toBeTrue()
        ->and($manager->can('restore', $post))->toBeTrue()
        ->and($manager->can('update', $page))->toBeTrue()
        ->and($manager->can('restore', $page))->toBeTrue()
        ->and($manager->can('settings.viewAny'))->toBeTrue()
        ->and($manager->can('settings.update'))->toBeTrue()
        ->and(Gate::forUser($manager)->allows('use-page-code-mode'))->toBeFalse();

    foreach ([
        '/admin',
        '/admin/posts',
        '/admin/pages',
        '/admin/menus',
        '/admin/widgets',
        '/admin/banners',
        '/admin/homepage-links',
        '/admin/awards',
        '/admin/innovations',
        '/admin/integrity-zones',
        '/admin/media',
        '/admin/galleries',
        '/admin/contact-messages',
        '/admin/testimonials',
        '/admin/ratings',
        '/admin/visits/export',
    ] as $allowedRoute) {
        $this->actingAs($manager)->get($allowedRoute)->assertSuccessful();
    }

    // Ditolak dari seluruh pengaturan teknis & sistem sensitif
    foreach ([
        '/admin/users',
        '/admin/backups',
        '/admin/activity-log',
        '/admin/settings',
        '/admin/settings/ai',
        '/admin/settings/languages',
        '/admin/templates',
        '/admin/content-types',
        '/admin/rating-criteria',
    ] as $forbiddenRoute) {
        $this->actingAs($manager)->get($forbiddenRoute)->assertForbidden();
    }
});
