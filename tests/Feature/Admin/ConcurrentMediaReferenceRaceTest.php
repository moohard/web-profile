<?php

declare(strict_types=1);

use App\Actions\Pages\PermanentlyDeletePage;
use App\Actions\Posts\PermanentlyDeletePost;
use App\Enums\PageMode;
use App\Enums\UserRole;
use App\Models\ContentType;
use App\Models\Language;
use App\Models\MediaLibraryItem;
use App\Models\Page;
use App\Models\PageTranslation;
use App\Models\Post;
use App\Models\SettingTranslation;
use App\Models\User;
use App\Settings\SiteSettings;
use Database\Seeders\RolePermissionSeeder;
use Illuminate\Contracts\Http\Kernel as HttpKernel;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Request;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Concurrency;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\ViewErrorBag;
use Spatie\Activitylog\Models\Activity;
use Spatie\MediaLibrary\MediaCollections\Models\Media;
use Spatie\Permission\Models\Permission;
use Spatie\Permission\Models\Role;
use Spatie\Permission\PermissionRegistrar;

uses(RefreshDatabase::class);

/**
 * Bukti serialisasi koordinasi referensi media (simpan konten vs prune/delete)
 * pada PostgreSQL dengan proses PHP yang benar-benar berjalan serentak.
 *
 * Invarian yang wajib selalu berlaku tanpa memandang siapa pemenang lock:
 *   - Simpan menang  => referensi tersimpan, berkas fisik + baris Media tetap
 *                       ada, item temporary dipromosikan permanen, dan hapus
 *                       manual ditolak karena berkas kini terpakai.
 *   - Hapus menang   => berkas + baris Media terhapus, dan request simpan
 *                       menolak referensi rusak dengan error validasi (tidak
 *                       pernah menyimpan URL media internal yang sudah hilang).
 */
const MEDIA_RACE_CONNECTION = 'media-race-committed';
const MEDIA_RACE_ADVISORY_NS = 20261214;

beforeEach(function () {
    if (DB::connection()->getDriverName() !== 'pgsql') {
        $this->markTestSkipped('Butuh PostgreSQL: row lock nyata (pg_locks) dan request lintas proses — dijalankan job CI "postgres".');
    }

    $this->originalConnection = config('database.default');
    config()->set(
        'database.connections.'.MEDIA_RACE_CONNECTION,
        config('database.connections.'.$this->originalConnection),
    );
    config()->set('database.default', MEDIA_RACE_CONNECTION);

    expect(User::query()->doesntExist())->toBeTrue(
        'Butuh database tes eksklusif: tabel User harus kosong sebelum balapan.',
    );

    $this->activityLogMark = (int) Activity::query()->max('id');
    $this->settingTranslationMark = (int) SettingTranslation::query()->max('id');
    $this->existingRoleIds = Role::query()->pluck('id')->all();
    $this->existingPermissionIds = Permission::query()->pluck('id')->all();

    app()->forgetInstance(SiteSettings::class);
    $site = app(SiteSettings::class);
    $this->initialHeroState = [
        'hero_enabled' => $site->hero_enabled,
        'hero_media_type' => $site->hero_media_type,
        'hero_media_path' => $site->hero_media_path,
        'hero_cta_link' => $site->hero_cta_link,
    ];

    $this->language = Language::query()->create([
        'code' => 'id',
        'name' => 'Bahasa Indonesia',
        'is_default' => true,
        'is_active' => true,
        'sort_order' => 1,
    ]);
    Language::flushCache();

    $this->contentType = ContentType::query()->create(['slug' => 'media-race']);

    (new RolePermissionSeeder)->run();

    $this->manager = User::factory()->create();
    $this->manager->assignRole(UserRole::WebsiteManager->value);

    $this->createdMediaItemIds = [];
    $this->fixturesReady = true;
});

afterEach(function () {
    if (! isset($this->originalConnection)) {
        return;
    }

    try {
        if (! isset($this->fixturesReady)) {
            return;
        }

        if (isset($this->racedPost)) {
            app(PermanentlyDeletePost::class)($this->racedPost);
        }

        if (isset($this->racedPage)) {
            app(PermanentlyDeletePage::class)($this->racedPage);
        }

        app()->forgetInstance(SiteSettings::class);
        $site = app(SiteSettings::class);
        $site->hero_enabled = $this->initialHeroState['hero_enabled'];
        $site->hero_media_type = $this->initialHeroState['hero_media_type'];
        $site->hero_media_path = $this->initialHeroState['hero_media_path'];
        $site->hero_cta_link = $this->initialHeroState['hero_cta_link'];
        $site->save();

        SettingTranslation::query()->where('id', '>', $this->settingTranslationMark)->delete();

        foreach ($this->createdMediaItemIds as $itemId) {
            $item = MediaLibraryItem::query()->find($itemId);

            if ($item instanceof MediaLibraryItem) {
                foreach ($item->media()->get() as $media) {
                    $media->delete();
                }

                $item->delete();
            }
        }

        $this->manager?->roles()->detach();
        $this->manager?->forceDelete();

        Role::query()->whereNotIn('id', $this->existingRoleIds)->delete();
        Permission::query()->whereNotIn('id', $this->existingPermissionIds)->delete();
        app(PermissionRegistrar::class)->forgetCachedPermissions();

        $this->contentType?->forceDelete();
        $this->language?->forceDelete();
        Language::flushCache();

        Activity::query()->where('id', '>', $this->activityLogMark)->delete();

        expect(User::query()->doesntExist())->toBeTrue('fixture ter-commit harus bersih agar tes lain tak tercemar');
    } finally {
        config()->set('database.default', $this->originalConnection);
    }
});

it('simpan post vs prune media sementara terserialisasi pada row lock media tanpa pernah meninggalkan referensi rusak', function () {
    $this->racedPost = Post::factory()->withTranslation('id', $this->language->id, [
        'title' => 'Artikel Awal',
        'body' => '<p>Isi awal.</p>',
    ])->create(['type_id' => $this->contentType->id, 'author_id' => $this->manager->id]);

    $item = MediaLibraryItem::query()->create([
        'uploaded_by' => $this->manager->id,
        'title' => 'Upload Sementara Balapan',
        'is_temporary' => true,
    ]);
    $item->forceFill(['created_at' => now()->subDays(14)])->save();
    $this->createdMediaItemIds[] = $item->id;

    $media = $item->addMedia(UploadedFile::fake()->image('race-post-prune.jpg', 400, 300))
        ->toMediaCollection('library');
    $mediaId = $media->id;
    $mediaUrl = $media->getUrl();
    $relativePath = $media->getPathRelativeToRoot();

    $payload = [
        'lock_version' => 0,
        'type_id' => $this->contentType->id,
        'translations' => [[
            'language_id' => $this->language->id,
            'title' => 'Artikel Pakai Media Sementara',
            'body' => '<p><img src="'.$mediaUrl.'" alt="Balapan" /></p>',
            'status' => 'Draft',
        ]],
    ];

    $keyBase = (int) (crc32("media-race:post-prune:{$mediaId}") % 200000000) * 10;
    $waiterName = "media-race-waiter-{$keyBase}";

    $race = Concurrency::run([
        'gate' => holdMediaLockUntilTwoWait($mediaId, $keyBase, MEDIA_RACE_ADVISORY_NS, $waiterName),
        'writer' => sendHttpAfterMediaGateCloses(
            "/admin/posts/{$this->racedPost->id}",
            'PUT',
            $payload,
            $this->manager->id,
            $keyBase,
            MEDIA_RACE_ADVISORY_NS,
            0,
            $waiterName,
            'translations',
        ),
        'pruner' => runPruneAfterMediaGateCloses($keyBase, MEDIA_RACE_ADVISORY_NS, 1, $waiterName),
    ], timeout: 60);

    expect($race['gate']['maxWaiting'])->toBe(2, 'simpan post dan prune harus berblok pada row lock media yang sama');

    $mediaStillExists = Media::query()->whereKey($mediaId)->exists();
    $postBody = (string) $this->racedPost->fresh()?->translations()->firstOrFail()->body;

    if ($race['writer']['fieldError'] === null) {
        // Simpan menang: referensi tersimpan, berkas tetap utuh, status dipromosikan permanen.
        expect($mediaStillExists)->toBeTrue()
            ->and(Storage::disk('public')->exists($relativePath))->toBeTrue()
            ->and(MediaLibraryItem::query()->find($item->id)?->is_temporary)->toBeFalse()
            ->and($postBody)->toContain($mediaUrl);
    } else {
        // Prune menang: berkas terhapus dan simpan post menolak referensi rusak.
        expect($mediaStillExists)->toBeFalse()
            ->and($postBody)->not->toContain($mediaUrl);
    }
});

it('simpan post vs prune batch multi-kandidat (>=3 item temporary pada chunk yang sama) terserialisasi dan menjaga invarian integritas berkas', function () {
    $this->racedPost = Post::factory()->withTranslation('id', $this->language->id, [
        'title' => 'Artikel Awal Batch Prune',
        'body' => '<p>Isi awal batch.</p>',
    ])->create(['type_id' => $this->contentType->id, 'author_id' => $this->manager->id]);

    $createExpiredTemp = function (string $name): array {
        $item = MediaLibraryItem::query()->create([
            'uploaded_by' => $this->manager->id,
            'title' => $name,
            'is_temporary' => true,
        ]);
        $item->forceFill(['created_at' => now()->subDays(14)])->save();
        $this->createdMediaItemIds[] = $item->id;

        $media = $item->addMedia(UploadedFile::fake()->image($name, 400, 300))
            ->toMediaCollection('library');

        return ['item' => $item, 'media' => $media];
    };

    // Tiga kandidat kedaluwarsa dalam chunk 25 yang sama memastikan `pruneBatchIfStillOrphan()` tereksekusi.
    $cand1 = $createExpiredTemp('batch-race-1.jpg');
    $cand2 = $createExpiredTemp('batch-race-target-2.jpg');
    $cand3 = $createExpiredTemp('batch-race-3.jpg');

    $targetMedia = $cand2['media'];
    $targetItem = $cand2['item'];
    $targetMediaId = $targetMedia->id;
    $targetUrl = $targetMedia->getUrl();
    $targetPath = $targetMedia->getPathRelativeToRoot();
    $orphan1Path = $cand1['media']->getPathRelativeToRoot();
    $orphan3Path = $cand3['media']->getPathRelativeToRoot();

    $payload = [
        'lock_version' => 0,
        'type_id' => $this->contentType->id,
        'translations' => [[
            'language_id' => $this->language->id,
            'title' => 'Artikel Pakai Kandidat Tengah Batch',
            'body' => '<p><img src="'.$targetUrl.'" alt="BatchTarget" /></p>',
            'status' => 'Draft',
        ]],
    ];

    $keyBase = (int) (crc32("media-race:batch-prune:{$targetMediaId}") % 200000000) * 10;
    $waiterName = "media-race-waiter-{$keyBase}";

    $race = Concurrency::run([
        'gate' => holdMediaLockUntilTwoWait($targetMediaId, $keyBase, MEDIA_RACE_ADVISORY_NS, $waiterName),
        'writer' => sendHttpAfterMediaGateCloses(
            "/admin/posts/{$this->racedPost->id}",
            'PUT',
            $payload,
            $this->manager->id,
            $keyBase,
            MEDIA_RACE_ADVISORY_NS,
            0,
            $waiterName,
            'translations',
        ),
        'pruner' => runPruneAfterMediaGateCloses($keyBase, MEDIA_RACE_ADVISORY_NS, 1, $waiterName),
    ], timeout: 60);

    expect($race['gate']['maxWaiting'])->toBe(2, 'writer dan batch pruner harus berblok pada row lock media yang sama');

    // Dua kandidat yatim lainnya di chunk yang sama wajib bersih terhapus (metadata + berkas fisik).
    expect(Media::query()->whereKey($cand1['media']->id)->exists())->toBeFalse()
        ->and(Media::query()->whereKey($cand3['media']->id)->exists())->toBeFalse()
        ->and(Storage::disk('public')->exists($orphan1Path))->toBeFalse()
        ->and(Storage::disk('public')->exists($orphan3Path))->toBeFalse();

    $targetStillExists = Media::query()->whereKey($targetMediaId)->exists();
    $postBody = (string) $this->racedPost->fresh()?->translations()->firstOrFail()->body;

    if ($race['writer']['fieldError'] === null) {
        // Simpan menang: berkas kandidat #2 utuh & dipromosikan permanen meskipun #1 dan #3 di batch yang sama dihapus.
        expect($targetStillExists)->toBeTrue()
            ->and(Storage::disk('public')->exists($targetPath))->toBeTrue()
            ->and(MediaLibraryItem::query()->find($targetItem->id)?->is_temporary)->toBeFalse()
            ->and($postBody)->toContain($targetUrl);
    } else {
        // Prune menang: kandidat #2 ikut terhapus dan simpan post menolak referensi rusak.
        expect($targetStillExists)->toBeFalse()
            ->and(Storage::disk('public')->exists($targetPath))->toBeFalse()
            ->and($postBody)->not->toContain($targetUrl);
    }
});

it('prune yang sedang memegang lock media lalu menghapus berkas membuat simpan post yang menunggu menolak referensi rusak', function () {
    $this->racedPost = Post::factory()->withTranslation('id', $this->language->id, [
        'title' => 'Artikel Awal Deterministik',
        'body' => '<p>Isi awal aman.</p>',
    ])->create(['type_id' => $this->contentType->id, 'author_id' => $this->manager->id]);

    $item = MediaLibraryItem::query()->create([
        'uploaded_by' => $this->manager->id,
        'title' => 'Upload Sementara Dihapus Duluan',
        'is_temporary' => true,
    ]);
    $item->forceFill(['created_at' => now()->subDays(14)])->save();
    $this->createdMediaItemIds[] = $item->id;

    $media = $item->addMedia(UploadedFile::fake()->image('race-prune-wins.jpg', 400, 300))
        ->toMediaCollection('library');
    $mediaId = $media->id;
    $itemId = $item->id;
    $mediaUrl = $media->getUrl();

    $payload = [
        'lock_version' => 0,
        'type_id' => $this->contentType->id,
        'translations' => [[
            'language_id' => $this->language->id,
            'title' => 'Artikel Harus Ditolak',
            'body' => '<p><img src="'.$mediaUrl.'" alt="Terhapus" /></p>',
            'status' => 'Draft',
        ]],
    ];

    $keyBase = (int) (crc32("media-race:prune-first:{$mediaId}") % 200000000) * 10;
    $waiterName = "media-race-waiter-{$keyBase}";
    $advisoryNs = MEDIA_RACE_ADVISORY_NS;

    $race = Concurrency::run([
        'deleter' => deleteMediaWhileWriterWaits($mediaId, $itemId, $keyBase, $advisoryNs, $waiterName),
        'writer' => sendHttpAfterMediaGateCloses(
            "/admin/posts/{$this->racedPost->id}",
            'PUT',
            $payload,
            $this->manager->id,
            $keyBase,
            $advisoryNs,
            0,
            $waiterName,
            'translations',
        ),
    ], timeout: 60);

    $postBody = (string) $this->racedPost->fresh()?->translations()->firstOrFail()->body;

    expect($race['deleter']['waiting'])->toBe(1)
        ->and($race['writer']['fieldError'])->not->toBeNull()
        ->and(Media::query()->whereKey($mediaId)->exists())->toBeFalse()
        ->and($postBody)->toBe('<p>Isi awal aman.</p>');
});

it('simpan halaman vs hapus manual media pustaka terserialisasi dan menjamin berkas utuh atau simpan ditolak', function () {
    $this->racedPage = Page::factory()->create([
        'mode' => PageMode::Template,
        'template_key' => 'default',
        'hero_enabled' => false,
        'hero_image' => null,
    ]);
    PageTranslation::factory()->for($this->racedPage)->create([
        'language_id' => $this->language->id,
        'title' => 'Halaman Awal',
        'slug' => 'halaman-awal-balapan',
        'content' => ['html' => '<p>Konten awal.</p>'],
        'status' => 'Draft',
    ]);

    $item = MediaLibraryItem::query()->create([
        'uploaded_by' => $this->manager->id,
        'title' => 'Gambar Halaman Balapan',
        'is_temporary' => false,
    ]);
    $this->createdMediaItemIds[] = $item->id;

    $media = $item->addMedia(UploadedFile::fake()->image('race-page-delete.jpg', 800, 400))
        ->toMediaCollection('library');
    $mediaId = $media->id;
    $mediaPath = (string) parse_url($media->getUrl(), PHP_URL_PATH);
    $relativePath = $media->getPathRelativeToRoot();

    $payload = [
        'lock_version' => 0,
        'mode' => PageMode::Template->value,
        'template_key' => 'default',
        'hero_enabled' => true,
        'hero_image' => $mediaPath,
        'sidebar_enabled' => false,
        'translations' => [[
            'language_id' => $this->language->id,
            'title' => 'Halaman Hero Baru',
            'content' => '<p>Konten baru.</p>',
            'status' => 'Draft',
        ]],
    ];

    $keyBase = (int) (crc32("media-race:page-delete:{$mediaId}") % 200000000) * 10;
    $waiterName = "media-race-waiter-{$keyBase}";

    $race = Concurrency::run([
        'gate' => holdMediaLockUntilTwoWait($mediaId, $keyBase, MEDIA_RACE_ADVISORY_NS, $waiterName),
        'writer' => sendHttpAfterMediaGateCloses(
            "/admin/pages/{$this->racedPage->id}",
            'PUT',
            $payload,
            $this->manager->id,
            $keyBase,
            MEDIA_RACE_ADVISORY_NS,
            0,
            $waiterName,
            'hero_image',
        ),
        'deleter' => sendHttpAfterMediaGateCloses(
            "/admin/media/{$mediaId}",
            'DELETE',
            [],
            $this->manager->id,
            $keyBase,
            MEDIA_RACE_ADVISORY_NS,
            1,
            $waiterName,
            'media',
        ),
    ], timeout: 60);

    expect($race['gate']['maxWaiting'])->toBe(2);

    $freshPage = $this->racedPage->fresh();
    $mediaExists = Media::query()->whereKey($mediaId)->exists();

    if ($race['writer']['fieldError'] === null) {
        expect($freshPage?->hero_image)->toBe($mediaPath)
            ->and($race['deleter']['fieldError'])->not->toBeNull()
            ->and($mediaExists)->toBeTrue()
            ->and(Storage::disk('public')->exists($relativePath))->toBeTrue();
    } else {
        expect($race['deleter']['fieldError'])->toBeNull()
            ->and($mediaExists)->toBeFalse()
            ->and($freshPage?->hero_image)->toBeNull();
    }
});

it('simpan hero beranda vs hapus manual media pustaka terserialisasi dan menjamin hero beranda tidak pernah rusak', function () {
    $item = MediaLibraryItem::query()->create([
        'uploaded_by' => $this->manager->id,
        'title' => 'Hero Beranda Balapan',
        'is_temporary' => false,
    ]);
    $this->createdMediaItemIds[] = $item->id;

    $media = $item->addMedia(UploadedFile::fake()->image('race-homepage-delete.jpg', 1200, 600))
        ->toMediaCollection('library');
    $mediaId = $media->id;
    $mediaPath = (string) parse_url($media->getUrl(), PHP_URL_PATH);
    $relativePath = $media->getPathRelativeToRoot();

    $payload = [
        'hero_enabled' => true,
        'hero_media_type' => 'image',
        'hero_media_path' => $mediaPath,
    ];

    $keyBase = (int) (crc32("media-race:homepage-delete:{$mediaId}") % 200000000) * 10;
    $waiterName = "media-race-waiter-{$keyBase}";

    $race = Concurrency::run([
        'gate' => holdMediaLockUntilTwoWait($mediaId, $keyBase, MEDIA_RACE_ADVISORY_NS, $waiterName),
        'writer' => sendHttpAfterMediaGateCloses(
            '/admin/homepage/hero',
            'PATCH',
            $payload,
            $this->manager->id,
            $keyBase,
            MEDIA_RACE_ADVISORY_NS,
            0,
            $waiterName,
            'hero_media_path',
        ),
        'deleter' => sendHttpAfterMediaGateCloses(
            "/admin/media/{$mediaId}",
            'DELETE',
            [],
            $this->manager->id,
            $keyBase,
            MEDIA_RACE_ADVISORY_NS,
            1,
            $waiterName,
            'media',
        ),
    ], timeout: 60);

    expect($race['gate']['maxWaiting'])->toBe(2);

    app()->forgetInstance(SiteSettings::class);
    $savedHeroPath = app(SiteSettings::class)->hero_media_path;
    $mediaExists = Media::query()->whereKey($mediaId)->exists();

    if ($race['writer']['fieldError'] === null) {
        expect($savedHeroPath)->toBe($mediaPath)
            ->and($race['deleter']['fieldError'])->not->toBeNull()
            ->and($mediaExists)->toBeTrue()
            ->and(Storage::disk('public')->exists($relativePath))->toBeTrue();
    } else {
        expect($race['deleter']['fieldError'])->toBeNull()
            ->and($mediaExists)->toBeFalse()
            ->and($savedHeroPath)->not->toBe($mediaPath);
    }
});

/**
 * Pegang FOR UPDATE pada baris media sampai kedua aktor (writer & deleter/pruner)
 * teramati berblok pada lock yang sama, lalu lepaskan.
 *
 * @return Closure(): array{maxWaiting: int}
 */
function holdMediaLockUntilTwoWait(int $mediaId, int $keyBase, int $advisoryNs, string $waiterName): Closure
{
    return function () use ($mediaId, $keyBase, $advisoryNs, $waiterName): array {
        DB::beginTransaction();

        try {
            DB::table('media')->where('id', $mediaId)->lockForUpdate()->first();
            DB::select('select pg_advisory_lock(?, ?)', [$advisoryNs, $keyBase + 1]);

            $arrivalDeadline = microtime(true) + 30;
            do {
                $arrived = (int) DB::scalar(
                    "select count(*) from pg_locks where locktype = 'advisory' and granted and classid = ? and objid in (?, ?)",
                    [$advisoryNs, $keyBase + 2, $keyBase + 3],
                );

                if ($arrived >= 2) {
                    break;
                }

                usleep(20_000);
            } while (microtime(true) < $arrivalDeadline);

            $maxWaiting = 0;
            $deadline = microtime(true) + 15;

            do {
                DB::select('select pg_stat_clear_snapshot()');
                $waiting = (int) DB::scalar(
                    'select count(*) from pg_stat_activity where application_name = ? and wait_event_type = ?',
                    [$waiterName, 'Lock'],
                );

                $maxWaiting = max($maxWaiting, $waiting);

                if ($waiting >= 2) {
                    break;
                }

                usleep(20_000);
            } while (microtime(true) < $deadline);
        } finally {
            DB::commit();
        }

        return ['maxWaiting' => $maxWaiting];
    };
}

/**
 * @param  array<string, mixed>  $payload
 * @return Closure(): array{status: int, fieldError: ?string}
 */
function sendHttpAfterMediaGateCloses(
    string $uri,
    string $method,
    array $payload,
    int $userId,
    int $keyBase,
    int $advisoryNs,
    int $slot,
    string $waiterName,
    string $errorKey,
): Closure {
    return function () use ($uri, $method, $payload, $userId, $keyBase, $advisoryNs, $slot, $waiterName, $errorKey): array {
        DB::statement('set application_name = '.DB::getPdo()->quote($waiterName));

        $deadline = microtime(true) + 30;
        while ((int) DB::scalar(
            "select count(*) from pg_locks where locktype = 'advisory' and granted and classid = ? and objid = ?",
            [$advisoryNs, $keyBase + 1],
        ) < 1) {
            if (microtime(true) > $deadline) {
                throw new RuntimeException("Gerbang lock media untuk [{$uri}] tidak kunjung menutup.");
            }

            usleep(20_000);
        }

        Auth::guard('web')->setUser(User::query()->findOrFail($userId));
        DB::select('select pg_advisory_lock(?, ?)', [$advisoryNs, $keyBase + 2 + $slot]);

        $response = app(HttpKernel::class)->handle(Request::create($uri, $method, $payload));
        $errors = session()->get('errors');

        $fieldError = $errors instanceof ViewErrorBag
            ? ($errors->getBag('default')->first($errorKey) ?: null)
            : ($errors['default']['messages'][$errorKey][0] ?? null);

        return [
            'status' => $response->getStatusCode(),
            'fieldError' => $fieldError,
        ];
    };
}

/**
 * Pegang lock media + item sementara, tunggu satu writer benar-benar tertahan
 * di row lock tersebut, lalu hapus berkas dan commit.
 *
 * @return Closure(): array{waiting: int}
 */
function deleteMediaWhileWriterWaits(int $mediaId, int $itemId, int $keyBase, int $advisoryNs, string $waiterName): Closure
{
    return function () use ($mediaId, $itemId, $keyBase, $advisoryNs, $waiterName): array {
        $waiting = 0;

        DB::transaction(function () use ($mediaId, $itemId, $keyBase, $advisoryNs, $waiterName, &$waiting): void {
            $lockedMedia = Media::query()->whereKey($mediaId)->lockForUpdate()->firstOrFail();
            $lockedItem = MediaLibraryItem::query()->whereKey($itemId)->lockForUpdate()->firstOrFail();

            DB::select('select pg_advisory_lock(?, ?)', [$advisoryNs, $keyBase + 1]);

            $deadline = microtime(true) + 30;
            do {
                DB::select('select pg_stat_clear_snapshot()');
                $waiting = (int) DB::scalar(
                    'select count(*) from pg_stat_activity where application_name = ? and wait_event_type = ?',
                    [$waiterName, 'Lock'],
                );

                if ($waiting >= 1) {
                    break;
                }

                usleep(20_000);
            } while (microtime(true) < $deadline);

            $lockedMedia->delete();
            $lockedItem->delete();
        });

        return ['waiting' => $waiting];
    };
}

/**
 * @return Closure(): array{exitCode: int}
 */
function runPruneAfterMediaGateCloses(int $keyBase, int $advisoryNs, int $slot, string $waiterName): Closure
{
    return function () use ($keyBase, $advisoryNs, $slot, $waiterName): array {
        DB::statement('set application_name = '.DB::getPdo()->quote($waiterName));

        $deadline = microtime(true) + 30;
        while ((int) DB::scalar(
            "select count(*) from pg_locks where locktype = 'advisory' and granted and classid = ? and objid = ?",
            [$advisoryNs, $keyBase + 1],
        ) < 1) {
            if (microtime(true) > $deadline) {
                throw new RuntimeException('Gerbang lock media untuk prune tidak kunjung menutup.');
            }

            usleep(20_000);
        }

        DB::select('select pg_advisory_lock(?, ?)', [$advisoryNs, $keyBase + 2 + $slot]);
        $exitCode = Artisan::call('media:prune-orphans', ['--days' => 7]);

        return ['exitCode' => $exitCode];
    };
}
