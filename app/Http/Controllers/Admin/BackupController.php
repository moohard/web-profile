<?php

declare(strict_types=1);

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use Illuminate\Http\RedirectResponse;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Storage;
use Inertia\Inertia;
use Inertia\Response;
use Spatie\Backup\BackupDestination\Backup;
use Spatie\Backup\BackupDestination\BackupDestination;
use Symfony\Component\HttpFoundation\StreamedResponse;
use Throwable;

class BackupController extends Controller
{
    public function index(): Response
    {
        $destination = $this->destination();

        return Inertia::render('admin/backups/index', [
            'backups' => $destination->backups()
                ->map(fn (Backup $backup): array => [
                    'file' => basename($backup->path()),
                    'size' => $backup->sizeInBytes(),
                    'date' => $backup->date()->toIso8601String(),
                ])
                ->values()->all(),
            'usedStorage' => $destination->usedStorage(),
            'schedule' => 'Setiap hari pukul 02.00 (pembersihan retensi 01.30)',
        ]);
    }

    public function store(): RedirectResponse
    {
        set_time_limit(300);

        try {
            $exitCode = Artisan::call('backup:run', ['--disable-notifications' => true]);
        } catch (Throwable $exception) {
            report($exception);
            $exitCode = 1;
        }

        Inertia::flash('toast', $exitCode === 0
            ? ['type' => 'success', 'message' => 'Cadangan baru berhasil dibuat.']
            : ['type' => 'error', 'message' => 'Pembuatan cadangan gagal. Periksa log aplikasi.']);

        return back();
    }

    public function download(string $file): StreamedResponse
    {
        return Storage::disk('local')->download($this->pathFor($file));
    }

    public function destroy(string $file): RedirectResponse
    {
        Storage::disk('local')->delete($this->pathFor($file));

        Inertia::flash('toast', ['type' => 'success', 'message' => 'Berkas cadangan dihapus.']);

        return back();
    }

    private function destination(): BackupDestination
    {
        return BackupDestination::create('local', config('backup.backup.name'));
    }

    private function pathFor(string $file): string
    {
        $path = config('backup.backup.name').'/'.$file;

        abort_unless(
            preg_match('/^[\w\-. ]+\.zip$/', $file) === 1 && Storage::disk('local')->exists($path),
            404,
        );

        return $path;
    }
}
