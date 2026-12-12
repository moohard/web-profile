<?php

declare(strict_types=1);

namespace Database\Seeders;

use App\Enums\UserRole;
use App\Models\User;
use Illuminate\Database\Seeder;

/**
 * Akun Editor khusus tes browser Playwright. Hanya untuk database e2e
 * sekali pakai — dilarang jalan di production.
 */
class E2ESeeder extends Seeder
{
    public function run(): void
    {
        abort_unless(! app()->isProduction(), 403, 'E2ESeeder hanya untuk non-production.');

        $editor = User::query()->firstOrCreate(
            ['email' => 'editor@e2e.test'],
            [
                'name' => 'Editor E2E',
                'password' => 'password',
                'email_verified_at' => now(),
            ],
        );

        $editor->assignRole(UserRole::Editor->value);
    }
}
