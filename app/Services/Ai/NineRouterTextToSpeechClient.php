<?php

declare(strict_types=1);

namespace App\Services\Ai;

use App\Support\Security\OutboundRequestGuard;
use Illuminate\Support\Facades\Http;
use RuntimeException;

final class NineRouterTextToSpeechClient
{
    public function __construct(private readonly OutboundRequestGuard $outboundRequestGuard) {}

    /** @return array{content: string, mime_type: string} */
    public function synthesize(string $input): array
    {
        $baseUrl = rtrim((string) config('services.nine_router_tts.base_url'), '/');
        $apiKey = (string) config('services.nine_router_tts.key');

        if ($baseUrl === '' || $apiKey === '') {
            throw new RuntimeException('Konfigurasi natural text-to-speech belum lengkap.');
        }

        $url = $this->outboundRequestGuard->assertAllowedHttpsUrl($this->speechUrl($baseUrl));
        $timeout = max(1, (int) config('services.nine_router_tts.timeout', 60));

        $response = Http::withToken($apiKey)
            ->accept('audio/mpeg')
            ->asJson()
            ->connectTimeout(min(10, $timeout))
            ->timeout($timeout)
            ->withoutRedirecting()
            ->post($url, ['input' => $input]);

        if (! $response->successful()) {
            throw new RuntimeException('Natural text-to-speech gagal: HTTP '.$response->status());
        }

        $content = $response->body();
        $mimeType = strtolower(trim(explode(';', $response->header('Content-Type'))[0]));

        if ($content === '') {
            throw new RuntimeException('Natural text-to-speech mengembalikan audio kosong.');
        }

        if (! in_array($mimeType, ['audio/mpeg', 'audio/mp3'], true)) {
            throw new RuntimeException('Natural text-to-speech mengembalikan tipe media yang tidak didukung.');
        }

        return [
            'content' => $content,
            'mime_type' => 'audio/mpeg',
        ];
    }

    private function speechUrl(string $baseUrl): string
    {
        return str_ends_with($baseUrl, '/v1')
            ? $baseUrl.'/audio/speech'
            : $baseUrl.'/v1/audio/speech';
    }
}
