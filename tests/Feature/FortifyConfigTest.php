<?php

use App\Enums\UserRole;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Gate;
use Spatie\Permission\Models\Role;

uses(RefreshDatabase::class);

beforeEach(function () {
    Role::firstOrCreate(['name' => UserRole::Admin->value, 'guard_name' => 'web']);
    Role::firstOrCreate(['name' => UserRole::Editor->value, 'guard_name' => 'web']);
});

it('registration disabled — GET /register returns 404', function () {
    $response = $this->get('/register');

    expect(in_array($response->status(), [404, 405], true))->toBeTrue();
});

it('Gate use-page-code-mode hanya untuk Admin', function () {
    $admin = User::factory()->create()->assignRole(UserRole::Admin->value);
    $editor = User::factory()->create()->assignRole(UserRole::Editor->value);

    expect(Gate::forUser($admin)->allows('use-page-code-mode'))->toBeTrue()
        ->and(Gate::forUser($editor)->allows('use-page-code-mode'))->toBeFalse();
});

it('override batas login hanya berlaku di APP_ENV=testing', function () {
    $baca = fn () => require base_path('config/fortify.php');

    $asliEnv = $_SERVER['APP_ENV'] ?? null;
    $asliFlag = $_SERVER['E2E_RELAX_LOGIN_LIMIT'] ?? null;

    try {
        // Produksi + flag aktif → tetap 5.
        $_SERVER['APP_ENV'] = 'production';
        $_SERVER['E2E_RELAX_LOGIN_LIMIT'] = 'true';
        expect($baca()['login_max_attempts'])->toBe(5);

        // Testing + flag aktif → longgar untuk suite browser.
        $_SERVER['APP_ENV'] = 'testing';
        $_SERVER['E2E_RELAX_LOGIN_LIMIT'] = 'true';
        expect($baca()['login_max_attempts'])->toBe(1000);

        // Testing tanpa flag → tetap 5.
        unset($_SERVER['E2E_RELAX_LOGIN_LIMIT']);
        expect($baca()['login_max_attempts'])->toBe(5);
    } finally {
        if ($asliEnv === null) {
            unset($_SERVER['APP_ENV']);
        } else {
            $_SERVER['APP_ENV'] = $asliEnv;
        }

        if ($asliFlag === null) {
            unset($_SERVER['E2E_RELAX_LOGIN_LIMIT']);
        } else {
            $_SERVER['E2E_RELAX_LOGIN_LIMIT'] = $asliFlag;
        }
    }
});

it('Login dengan admin → redirect ke /admin', function () {
    // Hindari migrate:fresh di SQLite :memory: (VACUUM error); seed saja
    $this->seed();

    // Baca dari config admin (sumber yang sama dengan AdminUserSeeder) agar
    // konsisten walau ADMIN_PASSWORD di .env kosong (config sudah pakai `?:`).
    $admin = User::where('email', config('admin.email'))->first();

    expect($admin)->not->toBeNull();

    $response = $this->post('/login', [
        'email' => $admin->email,
        'password' => config('admin.password'),
    ]);

    $response->assertRedirect('/admin');
});
