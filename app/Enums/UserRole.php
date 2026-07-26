<?php

declare(strict_types=1);

namespace App\Enums;

use App\Enums\Concerns\HasLabel;

enum UserRole: string
{
    use HasLabel;

    case Admin = 'Admin';
    case Editor = 'Editor';
    case Author = 'Author';

    /**
     * Resource CMS dengan permission CRUD standar (viewAny/create/update/
     * delete). Satu sumber kebenaran dipakai oleh permissions() di bawah dan
     * oleh RolePermissionSeeder — sebelumnya seeder punya daftar terpisah
     * yang bisa silent-drift dari method ini.
     *
     * @return list<string>
     */
    public static function crudResources(): array
    {
        return [
            'posts', 'pages', 'menus', 'widgets', 'media', 'users', 'settings',
            'ai', 'content-types', 'categories', 'tags', 'languages',
            'writing-styles', 'rating-criteria', 'contact-messages',
            'testimonials', 'ratings', 'galleries',
        ];
    }

    /**
     * Permission granular yang dimiliki role ini. Admin: seluruh resource CMS.
     * Editor: konten, halaman, media, interaksi (tanpa Tampilan, tanpa
     * Sistem). Author: konten miliknya sendiri (posts.deleteOwn, bukan
     * posts.delete) + media.
     *
     * @return list<string>
     */
    public function permissions(): array
    {
        return match ($this) {
            self::Admin => array_merge(
                ['access-admin', 'admin.use-page-code-mode', 'admin.access-system', 'admin.access-appearance', 'posts.deleteOwn'],
                self::crudPermissionsFor(self::crudResources()),
            ),
            self::Editor => array_merge(
                ['access-admin', 'ai.create', 'ai.update'],
                self::crudPermissionsFor([
                    'posts', 'pages', 'media', 'categories', 'tags',
                    'contact-messages', 'testimonials', 'ratings', 'galleries',
                ]),
            ),
            self::Author => array_merge(
                ['access-admin', 'posts.viewAny', 'posts.create', 'posts.update', 'posts.deleteOwn'],
                self::crudPermissionsFor(['media']),
            ),
        };
    }

    /**
     * @param  list<string>  $resources
     * @return list<string>
     */
    private static function crudPermissionsFor(array $resources): array
    {
        $permissions = [];

        foreach ($resources as $resource) {
            foreach (['viewAny', 'create', 'update', 'delete'] as $action) {
                $permissions[] = "{$resource}.{$action}";
            }
        }

        return $permissions;
    }
}
