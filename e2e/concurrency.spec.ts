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

/**
 * Picu penulisan autosave nyata (kode produksi yang sama) tanpa menunggu
 * interval 30 detik, lalu tunggu snapshot tertulis di localStorage.
 */
async function triggerAutosave(page: Page) {
    await page.evaluate(() => {
        Object.defineProperty(document, 'visibilityState', {
            value: 'hidden',
            configurable: true,
        });
        document.dispatchEvent(new Event('visibilitychange'));
    });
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
        { timeout: 10000 },
    );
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

            // Data pemenang (B) tetap utuh setelah request A ditolak.
            await pageB.goto(editHref as string);
            await expect(pageB.locator('#post-title-1')).toHaveValue(titleB);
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

    test('restore autosave basi ditolak; rebase eksplisit baru sukses', async ({
        browser,
    }: {
        browser: Browser;
    }) => {
        test.setTimeout(120000);
        const stamp = Date.now();
        const titleA = `E2E P1 A ${stamp}`;
        const titleB = `E2E P1 B ${stamp}`;

        const ctxA = await browser.newContext();
        const ctxB = await browser.newContext();
        const pageA = await ctxA.newPage();
        const pageB = await ctxB.newPage();

        try {
            // A membuat artikel lalu menulis draft autosave (token 0).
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
            await pageA.locator('#post-title-1').fill(`${titleA} draft`);
            await triggerAutosave(pageA);

            // B menyimpan segera (token 0 -> 1, bisa sedetik sama).
            await login(pageB, 'editor2@e2e.test');
            await pageB.goto(editHref as string);
            await pageB.locator('#post-title-1').fill(titleB);
            await pageB
                .getByRole('button', { name: 'Simpan semua perubahan' })
                .click();
            await pageB.waitForURL('**/admin/posts');

            // A reload: banner konflik (token, bukan timestamp).
            await pageA.reload();
            await expect(pageA.getByTestId('autosave-banner')).toBeVisible();
            await expect(pageA.getByTestId('autosave-banner')).toContainText(
                /berubah setelah draft/i,
            );

            // A pulihkan: isi draft kembali + peringatan + submit ditolak.
            await pageA.getByRole('button', { name: 'Pulihkan' }).click();
            await expect(pageA.locator('#post-title-1')).toHaveValue(
                `${titleA} draft`,
            );
            await expect(pageA.getByTestId('autosave-conflict')).toBeVisible();
            await pageA
                .getByRole('button', { name: 'Simpan semua perubahan' })
                .click();
            await expect(pageA.getByTestId('lock-conflict')).toBeVisible();
            expect(pageA.url()).toContain('/edit');

            // Rebase eksplisit → simpan sukses menimpa B secara sadar.
            await pageA
                .getByRole('button', {
                    name: 'Pertahankan draft saya (timpa versi server)',
                })
                .click();
            await expect(pageA.getByTestId('autosave-conflict')).toHaveCount(0);
            await pageA
                .getByRole('button', { name: 'Simpan semua perubahan' })
                .click();
            await pageA.waitForURL('**/admin/posts');
            await expect(
                pageA.getByText(`${titleA} draft`).first(),
            ).toBeVisible();
        } finally {
            await ctxA.close();
            await ctxB.close();
        }
    });

    test('restore autosave basi halaman juga ditolak sampai rebase', async ({
        browser,
    }: {
        browser: Browser;
    }) => {
        test.setTimeout(120000);
        const stamp = Date.now();
        const titleA = `E2E P1 hal A ${stamp}`;
        const titleB = `E2E P1 hal B ${stamp}`;

        const ctxA = await browser.newContext();
        const ctxB = await browser.newContext();
        const pageA = await ctxA.newPage();
        const pageB = await ctxB.newPage();

        try {
            await login(pageA, 'editor@e2e.test');
            await pageA.goto('/admin/pages/create');
            await pageA.locator('#page-title-1').fill(titleA);
            await pageA
                .getByRole('button', { name: 'Simpan semua perubahan' })
                .click();
            await pageA.waitForURL('**/admin/pages');
            const editHref = await pageA
                .getByRole('row', { name: titleA })
                .getByRole('link', { name: 'Ubah' })
                .getAttribute('href');
            expect(editHref).not.toBeNull();
            await pageA.goto(editHref as string);
            await pageA.locator('#page-title-1').fill(`${titleA} draft`);
            await triggerAutosave(pageA);

            await login(pageB, 'editor2@e2e.test');
            await pageB.goto(editHref as string);
            await pageB.locator('#page-title-1').fill(titleB);
            await pageB
                .getByRole('button', { name: 'Simpan semua perubahan' })
                .click();
            await pageB.waitForURL('**/admin/pages');

            await pageA.reload();
            await expect(pageA.getByTestId('autosave-banner')).toBeVisible();
            await expect(pageA.getByTestId('autosave-banner')).toContainText(
                /berubah setelah draft/i,
            );

            await pageA.getByRole('button', { name: 'Pulihkan' }).click();
            await expect(pageA.locator('#page-title-1')).toHaveValue(
                `${titleA} draft`,
            );
            await expect(pageA.getByTestId('autosave-conflict')).toBeVisible();
            await pageA
                .getByRole('button', { name: 'Simpan semua perubahan' })
                .click();
            await expect(pageA.getByTestId('lock-conflict')).toBeVisible();
            expect(pageA.url()).toContain('/edit');

            await pageA
                .getByRole('button', {
                    name: 'Pertahankan draft saya (timpa versi server)',
                })
                .click();
            await pageA
                .getByRole('button', { name: 'Simpan semua perubahan' })
                .click();
            await pageA.waitForURL('**/admin/pages');
            await expect(
                pageA.getByText(`${titleA} draft`).first(),
            ).toBeVisible();
        } finally {
            await ctxA.close();
            await ctxB.close();
        }
    });

    test('submit basi sebelum snapshot pertama tak memajukan token dasar draft', async ({
        browser,
    }: {
        browser: Browser;
    }) => {
        test.setTimeout(180000);
        const stamp = Date.now();
        const titleA = `E2E P1b A ${stamp}`;
        const titleB = `E2E P1b B ${stamp}`;

        const ctxA = await browser.newContext();
        const ctxB = await browser.newContext();
        const pageA = await ctxA.newPage();
        const pageB = await ctxB.newPage();

        try {
            // A membuat artikel dan membuka ubah (token 0) TANPA autosave.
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

            // B menyimpan lebih dulu (token 0 -> 1).
            await login(pageB, 'editor2@e2e.test');
            await pageB.goto(editHref as string);
            await pageB.locator('#post-title-1').fill(titleB);
            await pageB
                .getByRole('button', { name: 'Simpan semua perubahan' })
                .click();
            await pageB.waitForURL('**/admin/posts');

            // A mengetik lalu submit basi: ditolak, Inertia back membawa props
            // server terbaru sementara isi form A masih berbasis token 0.
            await pageA.locator('#post-title-1').fill(`${titleA} revisi`);
            await pageA
                .getByRole('button', { name: 'Simpan semua perubahan' })
                .click();
            await expect(pageA.getByTestId('lock-conflict')).toBeVisible();
            expect(pageA.url()).toContain('/edit');

            // Snapshot pertama ditulis SETELAH props server berubah.
            await triggerAutosave(pageA);

            // Reload + restore: token dasar harus tetap 0, jadi submit tetap
            // ditolak dan perubahan B tak bisa ditimpa tanpa rebase eksplisit.
            await pageA.reload();
            await expect(pageA.getByTestId('autosave-banner')).toBeVisible();
            await pageA.getByRole('button', { name: 'Pulihkan' }).click();
            await expect(pageA.locator('#post-title-1')).toHaveValue(
                `${titleA} revisi`,
            );
            await pageA
                .getByRole('button', { name: 'Simpan semua perubahan' })
                .click();
            await expect(pageA.getByTestId('lock-conflict')).toBeVisible();
            expect(pageA.url()).toContain('/edit');

            // Data pemenang (B) tetap utuh.
            await pageB.goto(editHref as string);
            await expect(pageB.locator('#post-title-1')).toHaveValue(titleB);
        } finally {
            await ctxA.close();
            await ctxB.close();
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
