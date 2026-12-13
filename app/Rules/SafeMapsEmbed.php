<?php

declare(strict_types=1);

namespace App\Rules;

use Closure;
use Illuminate\Contracts\Validation\ValidationRule;

/**
 * Validasi aman untuk URL atau kode semat (iframe) peta lokasi:
 * hanya mengizinkan URL HTTPS langsung atau elemen tunggal <iframe> dengan atribut src HTTPS.
 */
class SafeMapsEmbed implements ValidationRule
{
    public function validate(string $attribute, mixed $value, Closure $fail): void
    {
        if ($value === null || $value === '') {
            return;
        }

        if (! is_string($value)) {
            $fail('Format tautan peta tidak valid.');

            return;
        }

        $src = self::extractHttpsSrc($value);

        if ($src === null) {
            $fail('Sematkan peta harus berupa alamat URL https:// yang valid atau kode <iframe src="https://..."> resmi.');

            return;
        }

        (new SafeUrl(allowRelative: false, requireHttps: true))->validate($attribute, $src, $fail);
    }

    /**
     * Ekstrak URL HTTPS dari input URL langsung atau dari atribut src pada tag <iframe>.
     */
    public static function extractHttpsSrc(?string $raw): ?string
    {
        if ($raw === null) {
            return null;
        }

        $trimmed = trim($raw);

        if ($trimmed === '') {
            return null;
        }

        if (str_starts_with(strtolower($trimmed), '<iframe')) {
            if (! preg_match('/^<iframe\b[^>]*\bsrc=["\']([^"\']+)["\'][^>]*>\s*<\/iframe>$/is', $trimmed, $matches)) {
                return null;
            }

            $candidate = html_entity_decode(trim($matches[1]), ENT_QUOTES | ENT_HTML5, 'UTF-8');
        } else {
            if (str_contains($trimmed, '<') || str_contains($trimmed, '>')) {
                return null;
            }

            $candidate = $trimmed;
        }

        return str_starts_with(strtolower($candidate), 'https://') ? $candidate : null;
    }
}
