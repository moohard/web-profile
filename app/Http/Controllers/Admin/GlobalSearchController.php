<?php

declare(strict_types=1);

namespace App\Http\Controllers\Admin;

use App\Enums\MenuLocation;
use App\Enums\PageMode;
use App\Enums\PostStatus;
use App\Enums\UserRole;
use App\Http\Controllers\Controller;
use App\Models\Language;
use App\Models\MediaLibraryItem;
use App\Models\MenuItem;
use App\Models\MenuItemTranslation;
use App\Models\Page;
use App\Models\PageTranslation;
use App\Models\Post;
use App\Models\PostTranslation;
use App\Models\User;
use App\Support\SqlLike;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Query\Builder as QueryBuilder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Spatie\MediaLibrary\MediaCollections\Models\Media;

class GlobalSearchController extends Controller
{
    private const MAX_ITEMS_PER_GROUP = 5;

    /**
     * Pencarian cepat lintas modul admin (Ctrl+K) dengan pembatasan ketat per peran.
     */
    public function __invoke(Request $request): JsonResponse
    {
        $rawQuery = $request->query('q');
        $trimmed = is_string($rawQuery) ? trim($rawQuery) : '';

        if (mb_strlen($trimmed) < 2) {
            return response()->json(['groups' => []]);
        }

        $user = $request->user();

        if (! $user instanceof User) {
            abort(401);
        }

        $query = mb_substr($trimmed, 0, 100);
        $needle = SqlLike::contains($query);
        $currentLanguageId = Language::current()->id;
        $isAuthorScoped = UserRole::isAuthorScoped($user);

        /** @var list<array{key: string, label: string, items: list<array{id: string, title: string, subtitle: string, badge: string, href: string}>}> $groups */
        $groups = [];

        if ($user->can('posts.viewAny')) {
            $postItems = $this->searchPosts($user, $isAuthorScoped, $needle, $query, $currentLanguageId);

            if ($postItems !== []) {
                $groups[] = [
                    'key' => 'posts',
                    'label' => 'Konten',
                    'items' => $postItems,
                ];
            }
        }

        if ($user->can('pages.viewAny')) {
            $canUseCodeMode = Gate::forUser($user)->allows('use-page-code-mode');
            $pageItems = $this->searchPages($needle, $query, $currentLanguageId, $canUseCodeMode);

            if ($pageItems !== []) {
                $groups[] = [
                    'key' => 'pages',
                    'label' => 'Halaman',
                    'items' => $pageItems,
                ];
            }
        }

        if ($user->can('media.viewAny')) {
            $mediaItems = $this->searchMedia($user, $isAuthorScoped, $needle);

            if ($mediaItems !== []) {
                $groups[] = [
                    'key' => 'media',
                    'label' => 'Pustaka Media',
                    'items' => $mediaItems,
                ];
            }
        }

        if ($user->can('admin.access-appearance')) {
            $menuItems = $this->searchMenus($needle, $query, $currentLanguageId);

            if ($menuItems !== []) {
                $groups[] = [
                    'key' => 'menus',
                    'label' => 'Navigasi Menu',
                    'items' => $menuItems,
                ];
            }
        }

        return response()->json(['groups' => $groups]);
    }

    /**
     * @return list<array{id: string, title: string, subtitle: string, badge: string, href: string}>
     */
    private function searchPosts(
        User $user,
        bool $isAuthorScoped,
        string $needle,
        string $query,
        int $currentLanguageId,
    ): array {
        $posts = Post::query()
            ->select(['id', 'type_id', 'author_id', 'updated_at'])
            ->with([
                'translations:id,post_id,language_id,title,slug,status,published_at',
                'type:id,slug',
                'type.translations:id,content_type_id,language_id,name',
            ])
            ->when(
                $isAuthorScoped,
                fn (Builder $builder) => $builder->where('author_id', $user->id),
            )
            ->whereHas(
                'translations',
                fn (Builder $builder) => $builder->whereRaw("LOWER(title) LIKE ? ESCAPE '\\'", [$needle]),
            )
            ->orderByDesc('updated_at')
            ->orderByDesc('id')
            ->limit(self::MAX_ITEMS_PER_GROUP)
            ->get();

        return array_values(
            $posts
                ->map(function (Post $post) use ($query, $currentLanguageId): array {
                    $translation = $post->translations->first(
                        fn (PostTranslation $tr): bool => $tr->language_id === $currentLanguageId
                            && $this->matchesQuery($tr->title, $query),
                    ) ?? $post->translations->first(
                        fn (PostTranslation $tr): bool => $this->matchesQuery($tr->title, $query),
                    ) ?? $post->translations->firstWhere('language_id', $currentLanguageId)
                        ?? $post->translations->first();

                    $typeTranslation = $post->type->translations->firstWhere('language_id', $currentLanguageId)
                        ?? $post->type->translations->first();

                    $subtitle = ($typeTranslation !== null && trim($typeTranslation->name) !== '')
                        ? $typeTranslation->name
                        : ucfirst($post->type->slug);

                    return [
                        'id' => "post:{$post->id}",
                        'title' => ($translation !== null && trim($translation->title) !== '')
                            ? $translation->title
                            : '(Tanpa judul)',
                        'subtitle' => $subtitle,
                        'badge' => $this->formatPostStatus($translation),
                        'href' => route('admin.posts.edit', $post->id, false),
                    ];
                })
                ->all(),
        );
    }

    /**
     * @return list<array{id: string, title: string, subtitle: string, badge: string, href: string}>
     */
    private function searchPages(
        string $needle,
        string $query,
        int $currentLanguageId,
        bool $canUseCodeMode,
    ): array {
        $pages = Page::query()
            ->select(['id', 'mode', 'updated_at'])
            ->with(['translations:id,page_id,language_id,title,slug,status'])
            ->whereHas(
                'translations',
                fn (Builder $builder) => $builder->whereRaw("LOWER(title) LIKE ? ESCAPE '\\'", [$needle]),
            )
            ->orderByDesc('updated_at')
            ->orderByDesc('id')
            ->limit(self::MAX_ITEMS_PER_GROUP)
            ->get();

        return array_values(
            $pages
                ->map(function (Page $page) use ($query, $currentLanguageId, $canUseCodeMode): array {
                    $translation = $page->translations->first(
                        fn (PageTranslation $tr): bool => $tr->language_id === $currentLanguageId
                            && $this->matchesQuery($tr->title, $query),
                    ) ?? $page->translations->first(
                        fn (PageTranslation $tr): bool => $this->matchesQuery($tr->title, $query),
                    ) ?? $page->translations->firstWhere('language_id', $currentLanguageId)
                        ?? $page->translations->first();

                    $rawTitle = ($translation !== null && trim($translation->title) !== '')
                        ? $translation->title
                        : '';

                    $href = ($page->mode === PageMode::Code && ! $canUseCodeMode)
                        ? route('admin.pages.index', $rawTitle !== '' ? ['search' => $rawTitle] : [], false)
                        : route('admin.pages.edit', $page->id, false);

                    return [
                        'id' => "page:{$page->id}",
                        'title' => $rawTitle !== '' ? $rawTitle : '(Tanpa judul)',
                        'subtitle' => 'Halaman Statis',
                        'badge' => $this->formatPageStatus($translation),
                        'href' => $href,
                    ];
                })
                ->all(),
        );
    }

    /**
     * @return list<array{id: string, title: string, subtitle: string, badge: string, href: string}>
     */
    private function searchMedia(User $user, bool $isAuthorScoped, string $needle): array
    {
        $mediaItems = Media::query()
            ->when($isAuthorScoped, function (Builder $builder) use ($user): void {
                $builder->where(function (Builder $scope) use ($user): void {
                    $scope->where(function (Builder $libraryScope) use ($user): void {
                        $libraryScope->where('model_type', MediaLibraryItem::class)
                            ->whereExists(function (QueryBuilder $exists) use ($user): void {
                                $exists->selectRaw('1')
                                    ->from('media_library_items')
                                    ->whereColumn('media_library_items.id', 'media.model_id')
                                    ->where('media_library_items.uploaded_by', $user->id);
                            });
                    })->orWhere(function (Builder $postScope) use ($user): void {
                        $postScope->where('model_type', Post::class)
                            ->whereExists(function (QueryBuilder $exists) use ($user): void {
                                $exists->selectRaw('1')
                                    ->from('posts')
                                    ->whereColumn('posts.id', 'media.model_id')
                                    ->where('posts.author_id', $user->id);
                            });
                    });
                });
            })
            ->where(function (Builder $builder) use ($needle): void {
                $builder->whereRaw("LOWER(file_name) LIKE ? ESCAPE '\\'", [$needle])
                    ->orWhereRaw("LOWER(name) LIKE ? ESCAPE '\\'", [$needle])
                    ->orWhere(function (Builder $libraryMatch) use ($needle): void {
                        $libraryMatch->where('model_type', MediaLibraryItem::class)
                            ->whereExists(function (QueryBuilder $exists) use ($needle): void {
                                $exists->selectRaw('1')
                                    ->from('media_library_items')
                                    ->whereColumn('media_library_items.id', 'media.model_id')
                                    ->whereRaw("LOWER(media_library_items.title) LIKE ? ESCAPE '\\'", [$needle]);
                            });
                    });
            })
            ->orderByDesc('id')
            ->limit(self::MAX_ITEMS_PER_GROUP)
            ->get();

        if ($mediaItems->isEmpty()) {
            return [];
        }

        $libraryIds = $mediaItems
            ->where('model_type', MediaLibraryItem::class)
            ->pluck('model_id')
            ->all();

        /** @var array<int, ?string> $libraryTitles */
        $libraryTitles = $libraryIds === []
            ? []
            : MediaLibraryItem::query()
                ->whereIn('id', $libraryIds)
                ->pluck('title', 'id')
                ->all();

        return array_values(
            $mediaItems
                ->map(function (Media $media) use ($libraryTitles): array {
                    $libraryTitle = $media->model_type === MediaLibraryItem::class
                        ? ($libraryTitles[(int) $media->model_id] ?? null)
                        : null;

                    $title = ($libraryTitle !== null && trim($libraryTitle) !== '')
                        ? $libraryTitle
                        : $media->file_name;

                    return [
                        'id' => "media:{$media->id}",
                        'title' => $title,
                        'subtitle' => $media->file_name,
                        'badge' => $media->mime_type === 'application/pdf' ? 'PDF' : 'Gambar',
                        'href' => route('admin.media.index', ['search' => $media->file_name], false),
                    ];
                })
                ->all(),
        );
    }

    /**
     * @return list<array{id: string, title: string, subtitle: string, badge: string, href: string}>
     */
    private function searchMenus(string $needle, string $query, int $currentLanguageId): array
    {
        $menuItems = MenuItem::query()
            ->with(['menu', 'translations'])
            ->where(function (Builder $builder) use ($needle): void {
                $builder->whereHas(
                    'translations',
                    fn (Builder $sub) => $sub->whereRaw("LOWER(label) LIKE ? ESCAPE '\\'", [$needle]),
                )->orWhereHas(
                    'menu',
                    fn (Builder $sub) => $sub->whereRaw("LOWER(name) LIKE ? ESCAPE '\\'", [$needle]),
                );
            })
            ->orderBy('sort_order')
            ->orderBy('id')
            ->limit(self::MAX_ITEMS_PER_GROUP)
            ->get();

        $menusHref = route('admin.menus.index', [], false);

        return array_values(
            $menuItems
                ->map(function (MenuItem $menuItem) use ($query, $currentLanguageId, $menusHref): array {
                    $translation = $menuItem->translations->first(
                        fn (MenuItemTranslation $tr): bool => $tr->language_id === $currentLanguageId
                            && $this->matchesQuery($tr->label, $query),
                    ) ?? $menuItem->translations->first(
                        fn (MenuItemTranslation $tr): bool => $this->matchesQuery($tr->label, $query),
                    ) ?? $menuItem->translations->firstWhere('language_id', $currentLanguageId)
                        ?? $menuItem->translations->first();

                    $menu = $menuItem->menu;

                    return [
                        'id' => "menu-item:{$menuItem->id}",
                        'title' => ($translation !== null && trim($translation->label) !== '')
                            ? $translation->label
                            : '(Tanpa judul)',
                        'subtitle' => $menu->name,
                        'badge' => $menu->location === MenuLocation::Footer ? 'Menu Footer' : 'Menu Header',
                        'href' => $menusHref,
                    ];
                })
                ->all(),
        );
    }

    private function matchesQuery(?string $value, string $query): bool
    {
        if ($value === null || $value === '') {
            return false;
        }

        return mb_stripos($value, $query) !== false;
    }

    private function formatPostStatus(?PostTranslation $translation): string
    {
        if ($translation === null) {
            return 'Draf';
        }

        if ($translation->status === PostStatus::Published) {
            if ($translation->published_at !== null && $translation->published_at->isFuture()) {
                return 'Terjadwal';
            }

            return 'Terbit';
        }

        return 'Draf';
    }

    private function formatPageStatus(?PageTranslation $translation): string
    {
        return match ($translation?->status) {
            PostStatus::Published->value => 'Terbit',
            'Scheduled' => 'Terjadwal',
            default => 'Draf',
        };
    }
}
