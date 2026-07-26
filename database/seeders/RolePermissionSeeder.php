<?php

declare(strict_types=1);

namespace Database\Seeders;

use App\Enums\UserRole;
use Illuminate\Database\Seeder;
use Spatie\Permission\Models\Permission;
use Spatie\Permission\Models\Role;
use Spatie\Permission\PermissionRegistrar;

class RolePermissionSeeder extends Seeder
{
    public function run(): void
    {
        app()[PermissionRegistrar::class]->forgetCachedPermissions();

        // Permission dasar untuk seluruh resource CMS (satu sumber kebenaran:
        // UserRole::crudResources(), dipakai juga oleh permissions() per role
        // di bawah agar tidak silent-drift).
        foreach (UserRole::crudResources() as $resource) {
            foreach (['viewAny', 'create', 'update', 'delete'] as $action) {
                Permission::findOrCreate("{$resource}.{$action}");
            }
        }

        Permission::findOrCreate('posts.deleteOwn');
        Permission::findOrCreate('access-admin');
        Permission::findOrCreate('admin.use-page-code-mode');
        Permission::findOrCreate('admin.access-system');
        Permission::findOrCreate('admin.access-appearance');

        // Wajib setelah create permission jika model events dimute
        app()[PermissionRegistrar::class]->forgetCachedPermissions();

        $allPermissions = Permission::pluck('name')->toArray();

        foreach (UserRole::cases() as $userRole) {
            $role = Role::findOrCreate($userRole->value);

            // Admin selalu dapat SELURUH permission yang ada (termasuk yang
            // ditambah di masa depan), bukan daftar statis di enum.
            $role->syncPermissions(
                $userRole === UserRole::Admin ? $allPermissions : $userRole->permissions(),
            );
        }

        // C4: reset cache Spatie di akhir agar role/permission yang baru
        // di-sync langsung terbaca oleh request/test berikutnya.
        app()[PermissionRegistrar::class]->forgetCachedPermissions();
    }
}
