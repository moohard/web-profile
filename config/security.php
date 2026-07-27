<?php

return [
    // Content-Security-Policy pada respons web (auto-nonaktif saat Vite dev/hot).
    'csp_enabled' => filter_var(env('SECURITY_CSP_ENABLED', true), FILTER_VALIDATE_BOOL),

    // Strict-Transport-Security (hanya dikirim pada request HTTPS).
    'hsts_enabled' => filter_var(env('SECURITY_HSTS_ENABLED', true), FILTER_VALIDATE_BOOL),

    // Host HTTPS yang boleh dihubungi server. Berlaku pada konfigurasi AI dan
    // request outbound sensitif; pisahkan dengan koma di OUTBOUND_HTTPS_HOSTS.
    'outbound_https_hosts' => array_values(array_filter(array_map(
        'trim',
        explode(',', (string) env('OUTBOUND_HTTPS_HOSTS')),
    ))),
];
