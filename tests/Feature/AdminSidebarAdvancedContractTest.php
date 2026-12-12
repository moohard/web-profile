<?php

declare(strict_types=1);

it('konfigurasi sidebar menandai item teknis sebagai lanjutan', function () {
    $source = file_get_contents(resource_path('js/components/admin/sidebar-nav-config.ts'));

    expect($source)
        ->toBeString()
        ->toContain('advanced?: boolean')
        ->toContain('advanced: true');
});

it('sidebar merender item lanjutan dalam grup collapsible', function () {
    $source = file_get_contents(resource_path('js/components/app-sidebar.tsx'));

    expect($source)
        ->toBeString()
        ->toContain('AdvancedNavSection')
        ->toContain('advancedItems')
        // Filter permission tidak berubah: item tanpa permission selalu tampil.
        ->toContain('!item.permission || userPermissions.includes(item.permission)');
});

it('grup lanjutan tertutup default dan persisten per grup', function () {
    $source = file_get_contents(resource_path('js/components/admin/advanced-nav-section.tsx'));

    expect($source)
        ->toBeString()
        ->toContain('Lanjutan')
        ->toContain('Collapsible')
        ->toContain('localStorage');
});
