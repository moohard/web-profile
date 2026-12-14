<?php

declare(strict_types=1);

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\HomepageLinkRequest;
use App\Models\HomepageLink;
use App\Models\HomepageLinkTranslation;
use App\Models\Language;
use App\Services\Media\MediaReferenceGuard;
use App\Support\PublicLayoutProps;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Inertia\Inertia;
use Inertia\Response;

class HomepageLinkController extends Controller
{
    public function index(): Response
    {
        return Inertia::render('admin/homepage-links/index', [
            'links' => HomepageLink::query()
                ->orderBy('group')
                ->orderBy('sort_order')
                ->orderBy('id')
                ->get(),
        ]);
    }

    public function create(): Response
    {
        return Inertia::render('admin/homepage-links/form', [
            'languages' => $this->languages(),
        ]);
    }

    public function uploadDocument(): JsonResponse
    {
        $validated = request()->validate([
            'file' => ['required', 'file', 'mimes:pdf,doc,docx,xls,xlsx', 'max:10240'],
        ]);

        $file = $validated['file'];
        abort_unless($file instanceof UploadedFile, 422, 'Berkas tidak valid.');

        $path = $file->store('homepage-documents', 'public');

        abort_unless(is_string($path), 500, 'Gagal menyimpan berkas.');

        return response()->json(['url' => Storage::disk('public')->url($path)]);
    }

    public function store(HomepageLinkRequest $request, MediaReferenceGuard $mediaReferenceGuard): RedirectResponse
    {
        $data = $request->validated();

        DB::transaction(function () use ($data, $mediaReferenceGuard): void {
            $default = $this->defaultTranslation($data['translations']);
            $link = HomepageLink::create([
                'group' => $data['group'],
                'title' => $default['title'],
                'description' => $default['description'] ?? null,
                'url' => $data['url'],
                'icon' => $data['icon'] ?? null,
                'cta_label' => $default['cta_label'] ?? null,
                'badge' => $data['badge'] ?? null,
                'accent' => $data['accent'] ?? null,
                'tier' => $data['tier'] ?? null,
                'is_external' => $data['is_external'],
                'is_active' => $data['is_active'],
                'sort_order' => $data['sort_order'],
            ]);

            $this->syncTranslations($link, $data['translations']);
            $mediaReferenceGuard->lockValidateAndPromote(['url' => $data['url']]);
        });

        PublicLayoutProps::flushCache();

        return to_route('admin.homepage-links.index');
    }

    public function edit(HomepageLink $homepageLink): Response
    {
        $homepageLink->load('translations');

        return Inertia::render('admin/homepage-links/form', [
            'link' => $this->linkData($homepageLink),
            'languages' => $this->languages(),
        ]);
    }

    public function update(
        HomepageLinkRequest $request,
        HomepageLink $homepageLink,
        MediaReferenceGuard $mediaReferenceGuard,
    ): RedirectResponse {
        $data = $request->validated();

        DB::transaction(function () use ($data, $homepageLink, $mediaReferenceGuard): void {
            $default = $this->defaultTranslation($data['translations']);
            $homepageLink->update([
                'group' => $data['group'],
                'title' => $default['title'],
                'description' => $default['description'] ?? null,
                'url' => $data['url'],
                'icon' => $data['icon'] ?? null,
                'cta_label' => $default['cta_label'] ?? null,
                'badge' => $data['badge'] ?? null,
                'accent' => $data['accent'] ?? null,
                'tier' => $data['tier'] ?? null,
                'is_external' => $data['is_external'],
                'is_active' => $data['is_active'],
                'sort_order' => $data['sort_order'],
            ]);

            $this->syncTranslations($homepageLink, $data['translations']);
            $mediaReferenceGuard->lockValidateAndPromote(['url' => $data['url']]);
        });

        PublicLayoutProps::flushCache();

        return to_route('admin.homepage-links.index');
    }

    public function destroy(HomepageLink $homepageLink): RedirectResponse
    {
        $homepageLink->delete();
        PublicLayoutProps::flushCache();

        return to_route('admin.homepage-links.index');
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
    private function linkData(HomepageLink $link): array
    {
        return [
            'id' => $link->id,
            'group' => $link->group,
            'url' => $link->url,
            'icon' => $link->icon,
            'badge' => $link->badge,
            'accent' => $link->accent,
            'tier' => $link->tier,
            'is_external' => $link->is_external,
            'is_active' => $link->is_active,
            'sort_order' => $link->sort_order,
            'translations' => $link->translations
                ->map(fn (HomepageLinkTranslation $translation): array => [
                    'language_id' => $translation->language_id,
                    'title' => $translation->title,
                    'description' => $translation->description,
                    'cta_label' => $translation->cta_label,
                ])
                ->values()
                ->all(),
        ];
    }

    /**
     * @param  list<array{language_id: int, title: string, description?: ?string, cta_label?: ?string}>  $translations
     * @return array{title: string, description?: ?string, cta_label?: ?string}
     */
    private function defaultTranslation(array $translations): array
    {
        $defaultLanguageId = Language::defaultModel()->id;
        $match = collect($translations)->firstWhere('language_id', $defaultLanguageId);

        return $match ?? $translations[0];
    }

    /**
     * @param  list<array{language_id: int, title: string, description?: ?string, cta_label?: ?string}>  $translations
     */
    private function syncTranslations(HomepageLink $link, array $translations): void
    {
        foreach ($translations as $translation) {
            $link->translations()->updateOrCreate(
                ['language_id' => $translation['language_id']],
                [
                    'title' => $translation['title'],
                    'description' => $translation['description'] ?? null,
                    'cta_label' => $translation['cta_label'] ?? null,
                ],
            );
        }
    }
}
