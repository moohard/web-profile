import { expect, test } from '@playwright/test';
import type { Browser, Page } from '@playwright/test';

const PASSWORD = 'password';

async function login(page: Page, email: string) {
    await page.goto('/login');
    await page.locator('#email').fill(email);
    await page.locator('#password').fill(PASSWORD);
    await page.locator('[data-test="login-button"]').click();
    await page.waitForURL('**/admin**');
}

test.describe('Konkurensi editor', () => {
    test('editor kedua yang menyimpan lebih dulu menang; pertama ditolak', async ({
        browser,
    }: {
        browser: Browser;
    }) => {
        test.setTimeout(120000);
        const stamp = Date.now();
        const titleA = `E2E lock A ${stamp}`;
        const titleB = `E2E lock B ${stamp}`;

        const ctxA = await browser.newContext();
        const ctxB = await browser.newContext();
        const pageA = await ctxA.newPage();
        const pageB = await ctxB.newPage();

        try {
            // A membuat artikel lalu membuka halaman ubah (token 0).
            await login(pageA, 'editor@e2e.test');
            await pageA.goto('/admin/posts/create');
            await pageA.locator('#post-title-1').fill(titleA);
            await pageA
                .getByRole('button', { name: 'Simpan semua perubahan' })
                .click();
            await pageA.waitForURL('**/admin/posts');
            const editHref = await pageA
                .getByRole('row', { name: titleA })
                .getByRole('link', { name: 'Ubah' })
                .getAttribute('href');
            expect(editHref).not.toBeNull();
            await pageA.goto(editHref as string);
            await expect(pageA.locator('#post-title-1')).toHaveValue(titleA);

            // B membuka dan menyimpan lebih dulu (token 0 -> 1).
            await login(pageB, 'editor2@e2e.test');
            await pageB.goto(editHref as string);
            await pageB.locator('#post-title-1').fill(titleB);
            await pageB
                .getByRole('button', { name: 'Simpan semua perubahan' })
                .click();
            await pageB.waitForURL('**/admin/posts');
            await expect(pageB.getByText(titleB).first()).toBeVisible();

            // A menyimpan dengan token basi → ditolak + data B utuh.
            await pageA.locator('#post-title-1').fill(`${titleA} revisi`);
            await pageA
                .getByRole('button', { name: 'Simpan semua perubahan' })
                .click();
            await expect(pageA.getByTestId('lock-conflict')).toBeVisible();
            await expect(pageA.getByTestId('lock-conflict')).toContainText(
                /diubah orang lain/i,
            );
        } finally {
            await ctxA.close();
            await ctxB.close();
        }
    });

    test('logout di tab B menghentikan autosave di tab A', async ({
        browser,
    }: {
        browser: Browser;
    }) => {
        test.setTimeout(180000);
        const ctx = await browser.newContext();
        const pageA = await ctx.newPage();
        const pageB = await ctx.newPage();

        try {
            await login(pageA, 'editor@e2e.test');
            await pageA.goto('/admin/posts/create');
            await pageA.locator('#post-title-1').fill('Draft tab A');

            // Tab B logout — sinyal lintas tab mematikan autosave tab A.
            await pageB.goto('/admin');
            await pageB.locator('[data-test="sidebar-menu-button"]').click();
            await pageB.locator('[data-test="logout-button"]').click();
            await pageB.waitForURL((url) => !url.pathname.startsWith('/admin'));

            await pageA.locator('#post-title-1').fill('Draft tab A lanjutan');

            // Lewati interval autosave 30 detik + margin.
            await pageA.waitForTimeout(35000);

            const drafts = await pageA.evaluate(() => {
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
            expect(drafts).toEqual([]);
        } finally {
            await ctx.close();
        }
    });

    test('akun kedua tidak ditawari draft akun pertama', async ({ page }) => {
        test.setTimeout(180000);
        const title = `E2E isolasi ${Date.now()}`;

        await login(page, 'editor@e2e.test');
        await page.goto('/admin/posts/create');
        await page.locator('#post-title-1').fill(title);

        // Tunggu snapshot tertulis.
        await page.waitForFunction(
            () => {
                for (let i = 0; i < localStorage.length; i++) {
                    const name = localStorage.key(i);

                    if (
                        name !== null &&
                        name.startsWith('autosave:') &&
                        !name.startsWith('autosave:logout:')
                    ) {
                        return true;
                    }
                }

                return false;
            },
            null,
            { timeout: 60000 },
        );

        // Ganti sesi: logout lalu masuk sebagai editor kedua.
        await page.locator('[data-test="sidebar-menu-button"]').click();
        await page.locator('[data-test="logout-button"]').click();
        await page.waitForURL((url) => !url.pathname.startsWith('/admin'));
        await login(page, 'editor2@e2e.test');

        await page.goto('/admin/posts/create');
        await page.waitForLoadState('networkidle');

        await expect(page.getByTestId('autosave-banner')).toHaveCount(0);
        await expect(page.locator('#post-title-1')).toHaveValue('');
    });
});
