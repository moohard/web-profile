<?php

declare(strict_types=1);

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\InnovationRequest;
use App\Models\Innovation;
use App\Models\InnovationTranslation;
use App\Models\Language;
use App\Services\Media\MediaReferenceGuard;
use App\Support\PublicLayoutProps;
use Illuminate\Http\RedirectResponse;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;
use Inertia\Response;

class InnovationController extends Controller
{
    public function index(): Response
    {
        return Inertia::render('admin/innovations/index', [
            'innovations' => Innovation::query()->orderBy('sort_order')->orderBy('id')->get(),
        ]);
    }

    public function create(): Response
    {
        return Inertia::render('admin/innovations/form', [
            'languages' => $this->languages(),
        ]);
    }

    public function store(InnovationRequest $request, MediaReferenceGuard $mediaReferenceGuard): RedirectResponse
    {
        $data = $request->validated();

        DB::transaction(function () use ($data, $mediaReferenceGuard): void {
            $default = $this->defaultTranslation($data['translations']);
            $innovation = Innovation::create([
                'title' => $default['title'],
                'icon' => $data['icon'],
                'link' => $data['link'] ?? null,
                'sort_order' => $data['sort_order'],
            ]);

            $this->syncTranslations($innovation, $data['translations']);
            $mediaReferenceGuard->lockValidateAndPromote($data);
        });

        PublicLayoutProps::flushCache();

        return to_route('admin.innovations.index');
    }

    public function edit(Innovation $innovation): Response
    {
        $innovation->load('translations');

        return Inertia::render('admin/innovations/form', [
            'innovation' => $this->innovationData($innovation),
            'languages' => $this->languages(),
        ]);
    }

    public function update(
        InnovationRequest $request,
        Innovation $innovation,
        MediaReferenceGuard $mediaReferenceGuard,
    ): RedirectResponse {
        $data = $request->validated();

        DB::transaction(function () use ($data, $innovation, $mediaReferenceGuard): void {
            $default = $this->defaultTranslation($data['translations']);
            $innovation->update([
                'title' => $default['title'],
                'icon' => $data['icon'],
                'link' => $data['link'] ?? null,
                'sort_order' => $data['sort_order'],
            ]);

            $this->syncTranslations($innovation, $data['translations']);
            $mediaReferenceGuard->lockValidateAndPromote($data);
        });

        PublicLayoutProps::flushCache();

        return to_route('admin.innovations.index');
    }

    public function destroy(Innovation $innovation): RedirectResponse
    {
        $innovation->delete();
        PublicLayoutProps::flushCache();

        return to_route('admin.innovations.index');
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
    private function innovationData(Innovation $innovation): array
    {
        return [
            'id' => $innovation->id,
            'icon' => $innovation->icon,
            'link' => $innovation->link,
            'sort_order' => $innovation->sort_order,
            'translations' => $innovation->translations
                ->map(fn (InnovationTranslation $translation): array => [
                    'language_id' => $translation->language_id,
                    'title' => $translation->title,
                ])
                ->values()
                ->all(),
        ];
    }

    /**
     * @param  list<array{language_id: int, title: string}>  $translations
     * @return array{title: string}
     */
    private function defaultTranslation(array $translations): array
    {
        $defaultLanguageId = Language::defaultModel()->id;
        $match = collect($translations)->firstWhere('language_id', $defaultLanguageId);

        return $match ?? $translations[0];
    }

    /**
     * @param  list<array{language_id: int, title: string}>  $translations
     */
    private function syncTranslations(Innovation $innovation, array $translations): void
    {
        foreach ($translations as $translation) {
            $innovation->translations()->updateOrCreate(
                ['language_id' => $translation['language_id']],
                ['title' => $translation['title']],
            );
        }
    }
}
