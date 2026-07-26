<?php

declare(strict_types=1);

namespace Database\Seeders;

use App\Actions\Widgets\SyncWidgetPlacements;
use App\Enums\PlacementScope;
use App\Enums\WidgetPosition;
use App\Models\Language;
use App\Models\Widget;
use App\Models\WidgetTranslation;
use Illuminate\Database\Seeder;
use Illuminate\Support\Collection;

/**
 * Contoh 2 widget aktif (sistem widget sudah terpasang di layout tapi belum
 * pernah diisi): "Layanan Bantuan Hukum" (AfterContent, semua halaman) dan
 * "Tetap Terhubung" (Footer, semua halaman). Idempotent — aman dijalankan
 * ulang (dicocokkan lewat judul terjemahan ID sebagai marker).
 */
class WidgetSeeder extends Seeder
{
    public function run(): void
    {
        $languages = Language::query()->get()->keyBy('code');

        if (! $languages->has('id')) {
            return;
        }

        $this->upsertWidget(
            markerTitle: 'Layanan Bantuan Hukum',
            languages: $languages,
            translations: [
                'id' => [
                    'title' => 'Layanan Bantuan Hukum',
                    'content' => <<<'HTML'
                        <div class="mt-3 rounded-[1.25rem] border border-[var(--hairline)] bg-[var(--paper)] p-6 sm:p-8">
                            <h3 class="font-display text-xl font-semibold sm:text-2xl">Butuh pendampingan hukum tapi tidak mampu membayar advokat?</h3>
                            <p class="mt-2 text-sm leading-relaxed text-muted-foreground">Pos Bantuan Hukum (Posbakum) menyediakan konsultasi dan pendampingan gratis bagi masyarakat tidak mampu di lingkungan Pengadilan Agama Penajam.</p>
                            <a href="/posbakum" class="mt-5 inline-flex items-center gap-2 rounded-full bg-[var(--color-accent-gold)] px-5 py-2.5 text-sm font-bold text-[var(--color-accent-gold-foreground)]">Pelajari Posbakum</a>
                        </div>
                        HTML,
                ],
                'en' => [
                    'title' => 'Legal Aid Service',
                    'content' => <<<'HTML'
                        <div class="mt-3 rounded-[1.25rem] border border-[var(--hairline)] bg-[var(--paper)] p-6 sm:p-8">
                            <h3 class="font-display text-xl font-semibold sm:text-2xl">Need legal assistance but cannot afford a lawyer?</h3>
                            <p class="mt-2 text-sm leading-relaxed text-muted-foreground">The Legal Aid Post (Posbakum) offers free consultation and legal assistance for underprivileged citizens at Penajam Religious Court.</p>
                            <a href="/posbakum" class="mt-5 inline-flex items-center gap-2 rounded-full bg-[var(--color-accent-gold)] px-5 py-2.5 text-sm font-bold text-[var(--color-accent-gold-foreground)]">Learn about Posbakum</a>
                        </div>
                        HTML,
                ],
            ],
            placements: [
                [
                    'position' => WidgetPosition::AfterContent->value,
                    'scope' => PlacementScope::All->value,
                    'sort_order' => 0,
                    'targets' => [],
                ],
            ],
        );

        $this->upsertWidget(
            markerTitle: 'Tetap Terhubung',
            languages: $languages,
            translations: [
                'id' => [
                    'title' => 'Tetap Terhubung',
                    'content' => <<<'HTML'
                        <div class="mt-3 rounded-2xl border border-white/15 bg-white/5 p-5">
                            <h4 class="font-display text-base font-semibold text-white">Ingin bertanya langsung ke kami?</h4>
                            <p class="mt-1.5 text-xs leading-relaxed text-white/60">Tim kami siap membantu pertanyaan seputar layanan, prosedur, dan jadwal sidang.</p>
                            <div class="mt-4 flex flex-wrap gap-2">
                                <a href="/kontak" class="inline-flex items-center gap-1.5 rounded-full border border-white/20 px-4 py-2 text-xs font-semibold text-white transition-colors hover:border-[var(--color-accent-gold)]/60 hover:text-[var(--color-accent-gold)]">Hubungi Kami</a>
                                <a href="/peta-situs" class="inline-flex items-center gap-1.5 rounded-full border border-white/20 px-4 py-2 text-xs font-semibold text-white transition-colors hover:border-[var(--color-accent-gold)]/60 hover:text-[var(--color-accent-gold)]">Peta Situs</a>
                            </div>
                        </div>
                        HTML,
                ],
                'en' => [
                    'title' => 'Stay Connected',
                    'content' => <<<'HTML'
                        <div class="mt-3 rounded-2xl border border-white/15 bg-white/5 p-5">
                            <h4 class="font-display text-base font-semibold text-white">Want to reach us directly?</h4>
                            <p class="mt-1.5 text-xs leading-relaxed text-white/60">Our team is ready to help with questions about services, procedures, and court schedules.</p>
                            <div class="mt-4 flex flex-wrap gap-2">
                                <a href="/kontak" class="inline-flex items-center gap-1.5 rounded-full border border-white/20 px-4 py-2 text-xs font-semibold text-white transition-colors hover:border-[var(--color-accent-gold)]/60 hover:text-[var(--color-accent-gold)]">Contact Us</a>
                                <a href="/peta-situs" class="inline-flex items-center gap-1.5 rounded-full border border-white/20 px-4 py-2 text-xs font-semibold text-white transition-colors hover:border-[var(--color-accent-gold)]/60 hover:text-[var(--color-accent-gold)]">Sitemap</a>
                            </div>
                        </div>
                        HTML,
                ],
            ],
            placements: [
                [
                    'position' => WidgetPosition::Footer->value,
                    'scope' => PlacementScope::All->value,
                    'sort_order' => 0,
                    'targets' => [],
                ],
            ],
        );
    }

    /**
     * @param  Collection<string, Language>  $languages
     * @param  array<string, array{title: string, content: string}>  $translations
     * @param  list<array{position: string, scope: string, sort_order: int, targets: list<array{target_type: string, target_ref: ?string}>}>  $placements
     */
    private function upsertWidget(string $markerTitle, Collection $languages, array $translations, array $placements): void
    {
        $idLanguage = $languages->get('id');

        $widget = WidgetTranslation::query()
            ->where('language_id', $idLanguage->id)
            ->where('title', $markerTitle)
            ->first()?->widget
            ?? Widget::query()->create(['type' => 'HtmlWidget', 'is_active' => true]);

        foreach ($translations as $code => $data) {
            $language = $languages->get($code);

            if (! $language) {
                continue;
            }

            WidgetTranslation::query()->updateOrCreate(
                ['widget_id' => $widget->id, 'language_id' => $language->id],
                ['title' => $data['title'], 'content' => $data['content']],
            );
        }

        app(SyncWidgetPlacements::class)($widget, $placements);
    }
}
