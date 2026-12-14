<?php

declare(strict_types=1);

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\IntegrityZoneRequest;
use App\Models\IntegrityZone;
use App\Models\IntegrityZoneTranslation;
use App\Models\Language;
use App\Services\Media\MediaReferenceGuard;
use App\Support\PublicLayoutProps;
use Illuminate\Http\RedirectResponse;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;
use Inertia\Response;

class IntegrityZoneController extends Controller
{
    public function index(): Response
    {
        return Inertia::render('admin/integrity-zones/index', [
            'integrityZones' => IntegrityZone::query()->orderBy('sort_order')->orderBy('id')->get(),
        ]);
    }

    public function create(): Response
    {
        return Inertia::render('admin/integrity-zones/form', [
            'languages' => $this->languages(),
        ]);
    }

    public function store(IntegrityZoneRequest $request, MediaReferenceGuard $mediaReferenceGuard): RedirectResponse
    {
        $data = $request->validated();

        DB::transaction(function () use ($data, $mediaReferenceGuard): void {
            $default = $this->defaultTranslation($data['translations']);
            $zone = IntegrityZone::create([
                'title' => $default['title'],
                'image_path' => $data['image_path'] ?? null,
                'link' => $data['link'] ?? null,
                'sort_order' => $data['sort_order'],
            ]);

            $this->syncTranslations($zone, $data['translations']);
            $mediaReferenceGuard->lockValidateAndPromote($data);
        });

        PublicLayoutProps::flushCache();

        return to_route('admin.integrity-zones.index');
    }

    public function edit(IntegrityZone $integrityZone): Response
    {
        $integrityZone->load('translations');

        return Inertia::render('admin/integrity-zones/form', [
            'integrityZone' => $this->zoneData($integrityZone),
            'languages' => $this->languages(),
        ]);
    }

    public function update(
        IntegrityZoneRequest $request,
        IntegrityZone $integrityZone,
        MediaReferenceGuard $mediaReferenceGuard,
    ): RedirectResponse {
        $data = $request->validated();

        DB::transaction(function () use ($data, $integrityZone, $mediaReferenceGuard): void {
            $default = $this->defaultTranslation($data['translations']);
            $integrityZone->update([
                'title' => $default['title'],
                'image_path' => $data['image_path'] ?? null,
                'link' => $data['link'] ?? null,
                'sort_order' => $data['sort_order'],
            ]);

            $this->syncTranslations($integrityZone, $data['translations']);
            $mediaReferenceGuard->lockValidateAndPromote($data);
        });

        PublicLayoutProps::flushCache();

        return to_route('admin.integrity-zones.index');
    }

    public function destroy(IntegrityZone $integrityZone): RedirectResponse
    {
        $integrityZone->delete();
        PublicLayoutProps::flushCache();

        return to_route('admin.integrity-zones.index');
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
    private function zoneData(IntegrityZone $zone): array
    {
        return [
            'id' => $zone->id,
            'image_path' => $zone->image_path,
            'link' => $zone->link,
            'sort_order' => $zone->sort_order,
            'translations' => $zone->translations
                ->map(fn (IntegrityZoneTranslation $translation): array => [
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
    private function syncTranslations(IntegrityZone $zone, array $translations): void
    {
        foreach ($translations as $translation) {
            $zone->translations()->updateOrCreate(
                ['language_id' => $translation['language_id']],
                ['title' => $translation['title']],
            );
        }
    }
}
