<?php

use App\Enums\UserRole;
use App\Models\User;
use Illuminate\Console\Scheduling\Schedule;
use Illuminate\Support\Facades\Storage;
use Inertia\Testing\AssertableInertia as Assert;

beforeEach(function () {
    $this->seed();
});

function backupAdmin(): User
{
    return User::where('email', env('ADMIN_EMAIL', 'admin@papenajam.test'))->firstOrFail();
}

it('halaman cadangan bisa diakses Admin dan memuat daftar', function () {
    $this->actingAs(backupAdmin())
        ->get('/admin/backups')
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('admin/backups/index')
            ->has('backups')
            ->has('schedule')
            ->etc()
        );
});

it('halaman cadangan ditolak untuk Editor', function () {
    $editor = User::factory()->create()->assignRole(UserRole::Editor->value);

    $this->actingAs($editor)
        ->get('/admin/backups')
        ->assertForbidden();
});

it('download menolak nama berkas yang tidak ada', function () {
    $this->actingAs(backupAdmin())
        ->get('/admin/backups/tidak-ada.zip/download')
        ->assertNotFound();
});

it('bisa mengunduh dan menghapus berkas cadangan yang ada', function () {
    $path = config('backup.backup.name').'/2026-01-01-00-00-00.zip';
    Storage::disk('local')->put($path, 'dummy-zip');

    $admin = backupAdmin();

    $this->actingAs($admin)
        ->get('/admin/backups/2026-01-01-00-00-00.zip/download')
        ->assertOk()
        ->assertDownload('2026-01-01-00-00-00.zip');

    $this->actingAs($admin)
        ->delete('/admin/backups/2026-01-01-00-00-00.zip')
        ->assertRedirect();

    expect(Storage::disk('local')->exists($path))->toBeFalse();

    Storage::disk('local')->deleteDirectory(config('backup.backup.name'));
});

it('jadwal backup harian terdaftar di scheduler', function () {
    $events = collect(app(Schedule::class)->events())
        ->map(fn ($event) => $event->command ?? '');

    expect($events->contains(fn (string $command) => str_contains($command, 'backup:run')))->toBeTrue()
        ->and($events->contains(fn (string $command) => str_contains($command, 'backup:clean')))->toBeTrue();
});
