<?php

declare(strict_types=1);

namespace App\Http\Controllers\Public;

use App\Http\Controllers\Controller;
use App\Http\Requests\Public\TextToSpeechRequest;
use App\Services\Ai\NineRouterTextToSpeechClient;
use Illuminate\Contracts\Cache\LockTimeoutException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Storage;
use Throwable;

class TextToSpeechController extends Controller
{
    public function store(
        TextToSpeechRequest $request,
        NineRouterTextToSpeechClient $client,
    ): Response|JsonResponse {
        if (! $this->isEnabled()) {
            return response()->json([
                'message' => 'Suara natural sedang tidak tersedia.',
            ], 503);
        }

        $input = (string) $request->validated('input');
        $hash = hash_hmac('sha256', $input, (string) config('app.key'));
        $path = "tts/{$hash}.mp3";
        $disk = Storage::disk('local');
        $ttl = max(60, (int) config('services.nine_router_tts.cache_ttl', 86400));
        $lockSeconds = max(90, (int) config('services.nine_router_tts.timeout', 60) + 30);

        try {
            $cached = $this->freshCachedAudio($path, $ttl);

            if ($cached !== null) {
                return $this->audioResponse($cached, 'HIT');
            }

            $audio = Cache::lock("tts:{$hash}", $lockSeconds)->block(10, function () use ($client, $disk, $input, $path, $ttl): string {
                $cached = $this->freshCachedAudio($path, $ttl);

                if ($cached !== null) {
                    return $cached;
                }

                $generated = $client->synthesize($input);

                if (! $disk->put($path, $generated['content'])) {
                    throw new \RuntimeException('Audio text-to-speech tidak dapat disimpan.');
                }

                return $generated['content'];
            });
        } catch (LockTimeoutException $exception) {
            report($exception);

            return response()->json([
                'message' => 'Audio sedang diproses. Silakan coba lagi.',
            ], 503);
        } catch (Throwable $exception) {
            report($exception);

            return response()->json([
                'message' => 'Suara natural gagal dibuat. Gunakan suara perangkat.',
            ], 502);
        }

        return $this->audioResponse($audio, 'MISS');
    }

    private function isEnabled(): bool
    {
        return (bool) config('services.nine_router_tts.enabled')
            && (string) config('services.nine_router_tts.base_url') !== ''
            && (string) config('services.nine_router_tts.key') !== '';
    }

    private function freshCachedAudio(string $path, int $ttl): ?string
    {
        $disk = Storage::disk('local');

        if (! $disk->exists($path)) {
            return null;
        }

        if ($disk->lastModified($path) < now()->subSeconds($ttl)->timestamp) {
            $disk->delete($path);

            return null;
        }

        $content = $disk->get($path);

        return $content === '' ? null : $content;
    }

    private function audioResponse(string $content, string $cacheStatus): Response
    {
        return response($content, 200, [
            'Content-Type' => 'audio/mpeg',
            'Cache-Control' => 'private, no-store',
            'X-TTS-Cache' => $cacheStatus,
        ]);
    }
}
