<?php

declare(strict_types=1);

use App\Enums\LinkType;
use App\Enums\PostStatus;
use App\Enums\UserRole;
use App\Models\Category;
use App\Models\ContentType;
use App\Models\Language;
use App\Models\MediaLibraryItem;
use App\Models\Menu;
use App\Models\Post;
use App\Models\User;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\File;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Spatie\MediaLibrary\MediaCollections\Models\Media;

/**
 * Benchmark korpus produksi Joomla bersifat OPT-IN dan HANYA untuk environment
 * pengujian terisolasi (JANGAN dijalankan pada deployment aktif):
 *   1. Target database WAJIB berupa database uji disposable (`APP_ENV=testing`,
 *      mis. container PostgreSQL uji sementara atau SQLite `:memory:`) yang
 *      terpisah dari database sumber Joomla maupun database aplikasi aktif.
 *   2. Sumber MySQL Joomla dibaca menggunakan akun khusus `SELECT`-only lewat
 *      variabel lingkungan eksplisit `JOOMLA_BENCHMARK_DB`, `JOOMLA_BENCHMARK_USER`
 *      (akun `root` dan fallback kredensial `.env` sengaja ditolak),
 *      `JOOMLA_BENCHMARK_PASSWORD`, `JOOMLA_BENCHMARK_HOST`, `JOOMLA_BENCHMARK_PORT`,
 *      ditambah `SET SESSION TRANSACTION READ ONLY` + `START TRANSACTION READ ONLY`.
 *   3. Filesystem media & konversi diarahkan ke direktori sementara unik per-run
 *      di luar `storage/app/public` dan dibersihkan otomatis pada `afterEach`.
 *   4. Tidak pernah mencetak isi artikel/revisi maupun kredensial ke log/output.
 */
beforeEach(function () {
    $this->withoutVite();
});

afterEach(function () {
    if (isset($this->isolatedPublicRoot) && is_string($this->isolatedPublicRoot) && File::isDirectory($this->isolatedPublicRoot)) {
        File::deleteDirectory($this->isolatedPublicRoot);
    }
    Storage::forgetDisk('public');
});

/**
 * Hitung statistik distribusi latensi (p50, p95, max) dari sampel milidetik.
 *
 * @param  list<float>  $samplesMs
 * @return array{count: int, p50_ms: float, p95_ms: float, max_ms: float}
 */
function latencyStats(array $samplesMs): array
{
    if ($samplesMs === []) {
        return ['count' => 0, 'p50_ms' => 0.0, 'p95_ms' => 0.0, 'max_ms' => 0.0];
    }

    sort($samplesMs, SORT_NUMERIC);
    $count = count($samplesMs);
    $p50Idx = (int) floor(($count - 1) * 0.50);
    $p95Idx = (int) ceil(($count - 1) * 0.95);

    return [
        'count' => $count,
        'p50_ms' => round($samplesMs[$p50Idx], 2),
        'p95_ms' => round($samplesMs[$p95Idx], 2),
        'max_ms' => round($samplesMs[$count - 1], 2),
    ];
}

/**
 * Buka koneksi PDO MySQL READ-ONLY ke database Joomla sumber memakai kredensial
 * khusus `SELECT`-only dari environment (tanpa fallback ke `.env` atau `root`).
 */
function openReadOnlyJoomlaPdo(string $dbName): PDO
{
    $host = trim((string) (getenv('JOOMLA_BENCHMARK_HOST') ?: '127.0.0.1'));
    $port = trim((string) (getenv('JOOMLA_BENCHMARK_PORT') ?: '3306'));
    $user = trim((string) (getenv('JOOMLA_BENCHMARK_USER') ?: ''));
    $pass = (string) (getenv('JOOMLA_BENCHMARK_PASSWORD') ?: '');

    if ($user === '' || strtolower($user) === 'root') {
        throw new InvalidArgumentException(
            'Wajib menyediakan JOOMLA_BENCHMARK_USER khusus dengan hak SELECT-only (penggunaan akun root atau fallback kredensial default ditolak).',
        );
    }

    $pdo = new PDO(
        "mysql:host={$host};port={$port};dbname={$dbName};charset=utf8mb4",
        $user,
        $pass,
        [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        ],
    );

    $pdo->exec('SET SESSION TRANSACTION READ ONLY');
    $pdo->exec('START TRANSACTION READ ONLY');

    return $pdo;
}

it('menolak kredensial kosong atau akun root pada koneksi sumber benchmark Joomla', function () {
    $prevUser = getenv('JOOMLA_BENCHMARK_USER');

    try {
        putenv('JOOMLA_BENCHMARK_USER=');
        expect(fn () => openReadOnlyJoomlaPdo('papenaja_web'))
            ->toThrow(InvalidArgumentException::class);

        putenv('JOOMLA_BENCHMARK_USER=root');
        expect(fn () => openReadOnlyJoomlaPdo('papenaja_web'))
            ->toThrow(InvalidArgumentException::class);

        putenv('JOOMLA_BENCHMARK_USER=ROOT');
        expect(fn () => openReadOnlyJoomlaPdo('papenaja_web'))
            ->toThrow(InvalidArgumentException::class);
    } finally {
        if ($prevUser === false) {
            putenv('JOOMLA_BENCHMARK_USER');
        } else {
            putenv("JOOMLA_BENCHMARK_USER={$prevUser}");
        }
    }
});

it('membenchmark CMS menggunakan korpus produksi Joomla nyata (papenaja_web) secara read-only pada database uji', function () {
    $joomlaDb = trim((string) (getenv('JOOMLA_BENCHMARK_DB') ?: ''));

    if ($joomlaDb === '') {
        $this->markTestSkipped(
            'Benchmark korpus produksi Joomla bersifat opt-in: set JOOMLA_BENCHMARK_DB dan akun MySQL SELECT-only JOOMLA_BENCHMARK_USER.',
        );
    }

    abort_if(app()->isProduction() || ! app()->environment('testing'), 403, 'Benchmark hanya boleh dijalankan pada APP_ENV=testing.');

    $targetDbName = (string) DB::connection()->getDatabaseName();
    expect($targetDbName)->not->toBe($joomlaDb, 'Database target uji tidak boleh sama dengan database sumber Joomla.');

    $realPublicRoot = realpath(storage_path('app/public')) ?: storage_path('app/public');
    $this->isolatedPublicRoot = sys_get_temp_dir().'/webprofile-joomla-bench-'.Str::uuid();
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

    $pdo = openReadOnlyJoomlaPdo($joomlaDb);

    $manager = User::factory()->create()->assignRole(UserRole::WebsiteManager->value);
    $langId = Language::idFor('id');
    $newsType = ContentType::query()->where('slug', 'berita')->firstOrFail();
    $now = now();
    $expiredAt = $now->subDays(14);

    // 1. Impor kategori nyata dari ydfui_categories
    $joomlaCategories = $pdo->query(
        "SELECT id, title, alias FROM ydfui_categories WHERE extension = 'com_content' ORDER BY id",
    )->fetchAll();

    $categoryIdMap = [];
    $usedCatSlugs = [];
    foreach ($joomlaCategories as $catRow) {
        $baseSlug = Str::slug((string) ($catRow['alias'] ?: $catRow['title'])) ?: 'kategori';
        $slug = isset($usedCatSlugs[$baseSlug]) ? "{$baseSlug}-{$catRow['id']}" : $baseSlug;
        $usedCatSlugs[$slug] = true;

        $category = Category::query()->create([
            'slug' => substr($slug, 0, 190),
            'sort_order' => (int) $catRow['id'],
        ]);
        $category->translations()->create([
            'language_id' => $langId,
            'name' => substr((string) ($catRow['title'] ?: $slug), 0, 190),
        ]);
        $categoryIdMap[(int) $catRow['id']] = $category->id;
    }

    // 2. Baca seluruh artikel nyata ydfui_content & kumpulkan path gambar/PDF unik
    $articles = $pdo->query(
        'SELECT id, title, alias, introtext, `fulltext`, state, catid, images, metadesc, created, modified FROM ydfui_content ORDER BY id',
    )->fetchAll();

    $distinctPaths = [];
    foreach ($articles as $art) {
        $html = ((string) ($art['introtext'] ?? ''))."\n".((string) ($art['fulltext'] ?? ''));

        if (preg_match_all('/(?:src|href)=["\']([^"\']+\.(?:jpg|jpeg|png|webp|gif|pdf))["\']/i', $html, $m) > 0) {
            foreach ($m[1] as $rawPath) {
                $clean = trim($rawPath);
                if ($clean !== '') {
                    $distinctPaths[$clean] = true;
                }
            }
        }

        $imagesRaw = (string) ($art['images'] ?? '');
        if ($imagesRaw !== '' && $imagesRaw !== '{}') {
            $imgDecoded = json_decode($imagesRaw, true);
            if (is_array($imgDecoded)) {
                foreach (['image_intro', 'image_fulltext'] as $imgKey) {
                    $p = trim((string) ($imgDecoded[$imgKey] ?? ''));
                    if ($p !== '') {
                        $distinctPaths[$p] = true;
                    }
                }
            }
        }
    }

    // 3. Masukkan seluruh media referensi produksi + 300 upload temporary yatim ke pustaka
    $pathKeys = array_keys($distinctPaths);
    $itemRows = [];
    foreach ($pathKeys as $idx => $origPath) {
        $itemRows[] = [
            'uploaded_by' => $manager->id,
            'title' => substr(basename($origPath), 0, 190) ?: "Media #{$idx}",
            'is_temporary' => false,
            'created_at' => $now,
            'updated_at' => $now,
        ];
    }

    $orphanTempTarget = 300;
    for ($i = 1; $i <= $orphanTempTarget; $i++) {
        $itemRows[] = [
            'uploaded_by' => $manager->id,
            'title' => "Orphan Temp Bench #{$i}",
            'is_temporary' => true,
            'created_at' => $expiredAt,
            'updated_at' => $expiredAt,
        ];
    }

    $existingItemMaxId = (int) MediaLibraryItem::query()->max('id');
    foreach (array_chunk($itemRows, 500) as $chunk) {
        DB::table('media_library_items')->insert($chunk);
    }

    $insertedItems = MediaLibraryItem::query()
        ->where('id', '>', $existingItemMaxId)
        ->orderBy('id')
        ->get(['id', 'is_temporary', 'created_at']);

    $existingMediaMaxId = (int) Media::query()->max('id');
    $mediaRows = [];
    foreach ($insertedItems as $idx => $item) {
        $origPath = $pathKeys[$idx] ?? "orphan-temp-{$idx}.jpg";
        $lowerExt = strtolower(pathinfo((string) parse_url($origPath, PHP_URL_PATH), PATHINFO_EXTENSION));
        $isPdf = $lowerExt === 'pdf';
        $safeBase = Str::slug(pathinfo(basename($origPath), PATHINFO_FILENAME)) ?: "media-{$item->id}";
        $ext = in_array($lowerExt, ['jpg', 'jpeg', 'png', 'webp', 'gif', 'pdf'], true) ? $lowerExt : 'jpg';
        $fileName = substr($safeBase, 0, 120).'-'.$item->id.'.'.$ext;

        $mediaRows[] = [
            'model_type' => MediaLibraryItem::class,
            'model_id' => $item->id,
            'uuid' => (string) Str::uuid(),
            'collection_name' => $isPdf ? 'documents' : 'library',
            'name' => substr($safeBase, 0, 120),
            'file_name' => $fileName,
            'mime_type' => $isPdf ? 'application/pdf' : 'image/jpeg',
            'disk' => 'public',
            'conversions_disk' => 'public',
            'size' => 24576,
            'manipulations' => '[]',
            'custom_properties' => json_encode(['alt' => substr(basename($origPath), 0, 180)]) ?: '{}',
            'generated_conversions' => '[]',
            'responsive_images' => '[]',
            'order_column' => 1,
            'created_at' => $item->created_at ?? $now,
            'updated_at' => $item->created_at ?? $now,
        ];
    }

    foreach (array_chunk($mediaRows, 500) as $chunk) {
        DB::table('media')->insert($chunk);
    }

    $insertedMedia = Media::query()
        ->where('id', '>', $existingMediaMaxId)
        ->orderBy('id')
        ->get(['id', 'file_name', 'model_id']);

    $urlRewriteMap = [];
    $sampleReferencedMediaId = null;
    foreach ($pathKeys as $idx => $origPath) {
        $mediaObj = $insertedMedia[$idx] ?? null;
        if ($mediaObj instanceof Media) {
            $cmsPath = "/storage/{$mediaObj->id}/{$mediaObj->file_name}";
            $urlRewriteMap[$origPath] = $cmsPath;
            if ($sampleReferencedMediaId === null) {
                $sampleReferencedMediaId = $mediaObj->id;
            }
        }
    }

    // 4. Masukkan seluruh 2.552 artikel nyata (termasuk 71 artikel di Sampah & body hingga 1,29 MB)
    $existingPostMaxId = (int) Post::withTrashed()->max('id');
    $postRows = [];
    foreach ($articles as $art) {
        $state = (int) $art['state'];
        $postRows[] = [
            'type_id' => $newsType->id,
            'category_id' => $categoryIdMap[(int) $art['catid']] ?? null,
            'author_id' => $manager->id,
            'lock_version' => 0,
            'deleted_at' => $state === -2 ? $now : null,
            'created_at' => $now,
            'updated_at' => $now,
        ];
    }

    foreach (array_chunk($postRows, 500) as $chunk) {
        DB::table('posts')->insert($chunk);
    }

    $insertedPostIds = Post::withTrashed()
        ->where('id', '>', $existingPostMaxId)
        ->orderBy('id')
        ->pluck('id')
        ->map(static fn ($id): int => (int) $id)
        ->all();

    $joomlaToCmsPostId = [];
    $usedPostSlugs = [];
    $translationRows = [];

    foreach ($articles as $idx => $art) {
        $cmsPostId = $insertedPostIds[$idx];
        $joomlaToCmsPostId[(int) $art['id']] = $cmsPostId;

        $rawHtml = ((string) ($art['introtext'] ?? ''))."\n".((string) ($art['fulltext'] ?? ''));
        $rewrittenHtml = $rawHtml !== "\n" ? strtr($rawHtml, $urlRewriteMap) : '<p></p>';

        $baseSlug = Str::slug((string) ($art['alias'] ?: $art['title'])) ?: "artikel-{$cmsPostId}";
        $baseSlug = substr($baseSlug, 0, 180);
        $slug = isset($usedPostSlugs[$baseSlug]) ? "{$baseSlug}-{$cmsPostId}" : $baseSlug;
        $usedPostSlugs[$slug] = true;

        $isPublished = (int) $art['state'] === 1;
        $translationRows[] = [
            'post_id' => $cmsPostId,
            'language_id' => $langId,
            'title' => substr((string) ($art['title'] ?: "Artikel #{$cmsPostId}"), 0, 250),
            'slug' => $slug,
            'body' => $rewrittenHtml,
            'status' => $isPublished ? PostStatus::Published->value : PostStatus::Draft->value,
            'published_at' => $isPublished ? $now : null,
            'meta_title' => null,
            'meta_description' => substr((string) ($art['metadesc'] ?? ''), 0, 155) ?: null,
            'created_at' => $now,
            'updated_at' => $now,
        ];
    }

    // Chunk kecil (100) karena ada body artikel produksi berukuran >1 MB
    foreach (array_chunk($translationRows, 100) as $chunk) {
        DB::table('post_translations')->insert($chunk);
    }
    unset($translationRows);

    // 5. Masukkan seluruh 4.790 riwayat revisi artikel nyata dari ydfui_ucm_history (ucm_type_id = 1)
    $historyStmt = $pdo->query(
        'SELECT ucm_item_id, version_data FROM ydfui_ucm_history WHERE ucm_type_id = 1 ORDER BY version_id',
    );
    $revisionBatch = [];
    $importedRevisions = 0;

    while ($rev = $historyStmt->fetch()) {
        $targetPostId = $joomlaToCmsPostId[(int) $rev['ucm_item_id']] ?? null;
        if ($targetPostId === null) {
            continue;
        }

        $decoded = json_decode((string) ($rev['version_data'] ?? ''), true);
        if (! is_array($decoded)) {
            continue;
        }

        $revBody = ((string) ($decoded['introtext'] ?? ''))."\n".((string) ($decoded['fulltext'] ?? ''));
        $revisionBatch[] = [
            'revisionable_type' => Post::class,
            'revisionable_id' => $targetPostId,
            'language_id' => $langId,
            'user_id' => $manager->id,
            'title' => substr((string) ($decoded['title'] ?? 'Revisi'), 0, 250),
            'body' => $revBody !== "\n" ? strtr($revBody, $urlRewriteMap) : null,
            'payload' => null,
            'created_at' => $now,
        ];
        $importedRevisions++;

        if (count($revisionBatch) >= 100) {
            DB::table('content_revisions')->insert($revisionBatch);
            $revisionBatch = [];
        }
    }

    if ($revisionBatch !== []) {
        DB::table('content_revisions')->insert($revisionBatch);
    }
    unset($revisionBatch);

    // 6. Masukkan item menu nyata dari ydfui_menu
    $joomlaMenus = $pdo->query(
        "SELECT id, title, link FROM ydfui_menu WHERE client_id = 0 AND menutype != 'main' AND id > 1 ORDER BY id",
    )->fetchAll();
    $headerMenu = Menu::query()->first();
    $importedMenuCount = 0;
    if ($headerMenu instanceof Menu) {
        foreach ($joomlaMenus as $idx => $mRow) {
            $mi = $headerMenu->allItems()->create([
                'parent_id' => null,
                'link_type' => LinkType::Url->value,
                'link_ref' => null,
                'url' => '/'.ltrim(substr((string) ($mRow['link'] ?: 'beranda'), 0, 200), '/'),
                'sort_order' => ($idx + 1) * 10,
            ]);
            $mi->translations()->create([
                'language_id' => $langId,
                'label' => substr((string) ($mRow['title'] ?: "Menu #{$mRow['id']}"), 0, 120),
            ]);
            $importedMenuCount++;
        }
    }

    $pdo->exec('ROLLBACK');

    // === EKSEKUSI BENCHMARK TERUKUR (p50 / p95 / max + query count) ===
    $driver = DB::connection()->getDriverName();

    // A. Pustaka Media (/admin/media) — 12 sampel lintas halaman, filter tipe, dan pencarian
    $mediaIndexSamples = [];
    $mediaIndexQueries = [];
    $mediaIndexUrls = [
        '/admin/media?page=1',
        '/admin/media?page=2',
        '/admin/media?page=5',
        '/admin/media?page=10',
        '/admin/media?page=25',
        '/admin/media?page=50',
        '/admin/media?type=image&page=1',
        '/admin/media?type=image&page=15',
        '/admin/media?type=pdf&page=1',
        '/admin/media?type=pdf&page=5',
        '/admin/media?search=pengadilan',
        '/admin/media?search=laporan&type=pdf',
    ];

    foreach ($mediaIndexUrls as $url) {
        DB::enableQueryLog();
        DB::flushQueryLog();
        $t0 = hrtime(true);
        $this->actingAs($manager)->get($url)->assertSuccessful();
        $mediaIndexSamples[] = (hrtime(true) - $t0) / 1_000_000;
        $mediaIndexQueries[] = count(DB::getQueryLog());
        DB::disableQueryLog();
    }

    // B. MediaPicker JSON (/admin/media/picker) — 12 sampel
    $pickerSamples = [];
    $pickerQueries = [];
    $pickerUrls = [
        '/admin/media/picker?page=1',
        '/admin/media/picker?page=3',
        '/admin/media/picker?page=20',
        '/admin/media/picker?type=image&page=1',
        '/admin/media/picker?type=image&page=10',
        '/admin/media/picker?type=pdf&page=1',
        '/admin/media/picker?type=pdf&page=3',
        '/admin/media/picker?search=sidang',
        '/admin/media/picker?search=putusan',
        '/admin/media/picker?search=maklumat',
        '/admin/media/picker?search=banner&type=image',
        '/admin/media/picker?search=sk&type=pdf',
    ];

    foreach ($pickerUrls as $url) {
        DB::enableQueryLog();
        DB::flushQueryLog();
        $t0 = hrtime(true);
        $this->actingAs($manager)->getJson($url)->assertSuccessful();
        $pickerSamples[] = (hrtime(true) - $t0) / 1_000_000;
        $pickerQueries[] = count(DB::getQueryLog());
        DB::disableQueryLog();
    }

    // C. Daftar Konten (/admin/posts) — 10 sampel lintas pencarian judul, status, kategori, & paginasi
    $postsIndexSamples = [];
    $postsIndexQueries = [];
    $sampleCatId = reset($categoryIdMap) ?: 1;
    $postsUrls = [
        '/admin/posts?page=1',
        '/admin/posts?page=10',
        '/admin/posts?page=50',
        '/admin/posts?type=berita&page=1',
        '/admin/posts?status=Published&page=1',
        '/admin/posts?status=Draft&page=1',
        "/admin/posts?category_id={$sampleCatId}",
        '/admin/posts?search=sidang',
        '/admin/posts?search=pengumuman',
        '/admin/posts?translation=incomplete',
    ];

    foreach ($postsUrls as $url) {
        DB::enableQueryLog();
        DB::flushQueryLog();
        $t0 = hrtime(true);
        $this->actingAs($manager)->get($url)->assertSuccessful();
        $postsIndexSamples[] = (hrtime(true) - $t0) / 1_000_000;
        $postsIndexQueries[] = count(DB::getQueryLog());
        DB::disableQueryLog();
    }

    // D. Simpan Post Baru dengan MediaReferenceGuard di tengah 3.600+ media & 2.552 post
    $quickUpload = $this->actingAs($manager)->postJson('/admin/media/quick-upload', [
        'file' => UploadedFile::fake()->image('bench-quick-save.jpg', 600, 400),
    ])->assertSuccessful();
    $quickMedia = Media::query()->findOrFail((int) $quickUpload->json('data.id'));

    DB::enableQueryLog();
    DB::flushQueryLog();
    $tSave0 = hrtime(true);
    $this->actingAs($manager)->post('/admin/posts', [
        'type_id' => $newsType->id,
        'translations' => [[
            'language_id' => $langId,
            'title' => 'Berita Uji Simpan Pada Korpus Produksi Nyata',
            'body' => '<p><img src="'.$quickMedia->getUrl().'" alt="Bench" /></p>',
            'status' => PostStatus::Published->value,
            'published_at' => $now->toDateTimeString(),
        ]],
    ])->assertSessionHasNoErrors()->assertRedirect();
    $postSaveMs = round((hrtime(true) - $tSave0) / 1_000_000, 2);
    $postSaveQueries = count(DB::getQueryLog());
    DB::disableQueryLog();

    // E. Proteksi Hapus Media yang Direferensikan Artikel Produksi
    expect($sampleReferencedMediaId)->not->toBeNull();
    $tDel0 = hrtime(true);
    $this->actingAs($manager)
        ->delete("/admin/media/{$sampleReferencedMediaId}")
        ->assertSessionHasErrors('media');
    $blockedDeleteMs = round((hrtime(true) - $tDel0) / 1_000_000, 2);

    // F. Dry-run & Eksekusi media:prune-orphans terhadap 300 temporary yatim di tengah 2.552 artikel + 4.790 revisi
    $tDry0 = hrtime(true);
    $this->artisan('media:prune-orphans', ['--days' => 7, '--dry-run' => true])
        ->expectsOutputToContain((string) $orphanTempTarget)
        ->assertSuccessful();
    $pruneDryRunMs = round((hrtime(true) - $tDry0) / 1_000_000, 2);

    $tPrune0 = hrtime(true);
    $this->artisan('media:prune-orphans', ['--days' => 7])
        ->expectsOutputToContain((string) $orphanTempTarget)
        ->assertSuccessful();
    $pruneExecMs = round((hrtime(true) - $tPrune0) / 1_000_000, 2);

    $report = [
        'methodology_note' => 'Ringkasan sampel workload request berbeda pada korpus teks produksi dengan metadata media sintetis di disk uji terisolasi (bukan SLA waktu respons production).',
        'target_driver' => $driver,
        'source_joomla_db' => $joomlaDb,
        'corpus' => [
            'articles_imported' => count($articles),
            'revisions_imported' => $importedRevisions,
            'distinct_referenced_media' => count($pathKeys),
            'orphan_temporary_media' => $orphanTempTarget,
            'categories_imported' => count($categoryIdMap),
            'menu_items_imported' => $importedMenuCount,
        ],
        'admin_media_index' => [
            ...latencyStats($mediaIndexSamples),
            'max_queries' => max($mediaIndexQueries),
        ],
        'admin_media_picker' => [
            ...latencyStats($pickerSamples),
            'max_queries' => max($pickerQueries),
        ],
        'admin_posts_index' => [
            ...latencyStats($postsIndexSamples),
            'max_queries' => max($postsIndexQueries),
        ],
        'post_save_with_media_guard' => [
            'latency_ms' => $postSaveMs,
            'queries' => $postSaveQueries,
        ],
        'blocked_delete_referenced_media_ms' => $blockedDeleteMs,
        'prune_300_orphans_dry_run_ms' => $pruneDryRunMs,
        'prune_300_orphans_exec_ms' => $pruneExecMs,
    ];

    fwrite(STDERR, "\n[JOOMLA PRODUCTION CORPUS BENCHMARK REPORT]\n".json_encode($report, JSON_PRETTY_PRINT)."\n");

    expect(MediaLibraryItem::query()->find($quickMedia->model_id)?->is_temporary)->toBeFalse()
        ->and(Media::query()->whereKey($sampleReferencedMediaId)->exists())->toBeTrue()
        ->and(max($mediaIndexQueries))->toBeLessThanOrEqual(35)
        ->and(max($pickerQueries))->toBeLessThanOrEqual(12)
        ->and($postSaveQueries)->toBeLessThanOrEqual(35);
});
