<?php

declare(strict_types=1);

use App\Actions\Pages\PermanentlyDeletePage;
use App\Actions\Posts\PermanentlyDeletePost;
use App\Enums\PageMode;
use App\Enums\UserRole;
use App\Models\ContentType;
use App\Models\Language;
use App\Models\Page;
use App\Models\PageTranslation;
use App\Models\Post;
use App\Models\User;
use Illuminate\Contracts\Http\Kernel as HttpKernel;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Concurrency;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\ViewErrorBag;
use Spatie\Activitylog\Models\Activity;
use Spatie\Permission\Models\Permission;
use Spatie\Permission\Models\Role;
use Spatie\Permission\PermissionRegistrar;

uses(RefreshDatabase::class);

/**
 * Bukti serialisasi optimistic locking terhadap dua request yang BENAR-BENAR
 * bersamaan — bukan stale form berurutan seperti tes lain.
 *
 * Tiga proses PHP dijalankan serentak lewat Concurrency::run():
 *   1. "gerbang" mengunci baris target TANPA mengubahnya (meniru transaksi
 *      editor lain yang sedang berjalan) lalu menghitung request yang berblok;
 *   2. dua request PUT nyata (middleware → policy → validasi → controller)
 *      menunggu gerbang menutup, masuk, dan tertahan di lockForUpdate().
 * Begitu keduanya teramati berblok, gerbang commit. Hasilnya harus pasti
 * terlepas dari urutan eksekusi: tepat satu request menang, satu ditolak
 * basi, lock_version naik satu.
 *
 * Regresi yang ditangkap: tanpa lockForUpdate() request tak pernah berblok;
 * cek token di luar transaksi atau memakai model pra-lock membuat keduanya
 * menang (lost update).
 */

/** Koneksi kembar tanpa transaksi: baris di sini ter-commit agar terlihat di proses lain. */
const COMMITTED_CONNECTION = 'lock-race-committed';

beforeEach(function () {
    if (DB::connection()->getDriverName() !== 'pgsql') {
        $this->markTestSkipped('Butuh PostgreSQL: row lock nyata (pg_locks) dan request lintas proses — dijalankan job CI "postgres".');
    }

    // Transaksi RefreshDatabase tak terlihat di proses PHP lain. Alihkan
    // koneksi default ke kembaran tanpa transaksi: fixture ter-commit dan
    // dibersihkan eksplisit di afterEach.
    $this->originalConnection = config('database.default');
    config()->set(
        'database.connections.'.COMMITTED_CONNECTION,
        config('database.connections.'.$this->originalConnection),
    );
    config()->set('database.default', COMMITTED_CONNECTION);

    $this->activityLogMark = (int) Activity::query()->max('id');
    $this->roleExisted = Role::query()->where('name', UserRole::Editor->value)->exists();
    $this->permissionExisted = Permission::query()->where('name', 'access-admin')->exists();

    $this->language = Language::query()->create([
        'code' => 'id',
        'name' => 'Bahasa Indonesia',
        'is_default' => true,
        'is_active' => true,
        'sort_order' => 1,
    ]);
    Language::flushCache();

    $this->contentType = ContentType::query()->create(['slug' => 'lock-race']);

    // Area /admin butuh permission access-admin; PostPolicy/PagePolicy
    // mengenali role Editor.
    Permission::findOrCreate('access-admin');
    Role::findOrCreate(UserRole::Editor->value)->givePermissionTo('access-admin');

    $this->editor = User::factory()->create();
    $this->editor->assignRole(UserRole::Editor->value);
});

afterEach(function () {
    if (! isset($this->originalConnection)) {
        return;
    }

    try {
        if (isset($this->racedPost)) {
            app(PermanentlyDeletePost::class)($this->racedPost);
        }

        if (isset($this->racedPage)) {
            app(PermanentlyDeletePage::class)($this->racedPage);
        }

        $this->editor?->roles()->detach();
        $this->editor?->forceDelete();

        if (! $this->roleExisted) {
            Role::query()->where('name', UserRole::Editor->value)->delete();
        }

        if (! $this->permissionExisted) {
            Permission::query()->where('name', 'access-admin')->delete();
        }

        app(PermissionRegistrar::class)->forgetCachedPermissions();

        $this->contentType?->forceDelete();
        $this->language?->forceDelete();
        Language::flushCache();

        // Audit log ditulis proses lain (request pemenang) dan oleh pembersihan di atas.
        Activity::query()->where('id', '>', $this->activityLogMark)->delete();

        expect(User::query()->doesntExist())->toBeTrue('fixture ter-commit harus bersih agar tes lain tak tercemar');
    } finally {
        // Wajib dikembalikan berapa pun hasilnya: teardown RefreshDatabase
        // membaca database.default saat aplikasi dimusnahkan.
        config()->set('database.default', $this->originalConnection);
    }
});

it('dua request update artikel yang benar-benar bersamaan dengan token sama hanya menghasilkan satu pemenang', function () {
    $this->racedPost = Post::factory()->withTranslation('id', $this->language->id, [
        'title' => 'Judul Awal',
    ])->create(['type_id' => $this->contentType->id, 'author_id' => $this->editor->id]);

    $payload = fn (string $title): array => [
        'lock_version' => 0,
        'type_id' => $this->contentType->id,
        'translations' => [[
            'language_id' => $this->language->id,
            'title' => $title,
            'status' => 'Draft',
        ]],
    ];

    $firstPayload = $payload('Judul A');
    $secondPayload = $payload('Judul B');

    $race = raceConcurrentUpdates(
        $this->racedPost,
        'posts',
        "/admin/posts/{$this->racedPost->id}",
        $firstPayload,
        $secondPayload,
        $this->editor,
    );

    expect([$race['first']['status'], $race['second']['status']])->toBe([302, 302]);

    $winnerTitle = winningTitle($race, $firstPayload, $secondPayload);

    expect($this->racedPost->refresh()->lock_version)->toBe(1)
        ->and($this->racedPost->translations()->firstOrFail()->title)->toBe($winnerTitle);
});

it('dua request update halaman yang benar-benar bersamaan dengan token sama hanya menghasilkan satu pemenang', function () {
    $this->racedPage = Page::factory()->create();
    PageTranslation::factory()->for($this->racedPage)->create([
        'language_id' => $this->language->id,
        'title' => 'Judul Awal',
    ]);

    $payload = fn (string $title): array => [
        'lock_version' => 0,
        'mode' => PageMode::Template->value,
        'template_key' => 'landing',
        'hero_enabled' => false,
        'sidebar_enabled' => false,
        'translations' => [[
            'language_id' => $this->language->id,
            'title' => $title,
            'content' => "<p>{$title}</p>",
            'status' => 'Draft',
        ]],
    ];

    $firstPayload = $payload('Judul A');
    $secondPayload = $payload('Judul B');

    $race = raceConcurrentUpdates(
        $this->racedPage,
        'pages',
        "/admin/pages/{$this->racedPage->id}",
        $firstPayload,
        $secondPayload,
        $this->editor,
    );

    expect([$race['first']['status'], $race['second']['status']])->toBe([302, 302]);

    $winnerTitle = winningTitle($race, $firstPayload, $secondPayload);

    expect($this->racedPage->refresh()->lock_version)->toBe(1)
        ->and(PageTranslation::query()->where('page_id', $this->racedPage->id)->firstOrFail()->title)
        ->toBe($winnerTitle);
});

/**
 * Jalankan balapan: gerbang + dua request dengan token sama pada satu record.
 *
 * @param  array<string, mixed>  $firstPayload
 * @param  array<string, mixed>  $secondPayload
 * @return array{gate: array{maxWaiting: int}, first: array{status: int, lockError: ?string}, second: array{status: int, lockError: ?string}}
 */
function raceConcurrentUpdates(Model $record, string $table, string $uri, array $firstPayload, array $secondPayload, User $editor): array
{
    $recordId = (int) $record->getKey();
    $editorId = (int) $editor->getKey();
    // Penanda gerbang; unik per record sehingga balapan lain tak ikut.
    $gateKey = crc32("lock-race:{$table}:{$recordId}");
    // Nama sesi DB para request — dipakai gerbang untuk menghitung yang berblok.
    $requesterName = "lock-race-requester-{$gateKey}";

    return Concurrency::run([
        'gate' => holdRowLockUntilTwoWait($table, $recordId, $gateKey, $requesterName),
        'first' => sendUpdateAfterGateCloses($uri, $firstPayload, $editorId, $gateKey, $requesterName),
        'second' => sendUpdateAfterGateCloses($uri, $secondPayload, $editorId, $gateKey, $requesterName),
    ], timeout: 60);
}

/**
 * Tugas proses "gerbang": pegang row lock baris target tanpa mengubahnya,
 * lalu tunggu dua request berblok menunggu lock ini sebelum commit.
 *
 * Closure dijalankan di proses PHP lain — hanya boleh menangkap nilai skalar.
 *
 * @return array{maxWaiting: int}
 */
function holdRowLockUntilTwoWait(string $table, int $recordId, int $gateKey, string $requesterName): Closure
{
    return function () use ($table, $recordId, $gateKey, $requesterName): array {
        DB::beginTransaction();

        try {
            DB::table($table)->where('id', $recordId)->lockForUpdate()->first();

            // Umumkan "gerbang tertutup" (dibaca sendUpdateAfterGateCloses).
            // Lock sesi ini lepas saat proses keluar.
            DB::select('select pg_advisory_lock(?)', [$gateKey]);

            $maxWaiting = 0;
            $deadline = microtime(true) + 15;

            do {
                // Antrean row lock PostgreSQL berlapis (teramati di pg_locks):
                // penunggu pertama menunggu transaksi gerbang (locktype
                // transactionid), penunggu kedua menunggu tuple lock per-baris
                // yang dipegang penunggu pertama (locktype tuple). Keduanya
                // berstatus menunggu lock — hitung lewat pg_stat_activity.
                $waiting = (int) DB::scalar(
                    'select count(*) from pg_stat_activity where application_name = ? and wait_event_type = ?',
                    [$requesterName, 'Lock'],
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
 * Tugas proses "request": tunggu gerbang menutup, lalu kirim satu request PUT
 * nyata sebagai editor lewat HTTP kernel.
 *
 * @param  array<string, mixed>  $payload
 * @return array{status: int, lockError: ?string}
 */
function sendUpdateAfterGateCloses(string $uri, array $payload, int $editorId, int $gateKey, string $requesterName): Closure
{
    return function () use ($uri, $payload, $editorId, $gateKey, $requesterName): array {
        // Tandai sesi DB agar gerbang bisa menghitung request yang berblok.
        DB::statement('set application_name = '.DB::getPdo()->quote($requesterName));

        $deadline = microtime(true) + 15;

        // try berhasil = gerbang belum menutup (lepas lagi). try gagal =
        // gerbang memegangnya, artinya row lock sudah dipegang.
        while ((int) DB::scalar('select case when pg_try_advisory_lock(?) then 1 else 0 end', [$gateKey]) === 1) {
            DB::select('select pg_advisory_unlock(?)', [$gateKey]);

            if (microtime(true) > $deadline) {
                throw new RuntimeException("Gerbang lock untuk [{$uri}] tidak kunjung menutup.");
            }

            usleep(20_000);
        }

        Auth::guard('web')->setUser(User::query()->findOrFail($editorId));

        $response = app(HttpKernel::class)->handle(Request::create($uri, 'PUT', $payload));
        $errors = session()->get('errors');

        return [
            'status' => $response->getStatusCode(),
            // Hanya terisi bila backend menolak token (redirect back + error).
            // Sesi testing diserialisasi JSON, jadi ViewErrorBag bisa kembali
            // sebagai array.
            'lockError' => $errors instanceof ViewErrorBag
                ? $errors->getBag('default')->first('lock_version')
                : ($errors['default']['messages']['lock_version'][0] ?? null),
        ];
    };
}

/**
 * Kedua request harus teramati berblok bersamaan, dan tepat satu ditolak
 * karena token basi. Mengembalikan judul yang dikirim pemenang.
 *
 * @param  array{gate: array{maxWaiting: int}, first: array{status: int, lockError: ?string}, second: array{status: int, lockError: ?string}}  $race
 * @param  array<string, mixed>  $firstPayload
 * @param  array<string, mixed>  $secondPayload
 */
function winningTitle(array $race, array $firstPayload, array $secondPayload): string
{
    expect($race['gate']['maxWaiting'])->toBe(2, 'kedua request harus teramati berblok pada lock baris yang sama');

    $firstRejected = $race['first']['lockError'] !== null;

    expect($firstRejected)->toBe($race['second']['lockError'] === null, 'tepat satu request yang ditolak karena token basi');

    $winner = $firstRejected ? $secondPayload : $firstPayload;

    return $winner['translations'][0]['title'];
}
