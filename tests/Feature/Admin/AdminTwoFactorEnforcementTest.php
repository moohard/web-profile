<?php

use App\Enums\UserRole;
use App\Models\User;

beforeEach(function () {
    $this->seed();
    config(['admin.require_two_factor' => true]);
});

function enforcementAdmin(): User
{
    return User::where('email', env('ADMIN_EMAIL', 'admin@papenajam.test'))->firstOrFail();
}

it('Admin tanpa 2FA terkonfirmasi dialihkan ke pengaturan keamanan', function () {
    $this->actingAs(enforcementAdmin())
        ->get('/admin')
        ->assertRedirect(route('security.edit'));
});

it('Admin dengan 2FA terkonfirmasi bisa mengakses dashboard admin', function () {
    $admin = enforcementAdmin();
    $admin->forceFill(['two_factor_confirmed_at' => now()])->save();

    $this->actingAs($admin)
        ->get('/admin')
        ->assertOk();
});

it('Admin dengan secret 2FA tapi belum konfirmasi tetap dialihkan', function () {
    $admin = enforcementAdmin();
    $admin->forceFill([
        'two_factor_secret' => encrypt('dummy-secret'),
        'two_factor_recovery_codes' => encrypt(json_encode(['code'])),
        'two_factor_confirmed_at' => null,
    ])->save();

    $this->actingAs($admin)
        ->get('/admin')
        ->assertRedirect(route('security.edit'));
});

it('Editor tanpa 2FA tidak dialihkan', function () {
    $editor = User::factory()->create()->assignRole(UserRole::Editor->value);

    $this->actingAs($editor)
        ->get('/admin')
        ->assertOk();
});

it('enforcement bisa dimatikan lewat config', function () {
    config(['admin.require_two_factor' => false]);

    $this->actingAs(enforcementAdmin())
        ->get('/admin')
        ->assertOk();
});

it('halaman keamanan menampilkan flag mustEnableTwoFactor untuk Admin', function () {
    $admin = enforcementAdmin();

    $this->actingAs($admin)
        ->withSession(['auth.password_confirmed_at' => time()])
        ->get('/settings/security')
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->component('settings/security')
            ->where('mustEnableTwoFactor', true)
        );
});
