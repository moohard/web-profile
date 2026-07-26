<?php

return [
    // `?:` (bukan hanya env() default) agar nilai present-but-empty di .env
    // tetap jatuh ke default — env() hanya fallback saat key benar-benar absen.
    'email' => env('ADMIN_EMAIL') ?: 'admin@papenajam.test',
    'password' => env('ADMIN_PASSWORD') ?: 'password',

    // Wajibkan 2FA terkonfirmasi untuk role Admin sebelum mengakses /admin.
    'require_two_factor' => filter_var(env('ADMIN_REQUIRE_2FA', true), FILTER_VALIDATE_BOOL),
];
