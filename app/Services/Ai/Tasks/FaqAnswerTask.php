<?php

declare(strict_types=1);

namespace App\Services\Ai\Tasks;

use App\Enums\AiTask;
use App\Models\Language;
use App\Models\PageTranslation;
use App\Services\Ai\AiClient;
use App\Settings\SiteSettings;
use Illuminate\Support\Str;

class FaqAnswerTask
{
    public function __construct(private AiClient $client) {}

    /**
     * Jawab pertanyaan pengunjung dengan grounding ke konten halaman layanan
     * (retrieval kata kunci sederhana) + data kontak resmi dari Settings.
     *
     * @param  list<array{role: string, content: string}>  $history
     */
    public function answer(string $question, array $history = []): string
    {
        $prompt = "KONTEN SITUS (satu-satunya sumber jawaban):\n\n".$this->retrieveContext($question);

        if ($history !== []) {
            $prompt .= "\n\nRIWAYAT PERCAKAPAN SEBELUMNYA:\n";

            foreach ($history as $turn) {
                $speaker = $turn['role'] === 'assistant' ? 'Asisten' : 'Pengunjung';
                $prompt .= "{$speaker}: {$turn['content']}\n";
            }
        }

        $prompt .= "\nPERTANYAAN PENGUNJUNG: {$question}\n\n".
            'Jawab HANYA berdasarkan KONTEN SITUS di atas, dalam bahasa Indonesia yang santun dan ringkas (maksimal 4 kalimat). '.
            'Jika jawabannya tidak ada di konten, katakan dengan jujur bahwa informasi belum tersedia dan arahkan pengunjung '.
            'menghubungi petugas lewat halaman kontak atau telepon. JANGAN mengarang prosedur, biaya, atau nasihat hukum.';

        return $this->client->task(AiTask::FaqAnswer)->chat($prompt);
    }

    private function retrieveContext(string $question): string
    {
        $keywords = collect(preg_split('/[^\p{L}\p{N}]+/u', Str::lower($question)) ?: [])
            ->filter(fn (string $word): bool => mb_strlen($word) >= 4)
            ->unique()->take(10)->values();

        $languageId = Language::query()->where('code', app()->getLocale())->value('id')
            ?? Language::query()->where('is_default', true)->value('id');

        $scored = PageTranslation::query()
            ->where('language_id', $languageId)
            ->where('status', 'Published')
            ->get(['title', 'content'])
            ->map(function (PageTranslation $page) use ($keywords): array {
                $text = trim(strip_tags((string) ($page->content['html'] ?? '')));
                $haystack = Str::lower($page->title.' '.$text);
                $score = $keywords->sum(fn (string $word): int => substr_count($haystack, $word)
                    + (str_contains(Str::lower($page->title), $word) ? 3 : 0));

                return ['title' => $page->title, 'text' => $text, 'score' => $score];
            })
            ->sortByDesc('score');

        $relevant = $scored->where('score', '>', 0)->take(4);

        if ($relevant->isEmpty()) {
            $relevant = $scored->take(3);
        }

        $blocks = $relevant
            ->map(fn (array $page): string => '### '.$page['title']."\n".Str::limit($page['text'], 1400, '…'))
            ->values()->all();

        return $this->contactBlock()."\n\n".implode("\n\n", $blocks);
    }

    private function contactBlock(): string
    {
        $site = app(SiteSettings::class);

        return '### Kontak resmi'."\n".
            'Nama situs: '.$site->site_name."\n".
            'Alamat: '.($site->address ?? '-')."\n".
            'Telepon: '.($site->phone !== '' ? $site->phone : '-')."\n".
            'Email: '.($site->email ?? '-');
    }
}
