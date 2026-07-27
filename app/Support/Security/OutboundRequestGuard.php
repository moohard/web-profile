<?php

declare(strict_types=1);

namespace App\Support\Security;

use RuntimeException;

class OutboundRequestGuard
{
    public function assertAllowedHttpsUrl(string $url): string
    {
        $parts = parse_url($url);
        $scheme = is_array($parts) ? strtolower((string) ($parts['scheme'] ?? '')) : '';
        $host = is_array($parts) ? strtolower(rtrim((string) ($parts['host'] ?? ''), '.')) : '';

        if (! is_array($parts) || $scheme !== 'https' || $host === '') {
            throw new RuntimeException('Koneksi keluar hanya diizinkan ke URL HTTPS yang valid.');
        }

        if (isset($parts['user']) || isset($parts['pass'])) {
            throw new RuntimeException('Kredensial tidak boleh disisipkan pada URL koneksi keluar.');
        }

        if (! in_array($host, $this->allowedHosts(), true)) {
            throw new RuntimeException("Host koneksi keluar [{$host}] tidak tercantum dalam allowlist.");
        }

        $addresses = filter_var($host, FILTER_VALIDATE_IP) !== false
            ? [$host]
            : gethostbynamel($host);

        if ($addresses === false || $addresses === []) {
            throw new RuntimeException("Host koneksi keluar [{$host}] tidak dapat di-resolve.");
        }

        foreach ($addresses as $address) {
            if (filter_var(
                $address,
                FILTER_VALIDATE_IP,
                FILTER_FLAG_NO_PRIV_RANGE | FILTER_FLAG_NO_RES_RANGE,
            ) === false) {
                throw new RuntimeException("Host koneksi keluar [{$host}] mengarah ke alamat non-publik.");
            }
        }

        return $url;
    }

    /** @return list<string> */
    public function allowedHosts(): array
    {
        return array_values(array_unique(array_filter(array_map(
            static fn (mixed $host): string => strtolower(rtrim(trim((string) $host), '.')),
            (array) config('security.outbound_https_hosts', []),
        ))));
    }
}
