<?php

declare(strict_types=1);

it('form Post dan Halaman memakai dialog riwayat revisi', function () {
    $postSource = file_get_contents(resource_path('js/pages/admin/posts/form.tsx'));
    $pageSource = file_get_contents(resource_path('js/pages/admin/pages/form.tsx'));

    expect($postSource)
        ->toBeString()
        ->toContain('<RevisionHistoryDialog')
        ->toContain('postsRoutes.revisions.url(');
    expect($pageSource)
        ->toBeString()
        ->toContain('<RevisionHistoryDialog')
        ->toContain('pagesRoutes.revisions.url(');
});

it('dialog riwayat memuat daftar, pratinjau, dan pulihkan ke form', function () {
    $source = file_get_contents(resource_path('js/components/admin/revision-history-dialog.tsx'));

    expect($source)
        ->toBeString()
        ->toContain('data-testid="revision-history"')
        ->toContain('revision-history-item')
        ->toContain('Pulihkan ke form')
        ->toContain('Belum ada revisi');
});
