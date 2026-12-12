<?php

declare(strict_types=1);

it('form Post memakai Panel Lanjutan untuk slug dan meta', function () {
    $source = file_get_contents(resource_path('js/pages/admin/posts/form.tsx'));

    expect($source)
        ->toBeString()
        ->toContain('<AdvancedPanel')
        ->toContain("from '@/components/admin/advanced-panel';");
});

it('Panel Lanjutan tertutup secara default dan terbuka saat ada error', function () {
    $source = file_get_contents(resource_path('js/components/admin/advanced-panel.tsx'));

    expect($source)
        ->toBeString()
        ->toContain('data-testid="advanced-panel"')
        ->toContain('Lanjutan')
        ->toContain('Collapsible')
        ->toContain('hasError');
});
