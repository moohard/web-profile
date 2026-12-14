<?php

declare(strict_types=1);

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\BannerRequest;
use App\Models\Banner;
use App\Models\BannerTranslation;
use App\Models\Language;
use App\Services\Media\MediaReferenceGuard;
use App\Support\PublicLayoutProps;
use Illuminate\Http\RedirectResponse;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;
use Inertia\Response;

class BannerController extends Controller
{
    public function index(): Response
    {
        return Inertia::render('admin/banners/index', [
            'banners' => Banner::query()
                ->with('translations')
                ->orderBy('sort_order')
                ->orderBy('id')
                ->get()
                ->map(fn (Banner $banner): array => [
                    'id' => $banner->id,
                    'title' => $banner->title,
                    'subtitle' => $banner->subtitle,
                    'eyebrow' => $banner->eyebrow,
                    'image_path' => $banner->image_path,
                    'video_path' => $banner->video_path,
                    'media_type' => $banner->media_type,
                    'cta_text' => $banner->cta_text,
                    'cta_link' => $banner->cta_link,
                    'secondary_cta_text' => $banner->secondary_cta_text,
                    'secondary_cta_link' => $banner->secondary_cta_link,
                    'is_active' => (bool) $banner->is_active,
                    'sort_order' => $banner->sort_order,
                ]),
        ]);
    }

    public function create(): Response
    {
        return Inertia::render('admin/banners/form', [
            'languages' => $this->languages(),
        ]);
    }

    public function store(BannerRequest $request, MediaReferenceGuard $mediaReferenceGuard): RedirectResponse
    {
        $data = $request->validated();

        DB::transaction(function () use ($data, $mediaReferenceGuard): void {
            $default = $this->defaultTranslation($data['translations']);
            $banner = Banner::create([
                'title' => $default['title'],
                'subtitle' => $default['subtitle'] ?? null,
                'eyebrow' => $default['eyebrow'] ?? null,
                'image_path' => $data['image_path'] ?? null,
                'video_path' => $data['video_path'] ?? null,
                'media_type' => $data['media_type'] ?? 'image',
                'cta_text' => $default['cta_text'] ?? null,
                'cta_link' => $data['cta_link'] ?? null,
                'secondary_cta_text' => $default['secondary_cta_text'] ?? null,
                'secondary_cta_link' => $data['secondary_cta_link'] ?? null,
                'is_active' => (bool) ($data['is_active'] ?? true),
                'sort_order' => $data['sort_order'],
            ]);

            $this->syncTranslations($banner, $data['translations']);
            $mediaReferenceGuard->lockValidateAndPromote($data);
        });

        PublicLayoutProps::flushCache();

        return to_route('admin.banners.index');
    }

    public function edit(Banner $banner): Response
    {
        $banner->load('translations');

        return Inertia::render('admin/banners/form', [
            'banner' => $this->bannerData($banner),
            'languages' => $this->languages(),
        ]);
    }

    public function update(BannerRequest $request, Banner $banner, MediaReferenceGuard $mediaReferenceGuard): RedirectResponse
    {
        $data = $request->validated();

        DB::transaction(function () use ($data, $banner, $mediaReferenceGuard): void {
            $default = $this->defaultTranslation($data['translations']);
            $banner->update([
                'title' => $default['title'],
                'subtitle' => $default['subtitle'] ?? null,
                'eyebrow' => $default['eyebrow'] ?? null,
                'image_path' => $data['image_path'] ?? null,
                'video_path' => $data['video_path'] ?? null,
                'media_type' => $data['media_type'] ?? 'image',
                'cta_text' => $default['cta_text'] ?? null,
                'cta_link' => $data['cta_link'] ?? null,
                'secondary_cta_text' => $default['secondary_cta_text'] ?? null,
                'secondary_cta_link' => $data['secondary_cta_link'] ?? null,
                'is_active' => (bool) ($data['is_active'] ?? true),
                'sort_order' => $data['sort_order'],
            ]);

            $this->syncTranslations($banner, $data['translations']);
            $mediaReferenceGuard->lockValidateAndPromote($data);
        });

        PublicLayoutProps::flushCache();

        return to_route('admin.banners.index');
    }

    public function destroy(Banner $banner): RedirectResponse
    {
        $banner->delete();
        PublicLayoutProps::flushCache();

        return to_route('admin.banners.index');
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
    private function bannerData(Banner $banner): array
    {
        return [
            'id' => $banner->id,
            'image_path' => $banner->image_path,
            'video_path' => $banner->video_path,
            'media_type' => $banner->media_type,
            'cta_link' => $banner->cta_link,
            'secondary_cta_link' => $banner->secondary_cta_link,
            'is_active' => (bool) $banner->is_active,
            'sort_order' => $banner->sort_order,
            'translations' => $banner->translations
                ->map(fn (BannerTranslation $translation): array => [
                    'language_id' => $translation->language_id,
                    'title' => $translation->title,
                    'subtitle' => $translation->subtitle,
                    'eyebrow' => $translation->eyebrow,
                    'cta_text' => $translation->cta_text,
                    'secondary_cta_text' => $translation->secondary_cta_text,
                ])
                ->values()
                ->all(),
        ];
    }

    /**
     * @param  list<array{language_id: int, title: string, subtitle?: string|null, eyebrow?: string|null, cta_text?: string|null, secondary_cta_text?: string|null}>  $translations
     * @return array{title: string, subtitle?: string|null, eyebrow?: string|null, cta_text?: string|null, secondary_cta_text?: string|null}
     */
    private function defaultTranslation(array $translations): array
    {
        $defaultLanguageId = Language::defaultModel()->id;
        $match = collect($translations)->firstWhere('language_id', $defaultLanguageId);

        return $match ?? $translations[0];
    }

    /**
     * @param  list<array{language_id: int, title: string, subtitle?: string|null, eyebrow?: string|null, cta_text?: string|null, secondary_cta_text?: string|null}>  $translations
     */
    private function syncTranslations(Banner $banner, array $translations): void
    {
        foreach ($translations as $translation) {
            $banner->translations()->updateOrCreate(
                ['language_id' => $translation['language_id']],
                [
                    'title' => $translation['title'],
                    'subtitle' => $translation['subtitle'] ?? null,
                    'eyebrow' => $translation['eyebrow'] ?? null,
                    'cta_text' => $translation['cta_text'] ?? null,
                    'secondary_cta_text' => $translation['secondary_cta_text'] ?? null,
                ],
            );
        }
    }
}
