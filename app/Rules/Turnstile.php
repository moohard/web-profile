<?php

declare(strict_types=1);

namespace App\Rules;

use App\Support\Security\OutboundRequestGuard;
use Closure;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Support\Facades\Http;

/**
 * Verifikasi token Cloudflare Turnstile.
 * Bila secret belum dikonfigurasi, rule dilewati (Turnstile opsional).
 */
class Turnstile implements ValidationRule
{
    private const VERIFY_URL = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';

    public static function enabled(): bool
    {
        return filled(config('services.turnstile.secret'))
            && filled(config('services.turnstile.site_key'));
    }

    public function validate(string $attribute, mixed $value, Closure $fail): void
    {
        if (! self::enabled()) {
            return;
        }

        if (! is_string($value) || $value === '') {
            $fail('Verifikasi anti-bot belum selesai. Silakan coba lagi.');

            return;
        }

        $verifyUrl = app(OutboundRequestGuard::class)->assertAllowedHttpsUrl(self::VERIFY_URL);

        $response = Http::asForm()
            ->timeout(10)
            ->withoutRedirecting()
            ->post($verifyUrl, [
                'secret' => config('services.turnstile.secret'),
                'response' => $value,
                'remoteip' => request()->ip(),
            ]);

        if (! $response->successful() || $response->json('success') !== true) {
            $fail('Verifikasi anti-bot gagal. Silakan muat ulang halaman.');
        }
    }
}
