<?php

declare(strict_types=1);

it('form Post memakai dialog pratinjau artikel di Kotak Terbitkan', function () {
    $source = file_get_contents(resource_path('js/pages/admin/posts/form.tsx'));

    expect($source)
        ->toBeString()
        ->toContain('<PostPreviewDialog')
        ->toContain('postsRoutes.preview.url()');
});

it('Kotak Terbitkan menyediakan slot pratinjau', function () {
    $source = file_get_contents(resource_path('js/components/admin/publish-box.tsx'));

    expect($source)
        ->toBeString()
        ->toContain('preview?:');
});

it('dialog pratinjau generik memuat viewport dan bingkai pratinjau', function () {
    $source = file_get_contents(resource_path('js/components/admin/preview-dialog.tsx'));

    expect($source)
        ->toBeString()
        ->toContain('data-testid="preview-frame"')
        ->toContain('preview-viewport-')
        ->toContain('renderPreview');
});
