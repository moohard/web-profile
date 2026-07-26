<?php

return [
    // Content-Security-Policy pada respons web (auto-nonaktif saat Vite dev/hot).
    'csp_enabled' => filter_var(env('SECURITY_CSP_ENABLED', true), FILTER_VALIDATE_BOOL),

    // Strict-Transport-Security (hanya dikirim pada request HTTPS).
    'hsts_enabled' => filter_var(env('SECURITY_HSTS_ENABLED', true), FILTER_VALIDATE_BOOL),
];
