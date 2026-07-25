<?php

declare(strict_types=1);

/**
 * Konten statis homepage (dokumen, tautan live info, CTA).
 * Ubah di sini bila belum dikelola lewat admin settings.
 */
return [
    'ecourt_url' => 'https://ecourt.mahkamahagung.go.id',

    'direktori_putusan_url' => 'https://putusan3.mahkamahagung.go.id/pengadilan/profil/pengadilan/pa-penajam.html',

    'documents' => [
        [
            'title' => 'Format Cerai Gugat',
            'description' => 'Template gugatan cerai gugat untuk kelengkapan administrasi.',
            'url' => '#',
        ],
        [
            'title' => 'Format Cerai Talak',
            'description' => 'Template permohonan cerai talak.',
            'url' => '#',
        ],
        [
            'title' => 'Format Dispensasi Nikah',
            'description' => 'Template permohonan dispensasi nikah.',
            'url' => '#',
        ],
        [
            'title' => 'Format Isbat Nikah',
            'description' => 'Template permohonan isbat nikah.',
            'url' => '#',
        ],
        [
            'title' => 'Format Waris',
            'description' => 'Template permohonan waris.',
            'url' => '#',
        ],
        [
            'title' => 'Format Perwalian',
            'description' => 'Template permohonan perwalian anak.',
            'url' => '#',
        ],
    ],

    'live_info' => [
        [
            'title' => 'Info Perkara (SIPP)',
            'description' => 'Penelusuran informasi perkara secara daring melalui SIPP.',
            'url' => 'https://sipp.pa-penajam.go.id',
            'badge' => 'Live Data',
            'accent' => 'green',
        ],
        [
            'title' => 'Jadwal Sidang',
            'description' => 'Jadwal dan panggilan sidang Pengadilan Agama Penajam.',
            'url' => 'https://sipp.pa-penajam.go.id/list_jadwal_sidang',
            'badge' => 'Real-time',
            'accent' => 'gold',
        ],
    ],

    'related_links' => [
        ['label' => 'Mahkamah Agung RI', 'url' => 'https://www.mahkamahagung.go.id/id'],
        ['label' => 'Direktorat Jenderal Badilag', 'url' => 'https://badilag.mahkamahagung.go.id'],
        ['label' => 'e-Court MA RI', 'url' => 'https://ecourt.mahkamahagung.go.id'],
        ['label' => 'SIWAS MA RI', 'url' => 'https://siwas.mahkamahagung.go.id'],
    ],
];
