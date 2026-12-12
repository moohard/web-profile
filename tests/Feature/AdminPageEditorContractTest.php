<?php

declare(strict_types=1);

it('form Halaman memakai Kotak Terbitkan dan Panel Lanjutan', function () {
    $source = file_get_contents(resource_path('js/pages/admin/pages/form.tsx'));

    expect($source)
        ->toBeString()
        ->toContain('<PublishBox')
        ->toContain("from '@/components/admin/publish-box';")
        ->toContain('<AdvancedPanel')
        ->toContain('preview={')
        ->toContain('activeLanguage === undefined')
        ->not->toContain('page-status-');
});
