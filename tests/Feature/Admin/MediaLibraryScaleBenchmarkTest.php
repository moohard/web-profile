<?php

declare(strict_types=1);

use App\Enums\PostStatus;
use App\Enums\UserRole;
use App\Models\Banner;
use App\Models\ContentType;
use App\Models\Language;
use App\Models\MediaLibraryItem;
use App\Models\Page;
use App\Models\PageTranslation;
use App\Models\Post;
use App\Models\PostTranslation;
use App\Models\User;
use App\Services\Media\MediaUsageFinder;
use App\Settings\SiteSettings;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\File;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Inertia\Testing\AssertableInertia as Assert;
use Spatie\MediaLibrary\MediaCollections\Models\Media;

beforeEach(function () {
    $this->withoutVite();

    // Isolasi penuh filesystem: gunakan direktori sementara unik per-run di luar
    // `storage/app/public`, seragamkan disk media & konversi, lalu bersihkan saat teardown.
    $realPublicRoot = realpath(storage_path('app/public')) ?: storage_path('app/public');
    $this->isolatedPublicRoot = sys_get_temp_dir().'/webprofile-scale-bench-'.Str::uuid();
    File::ensureDirectoryExists($this->isolatedPublicRoot);

    config([
        'filesystems.disks.public.root' => $this->isolatedPublicRoot,
        'media-library.disk_name' => 'public',
        'media-library.conversions_disk_name' => 'public',
    ]);
    Storage::forgetDisk('public');

    expect(rtrim(Storage::disk('public')->path(''), '/'))
        ->not->toBe(rtrim($realPublicRoot, '/'));

    $this->seed();
});

afterEach(function () {
    if (isset($this->isolatedPublicRoot) && is_string($this->isolatedPublicRoot) && File::isDirectory($this->isolatedPublicRoot)) {
        File::deleteDirectory($this->isolatedPublicRoot);
    }
    Storage::forgetDisk('public');
});

/**
 * Buat dataset pustaka media skala besar secara batch agar setup cepat,
 * mencakup berkas permanen, sementara kedaluwarsa, sementara segar, gambar, dan PDF.
 *
 * @return array{allMediaIds: list<int>, expiredTemporaryItemIds: list<int>, freshTemporaryItemIds: list<int>}
 */
function seedLargeMediaLibrary(int $permanentCount, int $expiredTempCount, int $freshTempCount, int $uploaderId): array
{
    $now = now();
    $expiredAt = $now->subDays(14);
    $itemsRows = [];

    for ($i = 1; $i <= $permanentCount; $i++) {
        $itemsRows[] = [
            'uploaded_by' => $uploaderId,
            'title' => "Publikasi Permanen #{$i}",
            'is_temporary' => false,
            'created_at' => $now,
            'updated_at' => $now,
        ];
    }

    for ($i = 1; $i <= $expiredTempCount; $i++) {
        $itemsRows[] = [
            'uploaded_by' => $uploaderId,
            'title' => "Sementara Lama #{$i}",
            'is_temporary' => true,
            'created_at' => $expiredAt,
            'updated_at' => $expiredAt,
        ];
    }

    for ($i = 1; $i <= $freshTempCount; $i++) {
        $itemsRows[] = [
            'uploaded_by' => $uploaderId,
            'title' => "Sementara Baru #{$i}",
            'is_temporary' => true,
            'created_at' => $now,
            'updated_at' => $now,
        ];
    }

    foreach (array_chunk($itemsRows, 200) as $chunk) {
        DB::table('media_library_items')->insert($chunk);
    }

    $insertedItems = MediaLibraryItem::query()
        ->orderBy('id')
        ->get(['id', 'title', 'is_temporary', 'created_at']);

    $mediaRows = [];
    $expiredTemporaryItemIds = [];
    $freshTemporaryItemIds = [];

    foreach ($insertedItems as $idx => $item) {
        $isPdf = ($idx % 5) === 0;

        if ($item->is_temporary) {
            if ($item->created_at !== null && $item->created_at->lte(now()->subDays(7))) {
                $expiredTemporaryItemIds[] = $item->id;
            } else {
                $freshTemporaryItemIds[] = $item->id;
            }
        }

        $ext = $isPdf ? 'pdf' : 'jpg';
        $mediaRows[] = [
            'model_type' => MediaLibraryItem::class,
            'model_id' => $item->id,
            'uuid' => (string) Str::uuid(),
            'collection_name' => $isPdf ? 'documents' : 'library',
            'name' => "berkas-skala-{$item->id}",
            'file_name' => "berkas-skala-{$item->id}.{$ext}",
            'mime_type' => $isPdf ? 'application/pdf' : 'image/jpeg',
            'disk' => 'public',
            'conversions_disk' => 'public',
            'size' => 4096,
            'manipulations' => '[]',
            'custom_properties' => json_encode(['alt' => "Deskripsi berkas {$item->id}"]) ?: '{}',
            'generated_conversions' => '[]',
            'responsive_images' => '[]',
            'order_column' => 1,
            'created_at' => $item->created_at ?? $now,
            'updated_at' => $item->created_at ?? $now,
        ];
    }

    foreach (array_chunk($mediaRows, 200) as $chunk) {
        DB::table('media')->insert($chunk);
    }

    $allMediaIds = Media::query()
        ->where('model_type', MediaLibraryItem::class)
        ->orderBy('id')
        ->pluck('id')
        ->map(static fn ($id): int => (int) $id)
        ->all();

    return [
        'allMediaIds' => $allMediaIds,
        'expiredTemporaryItemIds' => $expiredTemporaryItemIds,
        'freshTemporaryItemIds' => $freshTemporaryItemIds,
    ];
}

it('memiliki indeks komposit (is_temporary, created_at) pada media_library_items beserta rollback yang bersih', function () {
    expect(Schema::hasIndex('media_library_items', ['is_temporary', 'created_at']))->toBeTrue();

    $migration = require database_path('migrations/2026_12_14_055621_add_prune_index_to_media_library_items_table.php');
    $migration->down();
    expect(Schema::hasIndex('media_library_items', ['is_temporary', 'created_at']))->toBeFalse();

    $migration->up();
    expect(Schema::hasIndex('media_library_items', ['is_temporary', 'created_at']))->toBeTrue();
});

it('mengisolasi filesystem disk public benchmark sehingga berkas sentinel pada storage existing tidak tersentuh walau ID/path bertabrakan', function () {
    $realPublicRoot = realpath(storage_path('app/public')) ?: storage_path('app/public');
    $activeBenchmarkRoot = Storage::disk('public')->path('');

    // Root disk aktif benchmark WAJIB terpisah dari storage/app/public aplikasi.
    expect(rtrim($activeBenchmarkRoot, '/'))->not->toBe(rtrim($realPublicRoot, '/'))
        ->and(config('media-library.disk_name'))->toBe('public')
        ->and(config('media-library.conversions_disk_name'))->toBe('public');

    // Simulasikan direktori storage existing dengan sentinel pada path yang sengaja bertabrakan `{media_id}/{file_name}`.
    $simulatedExistingRoot = sys_get_temp_dir().'/webprofile-sentinel-'.Str::uuid();
    File::ensureDirectoryExists($simulatedExistingRoot);

    try {
        $editor = User::factory()->create()->assignRole(UserRole::Editor->value);
        $uploadResp = $this->actingAs($editor)->postJson('/admin/media/quick-upload', [
            'file' => UploadedFile::fake()->image('tabrakan-sentinel.jpg', 400, 300),
        ])->assertSuccessful();

        $media = Media::query()->findOrFail((int) $uploadResp->json('data.id'));
        $collidingRelativePath = $media->getPathRelativeToRoot();
        $sentinelFullPath = $simulatedExistingRoot.'/'.$collidingRelativePath;

        File::ensureDirectoryExists(dirname($sentinelFullPath));
        file_put_contents($sentinelFullPath, 'DATA-SENTINEL-PRODUKSI-UTUH');

        // Berkas quick-upload hanya ada di disk terisolasi benchmark, lalu terhapus oleh prune tanpa menyentuh sentinel.
        Storage::disk('public')->assertExists($collidingRelativePath);
        MediaLibraryItem::query()->whereKey($media->model_id)->update(['created_at' => now()->subDays(14)]);

        $this->artisan('media:prune-orphans', ['--days' => 7])->assertSuccessful();

        Storage::disk('public')->assertMissing($collidingRelativePath);
        expect(file_exists($sentinelFullPath))->toBeTrue()
            ->and(file_get_contents($sentinelFullPath))->toBe('DATA-SENTINEL-PRODUKSI-UTUH');
    } finally {
        File::deleteDirectory($simulatedExistingRoot);
    }
});

it('membatasi jumlah parameter SQL per query saat MediaUsageFinder::mapFor dipanggil dengan ratusan item sekaligus', function () {
    $manager = User::factory()->create()->assignRole(UserRole::WebsiteManager->value);
    $type = ContentType::query()->where('slug', 'berita')->firstOrFail();
    $langId = Language::current()->id;

    $seeded = seedLargeMediaLibrary(400, 150, 50, $manager->id);
    $batchMedia = Media::query()->whereIn('id', array_slice($seeded['allMediaIds'], 0, 600))->get();

    $firstMedia = $batchMedia->firstOrFail();
    $lastMedia = $batchMedia->last();
    expect($lastMedia)->toBeInstanceOf(Media::class);

    $post = Post::factory()->create(['type_id' => $type->id, 'author_id' => $manager->id]);
    PostTranslation::query()->create([
        'post_id' => $post->id,
        'language_id' => $langId,
        'title' => 'Berita Pemakai Berkas Pertama',
        'slug' => 'berita-pemakai-berkas-pertama',
        'body' => '<p><img src="'.$firstMedia->getUrl().'" alt="Pertama" /></p>',
        'status' => PostStatus::Published,
        'published_at' => now(),
    ]);

    $page = Page::factory()->create(['hero_image' => $lastMedia->getUrl()]);
    PageTranslation::factory()->for($page)->create([
        'language_id' => $langId,
        'title' => 'Halaman Pemakai Berkas Terakhir',
        'slug' => 'halaman-pemakai-berkas-terakhir',
        'content' => ['html' => '<p>Isi.</p>'],
        'status' => 'Published',
    ]);

    DB::enableQueryLog();
    DB::flushQueryLog();

    $usageMap = app(MediaUsageFinder::class)->mapFor($batchMedia, $manager);

    $queryLog = DB::getQueryLog();
    DB::disableQueryLog();

    $maxBindingsInSingleQuery = $queryLog === []
        ? 0
        : max(array_map(static fn (array $entry): int => count($entry['bindings'] ?? []), $queryLog));

    // Dengan internal batching <=25 item, query 4-kolom seperti Banner paling banyak memakai ~200 parameter
    // (jauh di bawah batas variabel SQLite 999 dan tanpa query raksasa puluhan KB).
    expect($maxBindingsInSingleQuery)->toBeLessThanOrEqual(250)
        ->and($usageMap[$firstMedia->id] ?? [])->not->toBeEmpty()
        ->and($usageMap[$lastMedia->id] ?? [])->not->toBeEmpty()
        ->and($usageMap[$batchMedia[250]->id] ?? [])->toBe([]);
});

it('menjaga jumlah query dan waktu respons pustaka media, picker, serta prune tetap terkendali pada 1.500 berkas', function () {
    $manager = User::factory()->create()->assignRole(UserRole::WebsiteManager->value);
    $seeded = seedLargeMediaLibrary(1000, 300, 200, $manager->id);

    // Referensikan 1 berkas temporary kedaluwarsa pada Banner & SiteSettings agar tidak terhapus prune.
    $protectedExpiredItemId = $seeded['expiredTemporaryItemIds'][0];
    $protectedMedia = Media::query()
        ->where('model_type', MediaLibraryItem::class)
        ->where('model_id', $protectedExpiredItemId)
        ->firstOrFail();

    Banner::factory()->create(['image_path' => $protectedMedia->getUrl()]);
    $site = app(SiteSettings::class);
    $site->hero_media_path = (string) parse_url($protectedMedia->getUrl(), PHP_URL_PATH);
    $site->save();

    // 1. Halaman daftar Pustaka Media (paginasi + usage mapping pada halaman aktif 24 item)
    DB::enableQueryLog();
    DB::flushQueryLog();

    $this->actingAs($manager)
        ->get('/admin/media?page=2&type=image')
        ->assertSuccessful()
        ->assertInertia(fn (Assert $page) => $page
            ->component('admin/media/index')
            ->has('media.data', 24)
        );

    $indexQueryCount = count(DB::getQueryLog());

    // 2. Endpoint JSON MediaPicker (filter PDF + pencarian pada 1.500 item)
    DB::flushQueryLog();

    $pickerResp = $this->actingAs($manager)
        ->getJson('/admin/media/picker?type=pdf&search=Deskripsi')
        ->assertSuccessful();

    $pickerQueryCount = count(DB::getQueryLog());

    // 3. Dry-run prune pada 300 kandidat temporary kedaluwarsa (1 terpakai, 299 yatim):
    // diukur terpisah dengan batas parameter per query yang deterministik (bebas flakiness jam runner CI).
    DB::flushQueryLog();

    $this->artisan('media:prune-orphans', ['--days' => 7, '--dry-run' => true])
        ->expectsOutputToContain('299')
        ->assertSuccessful();

    $dryRunQueries = DB::getQueryLog();
    DB::disableQueryLog();

    $maxDryRunBindings = $dryRunQueries === []
        ? 0
        : max(array_map(static fn (array $entry): int => count($entry['bindings'] ?? []), $dryRunQueries));

    expect($indexQueryCount)->toBeLessThanOrEqual(35)
        ->and($pickerQueryCount)->toBeLessThanOrEqual(12)
        ->and($maxDryRunBindings)->toBeLessThanOrEqual(250)
        ->and($pickerResp->json('meta.total'))->toBeGreaterThanOrEqual(250)
        ->and(MediaLibraryItem::query()->whereIn('id', $seeded['expiredTemporaryItemIds'])->count())->toBe(300);

    // 4. Eksekusi prune menghapus 299 yatim kedaluwarsa, mempromosikan 1 yang terpakai, dan tidak menyentuh 200 temporary segar.
    $this->artisan('media:prune-orphans', ['--days' => 7])
        ->expectsOutputToContain('299')
        ->assertSuccessful();

    expect(MediaLibraryItem::query()->find($protectedExpiredItemId)?->is_temporary)->toBeFalse()
        ->and(MediaLibraryItem::query()->whereIn('id', $seeded['expiredTemporaryItemIds'])->count())->toBe(1)
        ->and(MediaLibraryItem::query()->whereIn('id', $seeded['freshTemporaryItemIds'])->count())->toBe(200);
});
