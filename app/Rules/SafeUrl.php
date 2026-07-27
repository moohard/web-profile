<?php

declare(strict_types=1);

namespace App\Rules;

use Closure;
use Illuminate\Contracts\Validation\ValidationRule;

class SafeUrl implements ValidationRule
{
    public function __construct(
        private readonly bool $allowRelative = true,
        private readonly bool $publicHostOnly = false,
        private readonly bool $requireHttps = false,
    ) {}

    public function validate(string $attribute, mixed $value, Closure $fail): void
    {
        if (! is_string($value) || $value === '') {
            return;
        }

        if ($value !== trim($value) || preg_match('/[\x00-\x1F\x7F]/', $value) === 1) {
            $fail('Tautan mengandung karakter yang tidak diizinkan.');

            return;
        }

        if ($this->allowRelative && str_starts_with($value, '/') && ! str_starts_with($value, '//')) {
            if (str_contains($value, '\\')) {
                $fail('Path relatif tidak valid.');
            }

            return;
        }

        $parts = parse_url($value);
        $scheme = is_array($parts) ? strtolower((string) ($parts['scheme'] ?? '')) : '';
        $host = is_array($parts) ? strtolower(rtrim((string) ($parts['host'] ?? ''), '.')) : '';

        if (! is_array($parts) || ! in_array($scheme, ['http', 'https'], true) || $host === '') {
            $fail('Tautan harus berupa path relatif atau URL HTTP/HTTPS yang valid.');

            return;
        }

        if ($this->requireHttps && $scheme !== 'https') {
            $fail('Tautan harus berupa URL HTTPS yang valid.');

            return;
        }

        if ($this->publicHostOnly && ($scheme !== 'https' || ! $this->isPublicHost($host))) {
            $fail('URL layanan harus menggunakan HTTPS dan menunjuk host publik.');
        }
    }

    private function isPublicHost(string $host): bool
    {
        if ($host === 'localhost' || str_ends_with($host, '.localhost') || str_ends_with($host, '.local')) {
            return false;
        }

        if (filter_var($host, FILTER_VALIDATE_IP) !== false) {
            return filter_var(
                $host,
                FILTER_VALIDATE_IP,
                FILTER_FLAG_NO_PRIV_RANGE | FILTER_FLAG_NO_RES_RANGE,
            ) !== false;
        }

        $addresses = gethostbynamel($host);

        if ($addresses === false || $addresses === []) {
            return false;
        }

        foreach ($addresses as $address) {
            if (filter_var(
                $address,
                FILTER_VALIDATE_IP,
                FILTER_FLAG_NO_PRIV_RANGE | FILTER_FLAG_NO_RES_RANGE,
            ) === false) {
                return false;
            }
        }

        return true;
    }
}
