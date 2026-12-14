<?php

declare(strict_types=1);

namespace App\Http\Controllers\Admin;

use App\Actions\Widgets\SyncWidgetPlacements;
use App\Enums\PlacementScope;
use App\Enums\WidgetPosition;
use App\Enums\WidgetType;
use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\WidgetRequest;
use App\Models\ContentType;
use App\Models\Language;
use App\Models\Page;
use App\Models\PageTranslation;
use App\Models\Post;
use App\Models\PostTranslation;
use App\Models\Widget;
use App\Models\WidgetPlacementTarget;
use App\Models\WidgetTranslation;
use App\Services\Media\MediaReferenceGuard;
use App\Support\PublicLayoutProps;
use Illuminate\Http\RedirectResponse;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;
use Inertia\Response;

class WidgetController extends Controller
{
    public function index(): Response
    {
        $this->authorize('viewAny', Widget::class);

        $currentLangId = Language::current()->id;

        $pageTargets = Page::query()
            ->with(['translations' => fn ($q) => $q->where('language_id', $currentLangId)])
            ->get()
            ->map(function (Page $page): array {
                $tr = $page->translations->first()
                    ?? PageTranslation::query()->where('page_id', $page->id)->first();

                return [
                    'id' => (string) $page->id,
                    'title' => $tr !== null && $tr->title !== '' ? $tr->title : "Halaman #{$page->id}",
                ];
            })
            ->values()
            ->all();

        $postTargets = Post::query()
            ->with(['type', 'translations' => fn ($q) => $q->where('language_id', $currentLangId)])
            ->latest('updated_at')
            ->limit(200)
            ->get()
            ->map(function (Post $post): array {
                $tr = $post->translations->first()
                    ?? PostTranslation::query()->where('post_id', $post->id)->first();

                return [
                    'id' => (string) $post->id,
                    'title' => $tr !== null && $tr->title !== '' ? $tr->title : "Konten #{$post->id}",
                    'typeName' => $post->type->slug ?? '',
                ];
            })
            ->values()
            ->all();

        return Inertia::render('admin/widgets/index', [
            'widgets' => Widget::query()
                ->with(['translations.language', 'placements.targets'])
                ->orderByDesc('id')
                ->get()
                ->map(fn (Widget $widget): array => $this->widgetData($widget))
                ->all(),
            'languages' => Language::active()
                ->orderBy('name')
                ->get(['id', 'code', 'name'])
                ->map(fn (Language $language): array => [
                    'id' => $language->id,
                    'code' => $language->code,
                    'name' => $language->name,
                ])
                ->all(),
            'positions' => array_map(fn (WidgetPosition $position): array => [
                'value' => $position->value,
                'label' => $position->label(),
            ], WidgetPosition::cases()),
            'types' => array_map(fn (WidgetType $type): array => [
                'value' => $type->value,
                'label' => $type->label(),
                'usesHtmlContent' => $type->usesHtmlContent(),
            ], WidgetType::cases()),
            'contentTypes' => ContentType::query()
                ->where('is_active', true)
                ->with(['translations' => fn ($query) => $query->where('language_id', $currentLangId)])
                ->orderBy('sort_order')
                ->get()
                ->map(fn (ContentType $type): array => [
                    'id' => $type->id,
                    'name' => $type->translations->first()->name ?? $type->slug,
                ])
                ->all(),
            'pageTargets' => $pageTargets,
            'postTargets' => $postTargets,
            'scopes' => array_map(fn (PlacementScope $scope): array => [
                'value' => $scope->value,
                'label' => $scope->label(),
            ], PlacementScope::cases()),
            'targetTypes' => [
                WidgetPlacementTarget::TYPE_PAGE,
                WidgetPlacementTarget::TYPE_CONTENT_ARCHIVE,
                WidgetPlacementTarget::TYPE_CONTENT_SINGLE,
            ],
        ]);
    }

    public function store(
        WidgetRequest $request,
        SyncWidgetPlacements $syncPlacements,
        MediaReferenceGuard $mediaReferenceGuard,
    ): RedirectResponse {
        $this->authorize('create', Widget::class);

        $data = $request->validated();

        DB::transaction(function () use ($data, $syncPlacements, $mediaReferenceGuard): void {
            $widget = Widget::query()->create([
                'type' => $data['type'],
                'config' => $data['config'] ?? null,
                'is_active' => $data['is_active'],
            ]);

            $this->syncTranslations($widget, $data['translations']);
            $syncPlacements($widget, $data['placements']);
            $mediaReferenceGuard->lockValidateAndPromote([
                'config' => $data['config'] ?? null,
                'translations' => $data['translations'],
            ]);
        });

        PublicLayoutProps::flushCache();
        Inertia::flash('toast', ['type' => 'success', 'message' => 'Widget berhasil dibuat.']);

        return to_route('admin.widgets.index');
    }

    public function update(
        WidgetRequest $request,
        Widget $widget,
        SyncWidgetPlacements $syncPlacements,
        MediaReferenceGuard $mediaReferenceGuard,
    ): RedirectResponse {
        $this->authorize('update', $widget);

        $data = $request->validated();

        DB::transaction(function () use ($data, $syncPlacements, $widget, $mediaReferenceGuard): void {
            $widget->update([
                'type' => $data['type'],
                'config' => $data['config'] ?? null,
                'is_active' => $data['is_active'],
            ]);

            $this->syncTranslations($widget, $data['translations']);
            $syncPlacements($widget, $data['placements']);
            $mediaReferenceGuard->lockValidateAndPromote([
                'config' => $data['config'] ?? null,
                'translations' => $data['translations'],
            ]);
        });

        PublicLayoutProps::flushCache();
        Inertia::flash('toast', ['type' => 'success', 'message' => 'Widget berhasil diperbarui.']);

        return to_route('admin.widgets.index');
    }

    public function destroy(Widget $widget): RedirectResponse
    {
        $this->authorize('delete', $widget);

        $widget->delete();

        PublicLayoutProps::flushCache();
        Inertia::flash('toast', ['type' => 'success', 'message' => 'Widget berhasil dihapus.']);

        return to_route('admin.widgets.index');
    }

    /**
     * @param  list<array{language_id: int, title: ?string, content: ?string}>  $translations
     */
    private function syncTranslations(Widget $widget, array $translations): void
    {
        $languageIds = array_column($translations, 'language_id');
        $widget->translations()->whereNotIn('language_id', $languageIds)->delete();

        foreach ($translations as $translation) {
            WidgetTranslation::query()->updateOrCreate(
                ['widget_id' => $widget->id, 'language_id' => $translation['language_id']],
                ['title' => $translation['title'], 'content' => $translation['content']],
            );
        }
    }

    /**
     * @return array<string, mixed>
     */
    private function widgetData(Widget $widget): array
    {
        return [
            'id' => $widget->id,
            'type' => $widget->type,
            'config' => $widget->config,
            'is_active' => $widget->is_active,
            'translations' => $widget->translations->map(fn (WidgetTranslation $translation): array => [
                'language_id' => $translation->language_id,
                'language_code' => $translation->language?->code,
                'title' => $translation->title,
                'content' => $translation->content,
            ])->values()->all(),
            'placements' => $widget->placements->map(fn ($placement): array => [
                'id' => $placement->id,
                'position' => $placement->position->value,
                'scope' => $placement->scope->value,
                'sort_order' => $placement->sort_order,
                'targets' => $placement->targets->map(fn (WidgetPlacementTarget $target): array => [
                    'target_type' => $target->target_type,
                    'target_ref' => $target->target_ref,
                ])->values()->all(),
            ])->values()->all(),
        ];
    }
}
