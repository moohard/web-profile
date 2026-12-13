import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

const PASSWORD = 'password';

async function loginAs(page: Page, email: string) {
    await page.goto('/login');
    await page.locator('#email').fill(email);
    await page.locator('#password').fill(PASSWORD);
    await page.locator('[data-test="login-button"]').click();
    await page.waitForURL('**/admin**');
}

test.describe('Roadmap UX CMS Admin Non-Developer (Issue #7)', () => {
    test('pembatasan dashboard Author: tanpa kebocoran pesan kontak & statistik kunjungan', async ({
        page,
    }) => {
        await loginAs(page, 'author@e2e.test');

        await expect(page.getByTestId('header-view-website')).toBeVisible();
        await expect(page.getByTestId('dashboard-quick-actions')).toContainText(
            'Tulis berita',
        );
        await expect(
            page.getByTestId('dashboard-quick-actions'),
        ).not.toContainText('Ubah beranda');
        await expect(page.getByTestId('dashboard-contacts')).toHaveCount(0);
        await expect(page.getByTestId('visit-stats')).toHaveCount(0);
    });

    test('Safe Editor Navigation: ketikan <30 detik diamankan saat klik sidebar & tidak hidup kembali setelah simpan sukses', async ({
        page,
    }) => {
        test.setTimeout(120000);
        await loginAs(page, 'editor@e2e.test');
        await page.goto('/admin/posts/create');

        await expect(page.getByTestId('editor-save-status')).toContainText(
            'Tersimpan di server',
        );

        const title = `E2E Safe Nav ${Date.now()}`;
        await page.locator('#post-title-1').fill(title);

        await expect(page.getByTestId('editor-save-status')).toContainText(
            'Perubahan belum disimpan',
        );

        // Klik menu sidebar Dashboard SEBELUM interval 30 detik berlalu
        await page
            .getByRole('navigation', { name: 'Navigasi admin' })
            .getByRole('link', { name: 'Dashboard' })
            .click();

        // Dialog peringatan muncul & ketikan terakhir sudah di-flush ke draf lokal
        await expect(page.getByTestId('unsaved-changes-dialog')).toBeVisible();
        await page.getByTestId('unsaved-stay-button').click();
        await expect(page.getByTestId('unsaved-changes-dialog')).toHaveCount(0);
        await expect(page.locator('#post-title-1')).toHaveValue(title);

        // Klik lagi lalu pilih Tinggalkan halaman
        await page
            .getByRole('navigation', { name: 'Navigasi admin' })
            .getByRole('link', { name: 'Dashboard' })
            .click();
        await expect(page.getByTestId('unsaved-changes-dialog')).toBeVisible();
        await page.getByTestId('unsaved-leave-button').click();
        await page.waitForURL('**/admin');

        // Kembali ke form pembuatan: draf lokal dari ketikan terakhir siap dipulihkan
        await page.goto('/admin/posts/create');
        await expect(page.getByTestId('autosave-banner')).toBeVisible();
        await page.getByRole('button', { name: 'Pulihkan' }).click();
        await expect(page.locator('#post-title-1')).toHaveValue(title);

        // Simpan ke server → draf lokal bersih dan tidak bangkit lagi saat unmount
        await page
            .getByRole('button', { name: 'Simpan semua perubahan' })
            .click();
        await page.waitForURL('**/admin/posts');
        await expect(page.getByText(title).first()).toBeVisible();

        await page.goto('/admin/posts/create');
        await expect(page.getByTestId('autosave-banner')).toHaveCount(0);
    });

    test('konteks jenis konten Berita otomatis terpilih & status berbahasa Indonesia', async ({
        page,
    }) => {
        await loginAs(page, 'editor@e2e.test');
        await page.goto('/admin/posts?type=berita');

        await expect(
            page.getByRole('heading', { name: 'Berita', level: 1 }),
        ).toBeVisible();
        await expect(page.getByTestId('create-post-button')).toContainText(
            'Tambah Berita',
        );

        await page.getByTestId('create-post-button').click();
        await page.waitForURL('**/admin/posts/create?type=berita');
        await expect(
            page.getByRole('heading', { name: 'Tambah Berita', level: 1 }),
        ).toBeVisible();

        const newsTitle = `Berita Sidang Keliling ${Date.now()}`;
        await page.locator('#post-title-1').fill(newsTitle);
        await page
            .getByRole('button', { name: 'Simpan semua perubahan' })
            .click();
        await page.waitForURL('**/admin/posts');

        const row = page.getByRole('row', { name: newsTitle });
        await expect(row).toContainText('ID: Draf');
    });

    test('Pengelola Website mengelola Beranda satu pintu & Kontak tanpa akses pengaturan sistem', async ({
        page,
    }) => {
        await loginAs(page, 'manager@e2e.test');

        // Buka Kelola Beranda satu pintu
        await page.goto('/admin/homepage');
        await expect(
            page.getByRole('heading', { name: 'Kelola Beranda', level: 1 }),
        ).toBeVisible();
        await expect(
            page.getByText('Perbedaan Hero Global dan Slide Banner:'),
        ).toBeVisible();

        await page.locator('#hp-stats-masuk').fill('512');
        await page.getByTestId('save-homepage-stats').click();
        await expect(page.locator('#hp-stats-masuk')).toHaveValue('512');

        // Buka Identitas & Kontak Website: tab SEO & Sistem tidak ditampilkan untuk non-developer
        await page.goto('/admin/website-settings');
        await expect(page.getByTestId('settings-tab-identity')).toBeVisible();
        await expect(page.getByTestId('settings-tab-contact')).toBeVisible();
        await expect(page.getByTestId('settings-tab-seo')).toHaveCount(0);
        await expect(page.getByTestId('settings-tab-system')).toHaveCount(0);

        await page.getByTestId('settings-tab-contact').click();
        await page.getByTestId('save-settings-contact').click();
    });

    test('Pustaka Media sederhana: unggah gambar tanpa ID model lalu cari & pilih di editor baru', async ({
        page,
    }) => {
        await loginAs(page, 'editor@e2e.test');
        await page.goto('/admin/media');

        // Pastikan tidak ada input teknis Model / ID model / Collection
        await expect(page.locator('#media-model-id')).toHaveCount(0);
        await expect(page.locator('#media-collection')).toHaveCount(0);

        const png1x1 = Buffer.from(
            'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGP4z8AAAAMBAQDJ/pLvAAAAAElFTkSuQmCC',
            'base64',
        );
        const fileName = `spanduk-e2e-${Date.now()}.png`;

        await page.locator('#media-file').setInputFiles({
            name: fileName,
            mimeType: 'image/png',
            buffer: png1x1,
        });
        await page.locator('#media-alt').fill('Spanduk Kegiatan E2E');
        await page.getByTestId('media-upload-submit').click();

        await expect(page.getByText(fileName).first()).toBeVisible();

        // Buka form artikel baru (belum punya ID di DB) dan pilih gambar melalui pencarian MediaPicker
        await page.goto('/admin/posts/create');
        await page.getByTestId('media-picker-trigger').first().click();
        await page
            .getByPlaceholder('Cari nama berkas atau deskripsi…')
            .fill('Spanduk Kegiatan E2E');
        await page.getByRole('button', { name: 'Cari', exact: true }).click();

        const itemButton = page
            .getByRole('dialog')
            .locator('[data-testid^="media-item-"]')
            .first();
        await expect(itemButton).toBeVisible();
        await itemButton.click();
    });
});
