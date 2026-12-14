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

    test('Safe Editor Navigation saat storage gagal & transisi konfirmasi final: tidak mengklaim aman dan menahan keluar sampai risiko dikonfirmasi', async ({
        page,
    }) => {
        test.setTimeout(120000);
        await loginAs(page, 'editor@e2e.test');
        await page.goto('/admin/posts/create');

        // 1. Storage penuh sejak awal: dialog tidak boleh mengklaim draf aman.
        await page.evaluate(() => {
            const originalSetItem = Storage.prototype.setItem;
            (
                window as Window & {
                    __origSetItem?: typeof Storage.prototype.setItem;
                }
            ).__origSetItem = originalSetItem;
            Storage.prototype.setItem = function (key: string, value: string) {
                if (key.startsWith('autosave:')) {
                    throw new DOMException(
                        'Quota exceeded',
                        'QuotaExceededError',
                    );
                }

                return originalSetItem.call(this, key, value);
            };
        });

        const title = `E2E Storage Fail ${Date.now()}`;
        await page.locator('#post-title-1').fill(title);

        await page
            .getByRole('navigation', { name: 'Navigasi admin' })
            .getByRole('link', { name: 'Dashboard' })
            .click();

        const dialog = page.getByTestId('unsaved-changes-dialog');
        await expect(dialog).toBeVisible();
        await expect(dialog).toHaveAttribute('data-autosave-state', 'failed');
        await expect(dialog).not.toContainText(
            'telah dicadangkan sebagai draf lokal',
        );
        await expect(dialog).toContainText('tidak tercadangkan');
        await expect(page.getByTestId('unsaved-leave-button')).toHaveText(
            'Keluar dan risiko kehilangan perubahan',
        );

        await page.getByTestId('unsaved-stay-button').click();
        await expect(dialog).toHaveCount(0);

        // 2. Pulihkan storage: flush awal aman, lalu gagal tepat saat konfirmasi final.
        await page.evaluate(() => {
            const orig = (
                window as Window & {
                    __origSetItem?: typeof Storage.prototype.setItem;
                }
            ).__origSetItem;

            if (orig) {
                Storage.prototype.setItem = orig;
            }
        });

        await page
            .getByRole('navigation', { name: 'Navigasi admin' })
            .getByRole('link', { name: 'Dashboard' })
            .click();

        await expect(dialog).toBeVisible();
        await expect(dialog).toHaveAttribute(
            'data-autosave-state',
            'verified-current',
        );
        await expect(page.getByTestId('unsaved-leave-button')).toHaveText(
            'Tinggalkan halaman',
        );

        // Tab lain menghapus snapshot & storage penuh sebelum klik Tinggalkan halaman.
        await page.evaluate(() => {
            window.localStorage.clear();
            const originalSetItem = Storage.prototype.setItem;
            Storage.prototype.setItem = function (key: string, value: string) {
                if (key.startsWith('autosave:')) {
                    throw new DOMException(
                        'Quota exceeded',
                        'QuotaExceededError',
                    );
                }

                return originalSetItem.call(this, key, value);
            };
        });

        await page.getByTestId('unsaved-leave-button').click();

        // Navigasi ditahan: tetap di editor dan dialog berubah ke konfirmasi risiko.
        await expect(page).toHaveURL(/\/admin\/posts\/create/);
        await expect(dialog).toBeVisible();
        await expect(dialog).toHaveAttribute('data-autosave-state', 'failed');
        await expect(page.getByTestId('unsaved-leave-button')).toHaveText(
            'Keluar dan risiko kehilangan perubahan',
        );

        // Konfirmasi risiko secara eksplisit: keluar tanpa loop dialog.
        await page.getByTestId('unsaved-leave-button').click();
        await page.waitForURL('**/admin');
    });

    test('Pengaturan per bagian: simpan satu tab menjaga dirty state & guard tab lain sampai keduanya disimpan', async ({
        page,
    }) => {
        test.setTimeout(120000);
        await loginAs(page, 'manager@e2e.test');
        await page.goto('/admin/website-settings');

        const originalSiteName = await page.locator('#site_name').inputValue();
        const updatedSiteName = `PA Penajam E2E ${Date.now()}`;

        // Edit tab Identitas tanpa menyimpan.
        await page.locator('#site_name').fill(updatedSiteName);
        await expect(
            page.getByTestId('settings-tab-dirty-identity'),
        ).toBeVisible();

        // Pindah ke tab Kontak & Layanan, ubah telepon, lalu simpan Kontak saja.
        await page.getByTestId('settings-tab-contact').click();
        const originalPhone = await page.locator('#phone').inputValue();
        const updatedPhone = '0542-721999';
        await page.locator('#phone').fill(updatedPhone);
        await expect(
            page.getByTestId('settings-tab-dirty-contact'),
        ).toBeVisible();

        await page.getByTestId('save-settings-contact').click();
        await expect(
            page.getByTestId('settings-tab-dirty-contact'),
        ).toHaveCount(0);

        // Tab Identitas WAJIB masih dirty dan guard navigasi tetap aktif.
        await expect(
            page.getByTestId('settings-tab-dirty-identity'),
        ).toBeVisible();

        await page
            .getByRole('navigation', { name: 'Navigasi admin' })
            .getByRole('link', { name: 'Dashboard' })
            .click();
        await expect(page.getByTestId('unsaved-changes-dialog')).toBeVisible();
        await page.getByTestId('unsaved-stay-button').click();

        // Error validasi pada tab Kontak tidak menghilangkan perubahan tab Identitas.
        const originalEmail = await page.locator('#email').inputValue();
        await page.locator('#email').fill('format-email-salah');
        await page.locator('#email').evaluate((el: HTMLInputElement) => {
            el.type = 'text';
        });
        await page.getByTestId('save-settings-contact').click();
        await expect(
            page.getByTestId('settings-tab-dirty-identity'),
        ).toBeVisible();
        await page.locator('#email').fill(originalEmail);
        await page.getByTestId('save-settings-contact').click();
        await expect(
            page.getByTestId('settings-tab-dirty-contact'),
        ).toHaveCount(0);

        // Kembali ke tab Identitas, pastikan nilai belum hilang, lalu simpan Identitas.
        await page.getByTestId('settings-tab-identity').click();
        await expect(page.locator('#site_name')).toHaveValue(updatedSiteName);
        await page.getByTestId('save-settings-identity').click();
        await expect(
            page.getByTestId('settings-tab-dirty-identity'),
        ).toHaveCount(0);

        // Reload penuh: pastikan kedua perubahan benar-benar tersimpan di server.
        await page.reload();
        await expect(page.locator('#site_name')).toHaveValue(updatedSiteName);
        await page.getByTestId('settings-tab-contact').click();
        await expect(page.locator('#phone')).toHaveValue(updatedPhone);

        // Kembalikan nilai awal agar tidak mengotori skenario lain.
        await page.locator('#phone').fill(originalPhone);
        await page.getByTestId('save-settings-contact').click();
        await expect(
            page.getByTestId('settings-tab-dirty-contact'),
        ).toHaveCount(0);
        await page.getByTestId('settings-tab-identity').click();
        await page.locator('#site_name').fill(originalSiteName);
        await page.getByTestId('save-settings-identity').click();
        await expect(
            page.getByTestId('settings-tab-dirty-identity'),
        ).toHaveCount(0);
    });

    test('pratinjau Hero/section beranda, indikator error validasi per bahasa, & navigasi keyboard WAI-ARIA', async ({
        page,
    }) => {
        test.setTimeout(120000);
        await loginAs(page, 'manager@e2e.test');
        await page.goto('/admin/homepage');

        // 1. Navigasi keyboard ArrowRight/ArrowLeft pada tab bahasa beranda & pratinjau langsung Hero.
        const hpTabId = page.getByTestId('homepage-language-tab-id');
        const hpTabEn = page.getByTestId('homepage-language-tab-en');
        await hpTabId.focus();
        await page.keyboard.press('ArrowRight');
        await expect(hpTabEn).toHaveAttribute('aria-selected', 'true');

        // Isi judul Hero Bahasa Inggris melebihi batas 160 karakter untuk memicu error validasi EN.
        await page.locator('#hp-hero-heading').fill('E'.repeat(175));

        // Kembali ke tab Bahasa Indonesia lewat keyboard ArrowLeft & pastikan pratinjau langsung berubah.
        await hpTabEn.focus();
        await page.keyboard.press('ArrowLeft');
        await expect(hpTabId).toHaveAttribute('aria-selected', 'true');

        const previewHeading = `Hero Beranda Langsung ${Date.now()}`;
        await page.locator('#hp-hero-heading').fill(previewHeading);
        await expect(page.getByTestId('homepage-hero-preview')).toContainText(
            previewHeading,
        );

        // Simpan Hero saat masih di tab ID: badge error muncul di tab EN yang nonaktif.
        await page.getByTestId('save-homepage-hero').click();
        await expect(page.getByTestId('homepage-lang-error-en')).toBeVisible();

        // Pindah ke tab EN lewat keyboard untuk melihat pesan error langsung di bawah input.
        await hpTabId.focus();
        await page.keyboard.press('ArrowRight');
        await expect(
            page
                .getByTestId('homepage-section-hero')
                .locator('p.text-red-600, p.text-destructive')
                .first(),
        ).toBeVisible();

        // Batas 14 baris jadwal pelayanan: tambah 14 baris pada tab EN -> tombol Tambah baris hari otomatis nonaktif di 14/14.
        const hoursCard = page.getByTestId('homepage-section-hours_agenda');
        const addHourBtn = hoursCard.getByRole('button', {
            name: 'Tambah baris hari',
        });

        for (let i = 0; i < 14; i++) {
            await addHourBtn.click();
        }

        await expect(hoursCard).toContainText('14/14');
        await expect(addHourBtn).toBeDisabled();

        // Pindah ke pembuatan halaman (terima dialog beforeunload dari form beranda yang kotor).
        page.once('dialog', (dialog) => {
            void dialog.accept();
        });
        await page.goto('/admin/pages/create');

        // 2. Navigasi keyboard ArrowRight pada radiogroup kartu tata letak halaman & pemetaan error sparse (bahasa default kosong + bahasa opsional invalid).
        const firstTemplate = page
            .locator('[role="radiogroup"] [role="radio"]')
            .first();
        const secondTemplate = page
            .locator('[role="radiogroup"] [role="radio"]')
            .nth(1);
        await firstTemplate.focus();
        await page.keyboard.press('ArrowRight');
        await expect(secondTemplate).toHaveAttribute('aria-checked', 'true');

        const pageTabId = page.getByTestId('page-language-tab-id');
        const pageTabEn = page.getByTestId('page-language-tab-en');

        // Kasus bahasa default (ID) dikosongkan dan hanya bahasa opsional (EN) diisi invalid (>255 karakter):
        // payload hanya mengirim EN di indeks 0; panel ID TIDAK boleh mencuri error `translations.0.title` milik EN,
        // sementara kedua tab (ID karena default wajib, EN karena judul terlalu panjang) sama-sama ditandai error.
        await pageTabId.focus();
        await page.keyboard.press('ArrowRight');
        await expect(pageTabEn).toHaveAttribute('aria-selected', 'true');
        await page.locator('#page-title-2').fill('T'.repeat(270));

        await page
            .getByRole('button', { name: 'Simpan semua perubahan' })
            .click();

        // Auto-select mengarahkan ke bahasa bermasalah pertama (ID default wajib), kedua tab memiliki badge error.
        await expect(pageTabId).toHaveAttribute('aria-selected', 'true');
        await expect(pageTabId).toHaveAttribute('data-has-error', 'true');
        await expect(pageTabEn).toHaveAttribute('data-has-error', 'true');
        // Panel ID tidak menampilkan error field milik EN.
        await expect(
            page
                .getByTestId('page-language-panel-id')
                .locator('p.text-red-600, p.text-destructive'),
        ).toHaveCount(0);

        // Pindah ke tab EN: pesan error field `translations.0.title` tampil tepat di panel EN.
        await pageTabId.focus();
        await page.keyboard.press('ArrowRight');
        await expect(
            page
                .getByTestId('page-language-panel-en')
                .locator('p.text-red-600, p.text-destructive')
                .first(),
        ).toBeVisible();

        // Kosongkan kembali EN (opsional), isi ID valid, lalu simpan -> berhasil tanpa membuat terjemahan EN kosong.
        await page.locator('#page-title-2').fill('');
        await pageTabEn.focus();
        await page.keyboard.press('ArrowLeft');
        const validSparseTitle = `Halaman Sparse Sah ${Date.now()}`;
        await page.locator('#page-title-1').fill(validSparseTitle);
        await page
            .getByRole('button', { name: 'Simpan semua perubahan' })
            .click();
        await page.waitForURL('**/admin/pages');

        const savedRow = page.getByRole('row', { name: validSparseTitle });
        await expect(savedRow).toContainText('EN: Belum ada');
    });

    test('Pencarian Admin Global (Ctrl+K): temukan konten cepat, loncat ke tab kontak, & hormati guard draf belum disimpan', async ({
        page,
    }) => {
        test.setTimeout(120000);
        await loginAs(page, 'manager@e2e.test');

        // 1. Buat satu konten dengan judul unik lalu kembali ke /admin.
        await page.goto('/admin/posts/create');
        const uniqueTitle = `Pengumuman Sidang Keliling Penajam ${Date.now()}`;
        await page.locator('#post-title-1').fill(uniqueTitle);
        await page
            .getByRole('button', { name: 'Simpan semua perubahan' })
            .click();
        await page.waitForURL('**/admin/posts');

        await page.goto('/admin');
        await expect(page.getByTestId('global-search-trigger')).toBeVisible();

        // 2. Buka Pencarian Global lewat shortcut keyboard Ctrl+K & pastikan input fokus.
        await page.keyboard.press('Control+k');
        const searchDialog = page.getByTestId('global-search-dialog');
        const searchInput = page.getByTestId('global-search-input');
        await expect(searchDialog).toBeVisible();
        await expect(searchInput).toBeVisible();
        await expect(searchInput).toBeFocused();

        // 3. Cari "nomor whatsapp" -> pilih aksi cepat ke tab kontak dengan ArrowDown/Enter.
        await searchInput.fill('nomor whatsapp');
        const contactOption = page.getByTestId(
            'global-search-option-action:settings-contact',
        );
        await expect(contactOption).toBeVisible();
        await page.keyboard.press('ArrowDown');
        await expect(contactOption).toHaveAttribute('aria-selected', 'true');
        await page.keyboard.press('Enter');

        await page.waitForURL('**/admin/website-settings?tab=contact');
        await expect(page).toHaveURL(/\/admin\/website-settings\?tab=contact/);
        const contactPanel = page.locator('[id="settings-panel-contact"]');
        await expect(contactPanel).not.toHaveAttribute('hidden');
        await expect(contactPanel).toBeVisible();

        // 4. Buka kembali Pencarian Global, ketik judul unik -> tunggu hasil server di bawah Konten -> navigasi ke edit.
        await expect(page.getByTestId('global-search-trigger')).toBeVisible();
        await page.keyboard.press('Control+k');
        await expect(searchInput).toBeVisible();
        await expect(searchInput).toBeFocused();

        await searchInput.fill(uniqueTitle);
        const kontenGroup = searchDialog
            .getByRole('listbox')
            .getByRole('group', { name: 'Konten' });
        await expect(kontenGroup).toBeVisible();
        const postOption = kontenGroup.getByRole('option', {
            name: uniqueTitle,
        });
        await expect(postOption).toBeVisible();
        await expect(postOption).toHaveAttribute('aria-selected', 'true');
        await page.keyboard.press('Enter');

        await page.waitForURL(/\/admin\/posts\/\d+\/edit$/);
        await expect(page.locator('#post-title-1')).toHaveValue(uniqueTitle);

        // 5. Ubah judul tanpa menyimpan, lalu coba pindah ke Dashboard lewat Ctrl+K -> dialog perubahan belum disimpan menjaga editor.
        const editedUnsavedTitle = `${uniqueTitle} — Revisi Draf`;
        await page.locator('#post-title-1').fill(editedUnsavedTitle);
        await expect(page.getByTestId('editor-save-status')).toContainText(
            'Perubahan belum disimpan',
        );

        await page.keyboard.press('Control+k');
        await expect(searchInput).toBeVisible();
        await expect(searchInput).toBeFocused();

        await searchInput.fill('Dashboard');
        const dashboardOption = searchDialog
            .getByRole('listbox')
            .getByRole('option', { name: 'Dashboard' });
        await expect(dashboardOption).toBeVisible();
        await dashboardOption.click();

        const unsavedDialog = page.getByTestId('unsaved-changes-dialog');
        await expect(unsavedDialog).toBeVisible();
        await expect(page).toHaveURL(/\/admin\/posts\/\d+\/edit$/);

        await page.getByTestId('unsaved-stay-button').click();
        await expect(unsavedDialog).toHaveCount(0);
        await expect(page).toHaveURL(/\/admin\/posts\/\d+\/edit$/);
        await expect(page.locator('#post-title-1')).toHaveValue(
            editedUnsavedTitle,
        );
    });
});
