<?php

declare(strict_types=1);

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\MenuRequest;
use App\Models\ContentType;
use App\Models\Language;
use App\Models\Menu;
use App\Models\MenuItem;
use App\Models\MenuItemTranslation;
use App\Models\Page;
use App\Models\PageTranslation;
use App\Models\Post;
use App\Models\PostTranslation;
use App\Support\PublicLayoutProps;
use Illuminate\Http\RedirectResponse;
use Inertia\Inertia;
use Inertia\Response;

class MenuController extends Controller
{
    public function index(): Response
    {
        $this->authorize('viewAny', Menu::class);

        $currentLanguageId = Language::current()->id;

        return Inertia::render('admin/menus/index', [
            'menus' => Menu::query()
                ->with(['items.children', 'items.translations', 'items.children.translations'])
                // Header lebih dulu dari Footer — lokasi yang lebih sering dikelola editor.
                ->orderByRaw("CASE WHEN location = 'Header' THEN 0 ELSE 1 END")
                ->orderBy('name')
                ->get()
                ->map(fn (Menu $menu): array => $this->menuData($menu))
                ->all(),
            'languages' => Language::active()
                ->get(['id', 'code', 'name'])
                ->map(fn (Language $language): array => [
                    'id' => $language->id,
                    'code' => $language->code,
                    'name' => $language->name,
                ])
                ->all(),
            // Opsi picker link menu — hindari input ID mentah.
            'pageOptions' => Page::query()
                ->with(['translations' => fn ($q) => $q->where('language_id', $currentLanguageId)])
                ->get()
                ->map(function (Page $page) use ($currentLanguageId): array {
                    $translation = $page->translations->first()
                        ?? PageTranslation::query()->where('page_id', $page->id)->first();

                    return [
                        'id' => $page->id,
                        'title' => $translation?->title ?? "Halaman #{$page->id}",
                    ];
                })
                ->values()
                ->all(),
            'contentTypeOptions' => ContentType::query()
                ->with('translations')
                ->orderBy('sort_order')
                ->get()
                ->map(function (ContentType $type) use ($currentLanguageId): array {
                    $translation = $type->translations->firstWhere('language_id', $currentLanguageId)
                        ?? $type->translations->first();

                    return [
                        'id' => $type->id,
                        'name' => $translation?->name ?? $type->slug,
                    ];
                })
                ->values()
                ->all(),
            'postOptions' => Post::query()
                ->with(['type', 'translations' => fn ($q) => $q->where('language_id', $currentLanguageId)])
                ->latest('updated_at')
                ->limit(300)
                ->get()
                ->map(function (Post $post) use ($currentLanguageId): array {
                    $translation = $post->translations->first()
                        ?? PostTranslation::query()->where('post_id', $post->id)->first();

                    return [
                        'id' => $post->id,
                        'title' => $translation?->title ?? "Post #{$post->id}",
                        'typeName' => $post->type?->slug ?? '',
                    ];
                })
                ->values()
                ->all(),
        ]);
    }

    public function store(MenuRequest $request): RedirectResponse
    {
        Menu::create($request->validated());
        PublicLayoutProps::flushCache();

        Inertia::flash('toast', ['type' => 'success', 'message' => 'Menu berhasil dibuat.']);

        return back();
    }

    public function update(MenuRequest $request, Menu $menu): RedirectResponse
    {
        $menu->update($request->validated());
        PublicLayoutProps::flushCache();

        Inertia::flash('toast', ['type' => 'success', 'message' => 'Menu berhasil diperbarui.']);

        return back();
    }

    public function destroy(Menu $menu): RedirectResponse
    {
        $this->authorize('delete', $menu);
        $menu->delete();
        PublicLayoutProps::flushCache();

        Inertia::flash('toast', ['type' => 'success', 'message' => 'Menu berhasil dihapus.']);

        return back();
    }

    /** @return array<string, mixed> */
    private function menuData(Menu $menu): array
    {
        return [
            'id' => $menu->id,
            'name' => $menu->name,
            'location' => $menu->location->value,
            'items' => $menu->items->map(fn (MenuItem $item): array => $this->itemData($item))->all(),
        ];
    }

    /** @return array<string, mixed> */
    private function itemData(MenuItem $item): array
    {
        return [
            'id' => $item->id,
            'parent_id' => $item->parent_id,
            'link_type' => $item->link_type->value,
            'link_ref' => $item->link_ref,
            'url' => $item->url,
            'sort_order' => $item->sort_order,
            'translations' => $item->translations->map(fn (MenuItemTranslation $translation): array => [
                'language_id' => $translation->language_id,
                'label' => $translation->label,
                'caption' => $translation->caption,
            ])->all(),
            'children' => $item->children->map(fn (MenuItem $child): array => $this->itemData($child))->all(),
        ];
    }
}
