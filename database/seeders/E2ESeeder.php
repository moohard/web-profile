<?php

declare(strict_types=1);

namespace Database\Seeders;

use App\Enums\UserRole;
use App\Models\User;
use Illuminate\Database\Seeder;

/**
 * Akun khusus tes browser Playwright per peran CMS. Hanya untuk database e2e
 * sekali pakai — dilarang jalan di production.
 */
class E2ESeeder extends Seeder
{
    public function run(): void
    {
        abort_unless(! app()->isProduction(), 403, 'E2ESeeder hanya untuk non-production.');

        $accounts = [
            'editor@e2e.test' => ['name' => 'Editor E2E', 'role' => UserRole::Editor->value],
            'editor2@e2e.test' => ['name' => 'Editor E2E 2', 'role' => UserRole::Editor->value],
            'manager@e2e.test' => ['name' => 'Pengelola Website E2E', 'role' => UserRole::WebsiteManager->value],
            'author@e2e.test' => ['name' => 'Penulis E2E', 'role' => UserRole::Author->value],
        ];

        foreach ($accounts as $email => $meta) {
            $user = User::query()->firstOrCreate(
                ['email' => $email],
                [
                    'name' => $meta['name'],
                    'password' => 'password',
                    'email_verified_at' => now(),
                ],
            );

            $user->syncRoles([$meta['role']]);
        }
    }
}
