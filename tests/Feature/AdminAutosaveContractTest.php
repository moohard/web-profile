<?php

declare(strict_types=1);

it('form Post dan Halaman memakai autosave lokal', function () {
    $postSource = file_get_contents(resource_path('js/pages/admin/posts/form.tsx'));
    $pageSource = file_get_contents(resource_path('js/pages/admin/pages/form.tsx'));

    expect($postSource)->toBeString()->toContain('useLocalAutosave');
    expect($pageSource)->toBeString()->toContain('useLocalAutosave');
});

it('form menampilkan indikator konflik autosave yang persisten', function () {
    $postSource = file_get_contents(resource_path('js/pages/admin/posts/form.tsx'));
    $pageSource = file_get_contents(resource_path('js/pages/admin/pages/form.tsx'));

    expect($postSource)->toBeString()->toContain('autosave-conflict');
    expect($pageSource)->toBeString()->toContain('autosave-conflict');
});

it('hook autosave menyimpan cadangan ke localStorage', function () {
    $source = file_get_contents(resource_path('js/hooks/use-local-autosave.ts'));

    expect($source)
        ->toBeString()
        ->toContain('localStorage')
        ->toContain('savedAt');
});

it('spanduk autosave menawarkan pulihkan dan buang', function () {
    $source = file_get_contents(resource_path('js/components/admin/autosave-banner.tsx'));

    expect($source)
        ->toBeString()
        ->toContain('Pulihkan')
        ->toContain('Buang');
});
