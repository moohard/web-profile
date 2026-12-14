<?php

declare(strict_types=1);

use App\Enums\MenuLocation;
use App\Enums\PageMode;
use App\Enums\PostStatus;
use App\Enums\UserRole;
use App\Models\ContentType;
use App\Models\Language;
use App\Models\MediaLibraryItem;
use App\Models\Menu;
use App\Models\MenuItem;
use App\Models\Page;
use App\Models\PageTranslation;
use App\Models\Post;
use App\Models\PostTranslation;
use App\Models\User;
use Database\Seeders\ContentTypeSeeder;
use Database\Seeders\LanguageSeeder;
use Database\Seeders\RolePermissionSeeder;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

beforeEach(function () {
    Storage::fake('public');
    $this->withoutVite();
    $this->seed([
        LanguageSeeder::class,
        RolePermissionSeeder::class,
        ContentTypeSeeder::class,
    ]);
});

it('mengalihkan pengguna belum login ke halaman login dan menolak pengguna tanpa izin access-admin dengan 403', function () {
    $this->get('/admin/search?q=berita')
        ->assertRedirect(route('login'));

    $regularUser = User::factory()->create([
        'email_verified_at' => now(),
    ]);

    $this->actingAs($regularUser)
        ->getJson('/admin/search?q=berita')
        ->assertForbidden();
});

it('mengembalikan grup kosong tanpa query entitas saat panjang kata kunci kurang dari 2 karakter setelah trim', function (string $shortQuery) {
    $admin = User::factory()->create()->assignRole(UserRole::Admin->value);
    $type = ContentType::query()->where('slug', 'berita')->firstOrFail();
    $langId = Language::idFor('id');

    $post = Post::factory()->create([
        'type_id' => $type->id,
        'author_id' => $admin->id,
    ]);
    PostTranslation::factory()->create([
        'post_id' => $post->id,
        'language_id' => $langId,
        'title' => 'Artikel Berita Penting',
        'slug' => 'artikel-berita-penting',
        'status' => PostStatus::Published,
        'published_at' => now()->subMinute(),
    ]);

    DB::enableQueryLog();
    DB::flushQueryLog();

    $response = $this->actingAs($admin)
        ->getJson('/admin/search?q='.urlencode($shortQuery));

    $queries = collect(DB::getQueryLog())
        ->pluck('query')
        ->filter(fn (string $sql): bool => str_contains($sql, 'posts')
            || str_contains($sql, 'pages')
            || str_contains($sql, 'media')
            || str_contains($sql, 'menu_items'));

    DB::disableQueryLog();

    $response->assertSuccessful()
        ->assertExactJson(['groups' => []]);

    expect($queries)->toBeEmpty();
})->with([
    'kosong' => [''],
    'satu karakter' => ['a'],
    'satu karakter dengan spasi' => ['  x  '],
]);

it('memotong kata kunci pencarian lebih dari 100 karakter menggunakan mb_substr', function () {
    $admin = User::factory()->create()->assignRole(UserRole::Admin->value);
    $type = ContentType::query()->where('slug', 'berita')->firstOrFail();
    $langId = Language::idFor('id');

    $exactHundred = str_repeat('a', 94).'sidang';
    expect(mb_strlen($exactHundred))->toBe(100);

    $post = Post::factory()->create([
        'type_id' => $type->id,
        'author_id' => $admin->id,
    ]);
    PostTranslation::factory()->create([
        'post_id' => $post->id,
        'language_id' => $langId,
        'title' => 'Pengumuman '.$exactHundred.' Resmi',
        'slug' => 'pengumuman-panjang-resmi',
        'status' => PostStatus::Published,
        'published_at' => now()->subMinute(),
    ]);

    $overHundredQuery = $exactHundred.'_ekor_yang_harus_dipotong';

    $this->actingAs($admin)
        ->getJson('/admin/search?q='.urlencode($overHundredQuery))
        ->assertSuccessful()
        ->assertJsonPath('groups.0.key', 'posts')
        ->assertJsonPath('groups.0.items.0.id', "post:{$post->id}");
});

it('mengembalikan posts, pages, media, dan menus lengkap bagi Admin dan WebsiteManager dengan batas 5 item, mengecualikan sampah, dan menghilangkan grup kosong', function (UserRole $role) {
    $actor = User::factory()->create()->assignRole($role->value);
    $type = ContentType::query()->where('slug', 'berita')->firstOrFail();
    $untranslatedType = ContentType::factory()->create(['slug' => 'edaran']);
    $idLangId = Language::idFor('id');
    $enLangId = Language::idFor('en');

    // Buat 6 post cocok (hanya 5 terbaru yang boleh muncul) + 1 post soft-deleted
    $createdPosts = [];
    for ($i = 1; $i <= 6; $i++) {
        $p = Post::factory()->create([
            'type_id' => $i === 6 ? $untranslatedType->id : $type->id,
            'author_id' => $actor->id,
        ]);
        $p->forceFill(['updated_at' => now()->subMinutes(10 - $i)])->saveQuietly();

        $status = $i === 6
            ? PostStatus::Published
            : ($i === 5 ? PostStatus::Draft : PostStatus::Published);
        $publishedAt = $i === 6
            ? now()->addDay()
            : ($i === 5 ? null : now()->subHour());

        PostTranslation::factory()->create([
            'post_id' => $p->id,
            'language_id' => $idLangId,
            'title' => "Pelayanan Terpadu #{$i}",
            'slug' => "pelayanan-terpadu-{$i}",
            'status' => $status,
            'published_at' => $publishedAt,
        ]);
        $createdPosts[$i] = $p;
    }

    $trashedPost = Post::factory()->create([
        'type_id' => $type->id,
        'author_id' => $actor->id,
    ]);
    PostTranslation::factory()->create([
        'post_id' => $trashedPost->id,
        'language_id' => $idLangId,
        'title' => 'Pelayanan Terpadu Sampah',
        'slug' => 'pelayanan-terpadu-sampah',
        'status' => PostStatus::Published,
    ]);
    $trashedPost->delete();

    // Buat 6 halaman cocok + 1 halaman soft-deleted
    $createdPages = [];
    for ($i = 1; $i <= 6; $i++) {
        $pg = Page::factory()->create();
        $pg->forceFill(['updated_at' => now()->subMinutes(10 - $i)])->saveQuietly();

        PageTranslation::factory()->create([
            'page_id' => $pg->id,
            'language_id' => $idLangId,
            'title' => "Halaman Pelayanan #{$i}",
            'slug' => "halaman-pelayanan-{$i}",
            'status' => $i === 6 ? 'Published' : ($i === 5 ? 'Scheduled' : 'Draft'),
        ]);
        $createdPages[$i] = $pg;
    }

    $trashedPage = Page::factory()->create();
    PageTranslation::factory()->create([
        'page_id' => $trashedPage->id,
        'language_id' => $idLangId,
        'title' => 'Halaman Pelayanan Sampah',
        'slug' => 'halaman-pelayanan-sampah',
        'status' => 'Published',
    ]);
    $trashedPage->delete();

    // Buat 6 media cocok: gambar & PDF, cocok via title MediaLibraryItem, file_name, dan name
    $pdfContent = "%PDF-1.4\n1 0 obj << /Type /Catalog >> endobj\n%%EOF";

    for ($i = 1; $i <= 4; $i++) {
        $item = MediaLibraryItem::factory()->create([
            'uploaded_by' => $actor->id,
            'title' => null,
        ]);
        $item->addMedia(UploadedFile::fake()->image("arsip-pelayanan-{$i}.jpg", 200, 200))
            ->toMediaCollection('library');
    }

    $titledImageContainer = MediaLibraryItem::factory()->create([
        'uploaded_by' => $actor->id,
        'title' => 'Foto Ruang Pelayanan Utama',
    ]);
    $titledImageMedia = $titledImageContainer
        ->addMedia(UploadedFile::fake()->image('ruang-ptsp.jpg', 300, 200))
        ->toMediaCollection('library');

    $pdfContainer = MediaLibraryItem::factory()->create([
        'uploaded_by' => $actor->id,
        'title' => '',
    ]);
    $pdfMedia = $pdfContainer
        ->addMedia(UploadedFile::fake()->createWithContent('maklumat-pelayanan.pdf', $pdfContent))
        ->toMediaCollection('documents');

    // Buat 6 menu item cocok (via label translation maupun nama menu)
    $headerMenu = Menu::factory()->create([
        'name' => 'Navigasi Utama',
        'location' => MenuLocation::Header,
    ]);
    $headerMenuItem = MenuItem::factory()->create([
        'menu_id' => $headerMenu->id,
        'sort_order' => 1,
    ]);
    $headerMenuItem->translations()->create([
        'language_id' => $idLangId,
        'label' => 'Standar Pelayanan',
    ]);

    $footerMenu = Menu::factory()->create([
        'name' => 'Tautan Pelayanan Footer',
        'location' => MenuLocation::Footer,
    ]);
    for ($i = 1; $i <= 5; $i++) {
        $mi = MenuItem::factory()->create([
            'menu_id' => $footerMenu->id,
            'sort_order' => $i + 1,
        ]);
        $mi->translations()->create([
            'language_id' => $i === 1 ? $enLangId : $idLangId,
            'label' => "Tautan Cepat #{$i}",
        ]);
    }

    $response = $this->actingAs($actor)
        ->getJson('/admin/search?q=pelayanan')
        ->assertSuccessful();

    $groups = collect($response->json('groups'))->keyBy('key');

    expect($groups->keys()->all())->toBe(['posts', 'pages', 'media', 'menus']);

    // Verifikasi posts: maks 5, terurut updated_at DESC, tanpa sampah, format field tepat
    $postsGroup = $groups->get('posts');
    expect($postsGroup['label'])->toBe('Konten')
        ->and($postsGroup['items'])->toHaveCount(5)
        ->and($postsGroup['items'][0])->toBe([
            'id' => "post:{$createdPosts[6]->id}",
            'title' => 'Pelayanan Terpadu #6',
            'subtitle' => 'Edaran',
            'badge' => 'Terjadwal',
            'href' => "/admin/posts/{$createdPosts[6]->id}/edit",
        ])
        ->and($postsGroup['items'][1])->toBe([
            'id' => "post:{$createdPosts[5]->id}",
            'title' => 'Pelayanan Terpadu #5',
            'subtitle' => 'Berita',
            'badge' => 'Draf',
            'href' => "/admin/posts/{$createdPosts[5]->id}/edit",
        ])
        ->and($postsGroup['items'][2]['badge'])->toBe('Terbit');

    $returnedPostIds = collect($postsGroup['items'])->pluck('id')->all();
    expect($returnedPostIds)->not->toContain("post:{$trashedPost->id}")
        ->and($returnedPostIds)->not->toContain("post:{$createdPosts[1]->id}");

    // Verifikasi pages: maks 5, tanpa sampah, format field tepat
    $pagesGroup = $groups->get('pages');
    expect($pagesGroup['label'])->toBe('Halaman')
        ->and($pagesGroup['items'])->toHaveCount(5)
        ->and($pagesGroup['items'][0])->toBe([
            'id' => "page:{$createdPages[6]->id}",
            'title' => 'Halaman Pelayanan #6',
            'subtitle' => 'Halaman Statis',
            'badge' => 'Terbit',
            'href' => "/admin/pages/{$createdPages[6]->id}/edit",
        ])
        ->and($pagesGroup['items'][1]['badge'])->toBe('Terjadwal')
        ->and($pagesGroup['items'][2]['badge'])->toBe('Draf');

    $returnedPageIds = collect($pagesGroup['items'])->pluck('id')->all();
    expect($returnedPageIds)->not->toContain("page:{$trashedPage->id}");

    // Verifikasi media: maks 5, mendukung PDF & Gambar, fallback title ke file_name, href relatif
    $mediaGroup = $groups->get('media');
    expect($mediaGroup['label'])->toBe('Pustaka Media')
        ->and($mediaGroup['items'])->toHaveCount(5)
        ->and($mediaGroup['items'][0])->toBe([
            'id' => "media:{$pdfMedia->id}",
            'title' => 'maklumat-pelayanan.pdf',
            'subtitle' => 'maklumat-pelayanan.pdf',
            'badge' => 'PDF',
            'href' => route('admin.media.index', ['search' => 'maklumat-pelayanan.pdf'], false),
        ])
        ->and($mediaGroup['items'][1])->toBe([
            'id' => "media:{$titledImageMedia->id}",
            'title' => 'Foto Ruang Pelayanan Utama',
            'subtitle' => 'ruang-ptsp.jpg',
            'badge' => 'Gambar',
            'href' => route('admin.media.index', ['search' => 'ruang-ptsp.jpg'], false),
        ]);

    // Verifikasi menus: maks 5, cocok via label maupun menu.name, fallback bahasa, badge Header/Footer
    $menusGroup = $groups->get('menus');
    expect($menusGroup['label'])->toBe('Navigasi Menu')
        ->and($menusGroup['items'])->toHaveCount(5)
        ->and($menusGroup['items'][0])->toBe([
            'id' => "menu-item:{$headerMenuItem->id}",
            'title' => 'Standar Pelayanan',
            'subtitle' => 'Navigasi Utama',
            'badge' => 'Menu Header',
            'href' => '/admin/menus',
        ])
        ->and($menusGroup['items'][1]['title'])->toBe('Tautan Cepat #1')
        ->and($menusGroup['items'][1]['subtitle'])->toBe('Tautan Pelayanan Footer')
        ->and($menusGroup['items'][1]['badge'])->toBe('Menu Footer')
        ->and($menusGroup['items'][1]['href'])->toBe('/admin/menus');

    // Verifikasi grup kosong dihilangkan ketika hanya media (via media.name) yang cocok
    $namedContainer = MediaLibraryItem::factory()->create([
        'uploaded_by' => $actor->id,
        'title' => null,
    ]);
    $namedMedia = $namedContainer
        ->addMedia(UploadedFile::fake()->image('berkas-umum.jpg', 100, 100))
        ->usingName('spanduk-eksklusif-unik')
        ->toMediaCollection('library');

    $onlyMediaResponse = $this->actingAs($actor)
        ->getJson('/admin/search?q=spanduk-eksklusif')
        ->assertSuccessful();

    expect($onlyMediaResponse->json('groups'))->toHaveCount(1)
        ->and($onlyMediaResponse->json('groups.0.key'))->toBe('media')
        ->and($onlyMediaResponse->json('groups.0.items.0.id'))->toBe("media:{$namedMedia->id}");
})->with([
    'SuperAdmin (Admin)' => [UserRole::Admin],
    'WebsiteManager' => [UserRole::WebsiteManager],
]);

it('jatuh kembali ke terjemahan bahasa lain yang cocok ketika terjemahan bahasa aktif tidak tersedia', function () {
    $admin = User::factory()->create()->assignRole(UserRole::Admin->value);
    $type = ContentType::query()->where('slug', 'berita')->firstOrFail();
    $enLangId = Language::idFor('en');

    app()->setLocale('id');

    $post = Post::factory()->create([
        'type_id' => $type->id,
        'author_id' => $admin->id,
    ]);
    PostTranslation::factory()->create([
        'post_id' => $post->id,
        'language_id' => $enLangId,
        'title' => 'International Judicial Cooperation',
        'slug' => 'international-judicial-cooperation',
        'status' => PostStatus::Published,
        'published_at' => now()->subMinute(),
    ]);

    $page = Page::factory()->create();
    PageTranslation::factory()->create([
        'page_id' => $page->id,
        'language_id' => $enLangId,
        'title' => 'Judicial Overview Page',
        'slug' => 'judicial-overview-page',
        'status' => 'Published',
    ]);

    $response = $this->actingAs($admin)
        ->getJson('/admin/search?q=Judicial')
        ->assertSuccessful();

    $groups = collect($response->json('groups'))->keyBy('key');
    expect($groups->get('posts')['items'][0]['title'])->toBe('International Judicial Cooperation')
        ->and($groups->get('pages')['items'][0]['title'])->toBe('Judicial Overview Page');
});

it('mengembalikan posts, pages, dan media untuk Editor tetapi tidak pernah mengembalikan menus', function () {
    $editor = User::factory()->create()->assignRole(UserRole::Editor->value);
    $otherUser = User::factory()->create()->assignRole(UserRole::Author->value);
    $type = ContentType::query()->where('slug', 'berita')->firstOrFail();
    $langId = Language::idFor('id');

    $post = Post::factory()->create([
        'type_id' => $type->id,
        'author_id' => $otherUser->id,
    ]);
    PostTranslation::factory()->create([
        'post_id' => $post->id,
        'language_id' => $langId,
        'title' => 'Agenda Sidang Keliling',
        'slug' => 'agenda-sidang-keliling',
        'status' => PostStatus::Published,
        'published_at' => now()->subMinute(),
    ]);

    $page = Page::factory()->create();
    PageTranslation::factory()->create([
        'page_id' => $page->id,
        'language_id' => $langId,
        'title' => 'Panduan Sidang Keliling',
        'slug' => 'panduan-sidang-keliling',
        'status' => 'Published',
    ]);

    $mediaContainer = MediaLibraryItem::factory()->create([
        'uploaded_by' => $otherUser->id,
        'title' => 'Dokumentasi Sidang Keliling',
    ]);
    $mediaContainer->addMedia(UploadedFile::fake()->image('sidang.jpg', 200, 200))
        ->toMediaCollection('library');

    $menu = Menu::factory()->create([
        'name' => 'Menu Sidang',
        'location' => MenuLocation::Header,
    ]);
    $menuItem = MenuItem::factory()->create(['menu_id' => $menu->id]);
    $menuItem->translations()->create([
        'language_id' => $langId,
        'label' => 'Jadwal Sidang Keliling',
    ]);

    $response = $this->actingAs($editor)
        ->getJson('/admin/search?q=Sidang')
        ->assertSuccessful();

    $keys = collect($response->json('groups'))->pluck('key')->all();
    expect($keys)->toBe(['posts', 'pages', 'media'])
        ->and($keys)->not->toContain('menus');
});

it('membatasi Author hanya pada post miliknya sendiri dan media miliknya sendiri serta tidak pernah mengembalikan pages atau menus', function () {
    $author = User::factory()->create()->assignRole(UserRole::Author->value);
    $otherAuthor = User::factory()->create()->assignRole(UserRole::Author->value);
    $type = ContentType::query()->where('slug', 'berita')->firstOrFail();
    $langId = Language::idFor('id');

    $ownPost = Post::factory()->create([
        'type_id' => $type->id,
        'author_id' => $author->id,
    ]);
    PostTranslation::factory()->create([
        'post_id' => $ownPost->id,
        'language_id' => $langId,
        'title' => 'Laporan Mediasi Milik Sendiri',
        'slug' => 'laporan-mediasi-milik-sendiri',
        'status' => PostStatus::Draft,
    ]);
    $ownPostMedia = $ownPost
        ->addMedia(UploadedFile::fake()->image('mediasi-post-sendiri.jpg', 200, 200))
        ->toMediaCollection('featured');

    $trashedOwnPost = Post::factory()->create([
        'type_id' => $type->id,
        'author_id' => $author->id,
    ]);
    PostTranslation::factory()->create([
        'post_id' => $trashedOwnPost->id,
        'language_id' => $langId,
        'title' => 'Laporan Mediasi Di Sampah',
        'slug' => 'laporan-mediasi-di-sampah',
        'status' => PostStatus::Draft,
    ]);
    $trashedOwnPostMedia = $trashedOwnPost
        ->addMedia(UploadedFile::fake()->image('mediasi-post-sampah-sendiri.jpg', 200, 200))
        ->toMediaCollection('featured');
    $trashedOwnPost->delete();

    $otherPost = Post::factory()->create([
        'type_id' => $type->id,
        'author_id' => $otherAuthor->id,
    ]);
    PostTranslation::factory()->create([
        'post_id' => $otherPost->id,
        'language_id' => $langId,
        'title' => 'Laporan Mediasi Penulis Lain',
        'slug' => 'laporan-mediasi-penulis-lain',
        'status' => PostStatus::Published,
    ]);
    $otherPost->addMedia(UploadedFile::fake()->image('mediasi-post-orang-lain.jpg', 200, 200))
        ->toMediaCollection('featured');

    $ownLibraryItem = MediaLibraryItem::factory()->create([
        'uploaded_by' => $author->id,
        'title' => 'Infografis Mediasi Author',
    ]);
    $ownLibraryMedia = $ownLibraryItem
        ->addMedia(UploadedFile::fake()->image('infografis-author.jpg', 200, 200))
        ->toMediaCollection('library');

    $otherLibraryItem = MediaLibraryItem::factory()->create([
        'uploaded_by' => $otherAuthor->id,
        'title' => 'Infografis Mediasi Rahasia',
    ]);
    $otherLibraryItem->addMedia(UploadedFile::fake()->image('mediasi-rahasia.jpg', 200, 200))
        ->toMediaCollection('library');

    $page = Page::factory()->create();
    PageTranslation::factory()->create([
        'page_id' => $page->id,
        'language_id' => $langId,
        'title' => 'Halaman Prosedur Mediasi',
        'slug' => 'halaman-prosedur-mediasi',
        'status' => 'Published',
    ]);
    $page->addMedia(UploadedFile::fake()->image('mediasi-hero-page.jpg', 200, 200))
        ->toMediaCollection('hero_image');

    $menu = Menu::factory()->create([
        'name' => 'Menu Utama',
        'location' => MenuLocation::Header,
    ]);
    $menuItem = MenuItem::factory()->create(['menu_id' => $menu->id]);
    $menuItem->translations()->create([
        'language_id' => $langId,
        'label' => 'Layanan Mediasi',
    ]);

    $response = $this->actingAs($author)
        ->getJson('/admin/search?q=mediasi')
        ->assertSuccessful();

    $groups = collect($response->json('groups'))->keyBy('key');

    expect($groups->keys()->all())->toBe(['posts', 'media'])
        ->and(collect($groups->get('posts')['items'])->pluck('id')->all())->toBe([
            "post:{$ownPost->id}",
        ])
        ->and(collect($groups->get('media')['items'])->pluck('id')->all())->toBe([
            "media:{$ownLibraryMedia->id}",
            "media:{$trashedOwnPostMedia->id}",
            "media:{$ownPostMedia->id}",
        ]);
});

it('memperlakukan karakter wildcard %, _, dan \\ secara literal melalui SqlLike::contains()', function () {
    $admin = User::factory()->create()->assignRole(UserRole::Admin->value);
    $type = ContentType::query()->where('slug', 'berita')->firstOrFail();
    $langId = Language::idFor('id');

    $exactPercentPost = Post::factory()->create([
        'type_id' => $type->id,
        'author_id' => $admin->id,
    ]);
    PostTranslation::factory()->create([
        'post_id' => $exactPercentPost->id,
        'language_id' => $langId,
        'title' => 'Capaian Kinerja 100% Tuntas',
        'slug' => 'capaian-kinerja-100-persen',
        'status' => PostStatus::Published,
    ]);

    $falsePositivePercentPost = Post::factory()->create([
        'type_id' => $type->id,
        'author_id' => $admin->id,
    ]);
    PostTranslation::factory()->create([
        'post_id' => $falsePositivePercentPost->id,
        'language_id' => $langId,
        'title' => 'Capaian Kinerja 1000 Perkara',
        'slug' => 'capaian-kinerja-1000-perkara',
        'status' => PostStatus::Published,
    ]);

    $percentResponse = $this->actingAs($admin)
        ->getJson('/admin/search?q='.urlencode('100%'))
        ->assertSuccessful();

    $percentPostIds = collect($percentResponse->json('groups'))
        ->firstWhere('key', 'posts')['items'] ?? [];
    expect(collect($percentPostIds)->pluck('id')->all())
        ->toBe(["post:{$exactPercentPost->id}"]);

    $exactUnderscorePage = Page::factory()->create();
    PageTranslation::factory()->create([
        'page_id' => $exactUnderscorePage->id,
        'language_id' => $langId,
        'title' => 'Arsip laporan_tahunan 2026',
        'slug' => 'arsip-laporan-tahunan-2026',
        'status' => 'Published',
    ]);

    $falsePositiveUnderscorePage = Page::factory()->create();
    PageTranslation::factory()->create([
        'page_id' => $falsePositiveUnderscorePage->id,
        'language_id' => $langId,
        'title' => 'Arsip laporantahunan dan laporanXtahunan',
        'slug' => 'arsip-laporantahunan',
        'status' => 'Published',
    ]);

    $underscoreResponse = $this->actingAs($admin)
        ->getJson('/admin/search?q='.urlencode('laporan_tahunan'))
        ->assertSuccessful();

    $underscorePageIds = collect($underscoreResponse->json('groups'))
        ->firstWhere('key', 'pages')['items'] ?? [];
    expect(collect($underscorePageIds)->pluck('id')->all())
        ->toBe(["page:{$exactUnderscorePage->id}"]);

    $exactBackslashPost = Post::factory()->create([
        'type_id' => $type->id,
        'author_id' => $admin->id,
    ]);
    PostTranslation::factory()->create([
        'post_id' => $exactBackslashPost->id,
        'language_id' => $langId,
        'title' => 'Folder arsip\\2026',
        'slug' => 'folder-arsip-2026',
        'status' => PostStatus::Published,
    ]);

    $falsePositiveBackslashPost = Post::factory()->create([
        'type_id' => $type->id,
        'author_id' => $admin->id,
    ]);
    PostTranslation::factory()->create([
        'post_id' => $falsePositiveBackslashPost->id,
        'language_id' => $langId,
        'title' => 'Folder arsip2026',
        'slug' => 'folder-arsip2026',
        'status' => PostStatus::Published,
    ]);

    foreach (['arsip\\', 'arsip\\2026'] as $backslashQuery) {
        $backslashResponse = $this->actingAs($admin)
            ->getJson('/admin/search?q='.urlencode($backslashQuery))
            ->assertSuccessful();

        $backslashPostIds = collect($backslashResponse->json('groups'))
            ->firstWhere('key', 'posts')['items'] ?? [];
        expect(collect($backslashPostIds)->pluck('id')->all())
            ->toBe(["post:{$exactBackslashPost->id}"]);
    }
});

it('membatasi kolom eager load posts dan pages agar tidak memuat kolom TOAST body atau content namun tetap meresolusi judul terjemahan dengan benar', function () {
    $admin = User::factory()->create()->assignRole(UserRole::Admin->value);
    $type = ContentType::query()->where('slug', 'berita')->firstOrFail();
    $idLangId = Language::idFor('id');
    $enLangId = Language::idFor('en');

    app()->setLocale('id');

    $post = Post::factory()->create([
        'type_id' => $type->id,
        'author_id' => $admin->id,
    ]);
    PostTranslation::factory()->create([
        'post_id' => $post->id,
        'language_id' => $idLangId,
        'title' => 'Pengantar Umum Pengadilan',
        'slug' => 'pengantar-umum-pengadilan',
        'body' => str_repeat('<p>Konten body panjang sekali.</p>', 100),
        'meta_title' => 'Meta Judul Pengantar',
        'meta_description' => 'Meta deskripsi panjang untuk pengujian TOAST.',
        'status' => PostStatus::Published,
        'published_at' => now()->subMinute(),
    ]);
    PostTranslation::factory()->create([
        'post_id' => $post->id,
        'language_id' => $enLangId,
        'title' => 'Digital Courtroom Blueprint',
        'slug' => 'digital-courtroom-blueprint',
        'body' => str_repeat('<p>Large English body payload.</p>', 100),
        'meta_title' => 'Blueprint Meta Title',
        'meta_description' => 'Blueprint meta description.',
        'status' => PostStatus::Draft,
        'published_at' => null,
    ]);

    $page = Page::factory()->create([
        'mode' => PageMode::Template,
    ]);
    PageTranslation::factory()->create([
        'page_id' => $page->id,
        'language_id' => $idLangId,
        'title' => 'Profil Singkat Satker',
        'slug' => 'profil-singkat-satker',
        'content' => ['blocks' => [['type' => 'paragraph', 'html' => str_repeat('Isi halaman besar. ', 100)]]],
        'hero_heading' => 'Hero Profil',
        'meta_title' => 'Meta Halaman',
        'meta_description' => 'Deskripsi meta halaman.',
        'status' => 'Published',
    ]);
    PageTranslation::factory()->create([
        'page_id' => $page->id,
        'language_id' => $enLangId,
        'title' => 'Courtroom Blueprint Overview',
        'slug' => 'courtroom-blueprint-overview',
        'content' => ['blocks' => [['type' => 'paragraph', 'html' => str_repeat('Large JSONB content. ', 100)]]],
        'hero_heading' => 'Blueprint Hero',
        'meta_title' => 'Blueprint Page Meta',
        'meta_description' => 'Blueprint page meta description.',
        'status' => 'Scheduled',
    ]);

    DB::enableQueryLog();
    DB::flushQueryLog();

    $response = $this->actingAs($admin)
        ->getJson('/admin/search?q=Blueprint')
        ->assertSuccessful();

    $normalizedQueries = collect(DB::getQueryLog())
        ->map(fn (array $entry): string => str_replace(['`', '"'], '', strtolower((string) $entry['query'])))
        ->values();

    DB::disableQueryLog();

    $postsParentQuery = $normalizedQueries->first(
        fn (string $sql): bool => str_starts_with($sql, 'select ') && str_contains($sql, ' from posts where '),
    );
    expect($postsParentQuery)->not->toBeNull()
        ->and(Str::before($postsParentQuery ?? '', ' from '))->toBe('select id, type_id, author_id, updated_at');

    $postTranslationsEagerQuery = $normalizedQueries->first(
        fn (string $sql): bool => str_contains($sql, ' from post_translations where post_translations.post_id in '),
    );
    expect($postTranslationsEagerQuery)->not->toBeNull()
        ->and(Str::before($postTranslationsEagerQuery ?? '', ' from '))->toBe('select id, post_id, language_id, title, slug, status, published_at')
        ->and($postTranslationsEagerQuery)->not->toContain('body')
        ->and($postTranslationsEagerQuery)->not->toContain('meta_title')
        ->and($postTranslationsEagerQuery)->not->toContain('meta_description');

    $contentTypesEagerQuery = $normalizedQueries->first(
        fn (string $sql): bool => str_contains($sql, ' from content_types where content_types.id in '),
    );
    expect($contentTypesEagerQuery)->not->toBeNull()
        ->and(Str::before($contentTypesEagerQuery ?? '', ' from '))->toBe('select id, slug');

    $contentTypeTranslationsEagerQuery = $normalizedQueries->last(
        fn (string $sql): bool => str_contains($sql, ' from content_type_translations where content_type_translations.content_type_id in '),
    );
    expect($contentTypeTranslationsEagerQuery)->not->toBeNull()
        ->and(Str::before($contentTypeTranslationsEagerQuery ?? '', ' from '))->toBe('select id, content_type_id, language_id, name')
        ->and($contentTypeTranslationsEagerQuery)->not->toContain('description');

    $pagesParentQuery = $normalizedQueries->first(
        fn (string $sql): bool => str_starts_with($sql, 'select ') && str_contains($sql, ' from pages where '),
    );
    expect($pagesParentQuery)->not->toBeNull()
        ->and(Str::before($pagesParentQuery ?? '', ' from '))->toBe('select id, mode, updated_at');

    $pageTranslationsEagerQuery = $normalizedQueries->first(
        fn (string $sql): bool => str_contains($sql, ' from page_translations where page_translations.page_id in '),
    );
    expect($pageTranslationsEagerQuery)->not->toBeNull()
        ->and(Str::before($pageTranslationsEagerQuery ?? '', ' from '))->toBe('select id, page_id, language_id, title, slug, status')
        ->and($pageTranslationsEagerQuery)->not->toContain('content')
        ->and($pageTranslationsEagerQuery)->not->toContain('hero_heading')
        ->and($pageTranslationsEagerQuery)->not->toContain('meta_title')
        ->and($pageTranslationsEagerQuery)->not->toContain('meta_description');

    $groups = collect($response->json('groups'))->keyBy('key');
    expect($groups->get('posts')['items'][0])->toBe([
        'id' => "post:{$post->id}",
        'title' => 'Digital Courtroom Blueprint',
        'subtitle' => 'Berita',
        'badge' => 'Draf',
        'href' => "/admin/posts/{$post->id}/edit",
    ])->and($groups->get('pages')['items'][0])->toBe([
        'id' => "page:{$page->id}",
        'title' => 'Courtroom Blueprint Overview',
        'subtitle' => 'Halaman Statis',
        'badge' => 'Terjadwal',
        'href' => "/admin/pages/{$page->id}/edit",
    ]);
});

it('mengarahkan halaman PageMode::Code ke daftar halaman berfilter search bagi peran tanpa gate use-page-code-mode namun tetap ke edit bagi SuperAdmin dan halaman visual', function () {
    $superAdmin = User::factory()->create()->assignRole(UserRole::Admin->value);
    $websiteManager = User::factory()->create()->assignRole(UserRole::WebsiteManager->value);
    $editor = User::factory()->create()->assignRole(UserRole::Editor->value);
    $langId = Language::idFor('id');

    $codePage = Page::factory()->create([
        'mode' => PageMode::Code,
    ]);
    PageTranslation::factory()->create([
        'page_id' => $codePage->id,
        'language_id' => $langId,
        'title' => 'Tata Letak Kode Integritas',
        'slug' => 'tata-letak-kode-integritas',
        'status' => 'Published',
    ]);
    $codePage->forceFill(['updated_at' => now()])->saveQuietly();

    $visualPage = Page::factory()->create([
        'mode' => PageMode::Template,
    ]);
    PageTranslation::factory()->create([
        'page_id' => $visualPage->id,
        'language_id' => $langId,
        'title' => 'Panduan Visual Integritas',
        'slug' => 'panduan-visual-integritas',
        'status' => 'Published',
    ]);
    $visualPage->forceFill(['updated_at' => now()->subMinute()])->saveQuietly();

    $adminResponse = $this->actingAs($superAdmin)
        ->getJson('/admin/search?q=Integritas')
        ->assertSuccessful();

    $adminPageItems = collect($adminResponse->json('groups'))
        ->firstWhere('key', 'pages')['items'] ?? [];
    expect(collect($adminPageItems)->keyBy('id')->map(fn (array $item): string => $item['href'])->all())->toBe([
        "page:{$codePage->id}" => route('admin.pages.edit', $codePage->id, false),
        "page:{$visualPage->id}" => route('admin.pages.edit', $visualPage->id, false),
    ]);

    foreach ([$websiteManager, $editor] as $nonCodeActor) {
        $actorResponse = $this->actingAs($nonCodeActor)
            ->getJson('/admin/search?q=Integritas')
            ->assertSuccessful();

        $actorPageItems = collect($actorResponse->json('groups'))
            ->firstWhere('key', 'pages')['items'] ?? [];
        expect(collect($actorPageItems)->keyBy('id')->map(fn (array $item): string => $item['href'])->all())->toBe([
            "page:{$codePage->id}" => route('admin.pages.index', ['search' => 'Tata Letak Kode Integritas'], false),
            "page:{$visualPage->id}" => route('admin.pages.edit', $visualPage->id, false),
        ]);
    }
});
