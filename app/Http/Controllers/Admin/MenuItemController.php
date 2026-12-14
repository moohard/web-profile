<?php

declare(strict_types=1);

namespace App\Http\Controllers\Admin;

use App\Actions\Menus\SyncMenuItems;
use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\MenuItemRequest;
use App\Http\Requests\Admin\MenuItemSyncRequest;
use App\Models\Menu;
use App\Models\MenuItem;
use App\Services\Media\MediaReferenceGuard;
use App\Support\PublicLayoutProps;
use Illuminate\Http\RedirectResponse;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;

class MenuItemController extends Controller
{
    public function store(
        MenuItemRequest $request,
        Menu $menu,
        MediaReferenceGuard $mediaReferenceGuard,
    ): RedirectResponse {
        $data = $request->itemData();
        $parentId = $data['parent_id'];

        if ($parentId !== null) {
            $parent = $menu->allItems()->find($parentId);

            if (! $parent instanceof MenuItem || $parent->parent_id !== null) {
                return back()->withErrors(['parent_id' => 'Item menu hanya mendukung maksimal dua tingkat.']);
            }
        }

        DB::transaction(function () use ($menu, $parentId, $data, $mediaReferenceGuard): void {
            $item = $menu->allItems()->create([
                'parent_id' => $parentId,
                'link_type' => $data['link_type'],
                'link_ref' => $data['link_ref'],
                'url' => $data['url'],
                'sort_order' => (int) $menu->allItems()
                    ->where('parent_id', $parentId)
                    ->max('sort_order') + 10,
            ]);

            foreach ($data['translations'] as $translation) {
                $item->translations()->create($translation);
            }

            $mediaReferenceGuard->lockValidateAndPromote([
                'url' => $data['url'],
                'link_ref' => $data['link_ref'],
            ]);
        });

        PublicLayoutProps::flushCache();
        Inertia::flash('toast', ['type' => 'success', 'message' => 'Item menu berhasil dibuat.']);

        return back();
    }

    public function destroy(Menu $menu, MenuItem $item): RedirectResponse
    {
        $this->authorize('update', $menu);
        abort_unless($item->menu_id === $menu->id, 404);

        $item->delete();
        PublicLayoutProps::flushCache();
        Inertia::flash('toast', ['type' => 'success', 'message' => 'Item menu berhasil dihapus.']);

        return back();
    }

    public function sync(MenuItemSyncRequest $request, Menu $menu, SyncMenuItems $syncMenuItems): RedirectResponse
    {
        $syncMenuItems($menu, $request->items());
        PublicLayoutProps::flushCache();

        Inertia::flash('toast', ['type' => 'success', 'message' => 'Item menu berhasil diperbarui.']);

        return back();
    }
}
