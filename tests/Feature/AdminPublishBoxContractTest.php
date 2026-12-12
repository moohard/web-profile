<?php

declare(strict_types=1);

it('form Post memakai Kotak Terbitkan untuk status dan jadwal bahasa aktif', function () {
    $source = file_get_contents(resource_path('js/pages/admin/posts/form.tsx'));

    expect($source)
        ->toBeString()
        ->toContain('<PublishBox')
        ->toContain("from '@/components/admin/publish-box';")
        ->not->toContain('post-status-')
        ->not->toContain('post-published-at-');
});

it('form Post tetap bisa disimpan tanpa bahasa aktif', function () {
    $source = file_get_contents(resource_path('js/pages/admin/posts/form.tsx'));

    expect($source)
        ->toBeString()
        ->toContain('activeLanguage === undefined');
});

it('Kotak Terbitkan memuat status, jadwal, dan tombol simpan semua bahasa', function () {
    $source = file_get_contents(resource_path('js/components/admin/publish-box.tsx'));

    expect($source)
        ->toBeString()
        ->toContain('data-testid="publish-box"')
        ->toContain('Simpan semua perubahan')
        ->toContain('translationsSummary')
        ->toContain('tidak tersimpan')
        ->toContain('datetime-local')
        ->toContain('InputError');
});
