<?php

declare(strict_types=1);

namespace App\Policies;

use App\Enums\PageMode;
use App\Enums\UserRole;
use App\Models\Page;
use App\Models\User;
use Illuminate\Support\Facades\Gate;

class PagePolicy
{
    /**
     * Admin dan Editor boleh melihat daftar halaman.
     */
    public function viewAny(User $user): bool
    {
        return $user->can('pages.viewAny');
    }

    /**
     * Admin dan Editor boleh melihat detail halaman.
     */
    public function view(User $user, Page $page): bool
    {
        return $user->can('pages.viewAny') || $user->can('pages.update');
    }

    /**
     * Admin dan Editor boleh membuat halaman.
     */
    public function create(User $user): bool
    {
        return $user->can('pages.create');
    }

    /**
     * Admin, WebsiteManager, dan Editor boleh memperbarui halaman
     * (Author tidak punya pages.*) — kecuali halaman bermode Code
     * existing: membuka/mengubahnya (GET edit, PUT update termasuk
     * Code→Template, duplikasi, riwayat revisi, apply terjemahan AI, dan
     * unggah media terikat halaman) hanya untuk pemegang gate
     * `use-page-code-mode`. Halaman Template tetap bisa dikelola role
     * nonteknis seperti biasa.
     */
    public function update(User $user, Page $page): bool
    {
        if ($page->mode === PageMode::Code
            && ! Gate::forUser($user)->allows('use-page-code-mode')) {
            return false;
        }

        if ($user->hasAnyRole([UserRole::Admin->value, UserRole::WebsiteManager->value, UserRole::Editor->value])) {
            return true;
        }

        return $user->can('pages.update');
    }

    /**
     * Hapus halaman mengikuti aturan update / permission delete.
     */
    public function delete(User $user, Page $page): bool
    {
        if ($user->hasAnyRole([UserRole::Admin->value, UserRole::WebsiteManager->value, UserRole::Editor->value])) {
            return true;
        }

        return $user->can('pages.delete');
    }

    public function viewTrash(User $user): bool
    {
        return $user->can('pages.viewAny');
    }

    public function restore(User $user, Page $page): bool
    {
        return $user->hasAnyRole([
            UserRole::Admin->value,
            UserRole::WebsiteManager->value,
            UserRole::Editor->value,
        ]) && $user->can('pages.update');
    }

    public function forceDelete(User $user, Page $page): bool
    {
        return $user->hasAnyRole([
            UserRole::Admin->value,
            UserRole::WebsiteManager->value,
            UserRole::Editor->value,
        ]) && $user->can('pages.delete');
    }
}
