<?php

declare(strict_types=1);

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\AwardRequest;
use App\Models\Award;
use App\Models\AwardTranslation;
use App\Models\Language;
use App\Services\Media\MediaReferenceGuard;
use App\Support\PublicLayoutProps;
use Illuminate\Http\RedirectResponse;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;
use Inertia\Response;

class AwardController extends Controller
{
    public function index(): Response
    {
        return Inertia::render('admin/awards/index', [
            'awards' => Award::query()->orderBy('sort_order')->orderBy('id')->get(),
        ]);
    }

    public function create(): Response
    {
        return Inertia::render('admin/awards/form', [
            'languages' => $this->languages(),
        ]);
    }

    public function store(AwardRequest $request, MediaReferenceGuard $mediaReferenceGuard): RedirectResponse
    {
        $data = $request->validated();

        DB::transaction(function () use ($data, $mediaReferenceGuard): void {
            $default = $this->defaultTranslation($data['translations']);
            $award = Award::create([
                'title' => $default['title'],
                'description' => $default['description'] ?? null,
                'image_path' => $data['image_path'] ?? null,
                'year' => $data['year'] ?? null,
                'link' => $data['link'] ?? null,
                'sort_order' => $data['sort_order'],
            ]);

            $this->syncTranslations($award, $data['translations']);
            $mediaReferenceGuard->lockValidateAndPromote($data);
        });

        PublicLayoutProps::flushCache();

        return to_route('admin.awards.index');
    }

    public function edit(Award $award): Response
    {
        $award->load('translations');

        return Inertia::render('admin/awards/form', [
            'award' => $this->awardData($award),
            'languages' => $this->languages(),
        ]);
    }

    public function update(AwardRequest $request, Award $award, MediaReferenceGuard $mediaReferenceGuard): RedirectResponse
    {
        $data = $request->validated();

        DB::transaction(function () use ($data, $award, $mediaReferenceGuard): void {
            $default = $this->defaultTranslation($data['translations']);
            $award->update([
                'title' => $default['title'],
                'description' => $default['description'] ?? null,
                'image_path' => $data['image_path'] ?? null,
                'year' => $data['year'] ?? null,
                'link' => $data['link'] ?? null,
                'sort_order' => $data['sort_order'],
            ]);

            $this->syncTranslations($award, $data['translations']);
            $mediaReferenceGuard->lockValidateAndPromote($data);
        });

        PublicLayoutProps::flushCache();

        return to_route('admin.awards.index');
    }

    public function destroy(Award $award): RedirectResponse
    {
        $award->delete();
        PublicLayoutProps::flushCache();

        return to_route('admin.awards.index');
    }

    /** @return list<array{id: int, code: string, name: string}> */
    private function languages(): array
    {
        return array_values(Language::active()
            ->get(['id', 'code', 'name'])
            ->map(fn (Language $language): array => [
                'id' => $language->id,
                'code' => $language->code,
                'name' => $language->name,
            ])
            ->all());
    }

    /** @return array<string, mixed> */
    private function awardData(Award $award): array
    {
        return [
            'id' => $award->id,
            'image_path' => $award->image_path,
            'year' => $award->year,
            'link' => $award->link,
            'sort_order' => $award->sort_order,
            'translations' => $award->translations
                ->map(fn (AwardTranslation $translation): array => [
                    'language_id' => $translation->language_id,
                    'title' => $translation->title,
                    'description' => $translation->description,
                ])
                ->values()
                ->all(),
        ];
    }

    /**
     * @param  list<array{language_id: int, title: string, description?: ?string}>  $translations
     * @return array{title: string, description?: ?string}
     */
    private function defaultTranslation(array $translations): array
    {
        $defaultLanguageId = Language::defaultModel()->id;
        $match = collect($translations)->firstWhere('language_id', $defaultLanguageId);

        return $match ?? $translations[0];
    }

    /**
     * @param  list<array{language_id: int, title: string, description?: ?string}>  $translations
     */
    private function syncTranslations(Award $award, array $translations): void
    {
        foreach ($translations as $translation) {
            $award->translations()->updateOrCreate(
                ['language_id' => $translation['language_id']],
                [
                    'title' => $translation['title'],
                    'description' => $translation['description'] ?? null,
                ],
            );
        }
    }
}
