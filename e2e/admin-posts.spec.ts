import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

const EDITOR_EMAIL = 'editor@e2e.test';
const EDITOR_PASSWORD = 'password';

/** Masuk sebagai Editor E2E. */
async function loginAsEditor(page: Page) {
    await page.goto('/login');
    await page.locator('#email').fill(EDITOR_EMAIL);
    await page.locator('#password').fill(EDITOR_PASSWORD);
    await page.locator('[data-test="login-button"]').click();
    await page.waitForURL('**/admin**');
}

test.describe('Alur admin artikel', () => {
    test('buat artikel multilingual dengan pratinjau lalu simpan', async ({
        page,
    }) => {
        await loginAsEditor(page);
        await page.goto('/admin/posts/create');

        const stamp = Date.now();
        const titleId = `E2E multilingual ${stamp}`;
        const titleEn = `E2E multilingual EN ${stamp}`;

        await page.locator('#post-title-1').fill(titleId);
        await page.getByTestId('post-language-tab-en').click();
        await page.locator('#post-title-2').fill(titleEn);

        // Kotak Terbitkan jujur soal cakupan simpan semua bahasa.
        await expect(
            page.getByRole('button', { name: 'Simpan semua perubahan' }),
        ).toBeVisible();
        await expect(page.getByTestId('publish-box')).toContainText(
            'Indonesia (ID)',
        );
        await expect(page.getByTestId('publish-box')).toContainText(
            'English (EN)',
        );

        // Pratinjau bahasa aktif (EN) sebelum simpan.
        await page.getByRole('button', { name: 'Pratinjau' }).click();
        await expect(page.getByTestId('preview-frame')).toContainText(titleEn);
        await page.keyboard.press('Escape');

        await page
            .getByRole('button', { name: 'Simpan semua perubahan' })
            .click();
        await page.waitForURL('**/admin/posts');

        await expect(page.getByText(titleId).first()).toBeVisible();
    });

    test('revisi tersimpan lalu dipulihkan ke form', async ({ page }) => {
        test.setTimeout(120000);
        await loginAsEditor(page);

        const stamp = Date.now();
        const titleV1 = `E2E revisi v1 ${stamp}`;
        const titleV2 = `E2E revisi v2 ${stamp}`;

        // Buat artikel.
        await page.goto('/admin/posts/create');
        await page.locator('#post-title-1').fill(titleV1);
        await page
            .getByRole('button', { name: 'Simpan semua perubahan' })
            .click();
        await page.waitForURL('**/admin/posts');

        // Ubah judul (v2) — menyimpan snapshot v1.
        await page
            .getByRole('row', { name: titleV1 })
            .getByRole('link', { name: 'Ubah' })
            .click();
        await page.locator('#post-title-1').fill(titleV2);
        await page
            .getByRole('button', { name: 'Simpan semua perubahan' })
            .click();
        await page.waitForURL('**/admin/posts');

        // Buka riwayat dari halaman ubah, pulihkan v1.
        await page
            .getByRole('row', { name: titleV2 })
            .getByRole('link', { name: 'Ubah' })
            .click();
        await page.getByRole('button', { name: 'Riwayat' }).click();
        const items = page.getByTestId(/^revision-history-item-/);
        await expect(items.first()).toContainText('v1');
        await items.first().click();
        await page.getByRole('button', { name: 'Pulihkan ke form' }).click();

        await expect(page.locator('#post-title-1')).toHaveValue(titleV1);

        await page
            .getByRole('button', { name: 'Simpan semua perubahan' })
            .click();
        await page.waitForURL('**/admin/posts');
        await expect(page.getByText(titleV1).first()).toBeVisible();
    });

    test('autosave nyata: banner pulihkan lalu bersih saat logout', async ({
        page,
    }) => {
        test.setTimeout(180000);
        await loginAsEditor(page);
        await page.goto('/admin/posts/create');

        const title = `E2E autosave ${Date.now()}`;
        await page.locator('#post-title-1').fill(title);

        // Tunggu snapshot berkala (30 detik) tertulis dengan kunci per akun.
        const key = await page.waitForFunction(
            () => {
                for (let i = 0; i < localStorage.length; i++) {
                    const name = localStorage.key(i);

                    if (name !== null && name.startsWith('autosave:')) {
                        return name;
                    }
                }

                return null;
            },
            null,
            { timeout: 60000 },
        );
        const keyValue = (await key.jsonValue()) as string;
        expect(keyValue).toMatch(/^autosave:v1:user:\d+:post:new$/);

        // Muat ulang → banner Pulihkan muncul → pulihkan.
        await page.reload();
        await expect(page.getByTestId('autosave-banner')).toBeVisible();
        await page.getByRole('button', { name: 'Pulihkan' }).click();
        await expect(page.locator('#post-title-1')).toHaveValue(title);

        // Logout membersihkan draft akun ini (sinyal logout lintas tab
        // boleh tersisa).
        await page.locator('[data-test="sidebar-menu-button"]').click();
        await page.locator('[data-test="logout-button"]').click();
        await page.waitForURL((url) => !url.pathname.startsWith('/admin'));
        const remaining = await page.evaluate(() => {
            const names: string[] = [];

            for (let i = 0; i < localStorage.length; i++) {
                const name = localStorage.key(i);

                if (
                    name !== null &&
                    name.startsWith('autosave:') &&
                    !name.startsWith('autosave:logout:')
                ) {
                    names.push(name);
                }
            }

            return names;
        });
        expect(remaining).toEqual([]);
    });
});
