<?php

declare(strict_types=1);

namespace App\Support\Spam;

use App\Rules\Turnstile;
use Closure;

/**
 * Aturan anti-spam bersama untuk seluruh form publik:
 * honeypot (field tersembunyi) + time-trap (submit terlalu cepat) + Turnstile opsional.
 */
class SpamGuard
{
    /** Ambang minimum waktu pengisian form (detik). */
    public const MIN_SECONDS = 3;

    /**
     * @return array<string, list<mixed>>
     */
    public static function rules(): array
    {
        return [
            'website' => ['prohibited'],
            'form_started_at' => ['nullable', 'integer', self::timeTrap()],
            'turnstile_token' => [Turnstile::enabled() ? 'required' : 'nullable', 'string', new Turnstile],
        ];
    }

    private static function timeTrap(): Closure
    {
        return function (string $attribute, mixed $value, Closure $fail): void {
            if (! is_numeric($value)) {
                return;
            }

            $startedAt = (float) $value / 1000;
            $elapsed = microtime(true) - $startedAt;

            if ($elapsed < self::MIN_SECONDS) {
                $fail('Formulir terkirim terlalu cepat. Silakan coba lagi.');
            }
        };
    }
}
