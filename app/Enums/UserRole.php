<?php

declare(strict_types=1);

namespace App\Enums;

use App\Enums\Concerns\HasLabel;
use App\Models\User;

enum UserRole: string
{
    use HasLabel;

    case Admin = 'Admin';
    case WebsiteManager = 'Website Manager';
    case Editor = 'Editor';
    case Author = 'Author';

    /**
     * Label peran dalam Bahasa Indonesia untuk antarmuka pengguna.
     */
    public function label(): string
    {
        return match ($this) {
            self::Admin => 'Admin Sistem',
            self::WebsiteManager => 'Pengelola Website',
            self::Editor => 'Editor',
            self::Author => 'Penulis',
        };
    }

    /**
     * Apakah akses konten pengguna dibatasi hanya pada konten miliknya sendiri.
     */
    public static function isAuthorScoped(?User $user): bool
    {
        return $user !== null
            && ! $user->can('posts.delete')
            && ! $user->hasAnyRole([
                self::Admin->value,
                self::WebsiteManager->value,
                self::Editor->value,
            ]);
    }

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
            self::WebsiteManager => array_merge(
                [
                    'access-admin',
                    'admin.access-appearance',
                    'ai.create',
                    'ai.update',
                    'posts.deleteOwn',
                    'settings.viewAny',
                    'settings.update',
                    'writing-styles.viewAny',
                    'writing-styles.update',
                ],
                self::crudPermissionsFor([
                    'posts', 'pages', 'menus', 'widgets', 'media', 'categories', 'tags',
                    'contact-messages', 'testimonials', 'ratings', 'galleries',
                ]),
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
