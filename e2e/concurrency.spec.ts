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
    test('tab pra-deploy: simpan tanpa token ditolak, pesan server tampil setelah reload paksa', async ({
        page,
    }: {
        page: Page;
    }) => {
        // ASSET_URL kosong di produksi → versi aset mengikuti hash manifest,
        // sehingga tab pra-deploy yang menyimpan dimuat ulang paksa. Di e2e
        // versi konstan (ASSET_URL diisi), jadi versi pra-deploy dikirim
        // eksplisit lewat fetch.
        test.setTimeout(120000);
        const stamp = Date.now();
        const title = `E2E pra-deploy ${stamp}`;

        await login(page, 'editor@e2e.test');
        await page.goto('/admin/posts/create');
        await page.locator('#post-title-1').fill(title);
        await page
            .getByRole('button', { name: 'Simpan semua perubahan' })
            .click();
        await page.waitForURL('**/admin/posts');
        const editHref = await page
            .getByRole('row', { name: title })
            .getByRole('link', { name: 'Ubah' })
            .getAttribute('href');
        expect(editHref).not.toBeNull();
        await page.goto(editHref as string);

        // Ketikan terakhir — setelah reload hanya tersisa di snapshot autosave.
        await page.locator('#post-title-1').fill(`${title} draft`);
        await triggerAutosave(page);

        // Snapshot form pra-deploy belum mengenal lock_version: ubah ke
        // format lama dan kunci penulisan ulang saat halaman dibongkar.
        await page.evaluate(() => {
            const setItem = Storage.prototype.setItem;

            for (let i = 0; i < localStorage.length; i++) {
                const name = localStorage.key(i);

                if (name === null || !name.startsWith('autosave:v')) {
                    continue;
                }

                const snapshot = JSON.parse(
                    localStorage.getItem(name) ?? '{}',
                ) as {
                    baseLockVersion?: unknown;
                    data?: { form?: Record<string, unknown> };
                };

                delete snapshot.baseLockVersion;
                delete snapshot.data?.form?.lock_version;
                setItem.call(localStorage, name, JSON.stringify(snapshot));
            }

            Storage.prototype.setItem = function (
                this: Storage,
                name: string,
                value: string,
            ) {
                if (name.startsWith('autosave:v')) {
                    return;
                }

                return setItem.call(this, name, value);
            };
        });

        // Tab dibuka sebelum deploy: form lama tanpa lock_version. fetch
        // mengikuti 303 lalu mengirim ulang header yang sama — persis XHR
        // klien lama, termasuk versi aset pra-deploy.
        const outcome = await page.evaluate(async (editUrl) => {
            const initialPage = JSON.parse(
                document.querySelector(
                    'script[data-page="app"][type="application/json"]',
                )?.textContent ?? '{}',
            ) as {
                props: {
                    post: { type_id: number };
                    languages: { id: number }[];
                };
            };
            const xsrf = decodeURIComponent(
                document.cookie
                    .split('; ')
                    .find((cookie) => cookie.startsWith('XSRF-TOKEN='))
                    ?.slice('XSRF-TOKEN='.length) ?? '',
            );
            const response = await fetch(editUrl.replace(/\/edit$/, ''), {
                method: 'PUT',
                headers: {
                    'Content-Type': 'application/json',
                    Accept: 'text/html, application/xhtml+xml',
                    'X-Requested-With': 'XMLHttpRequest',
                    'X-Inertia': 'true',
                    'X-Inertia-Version': 'pra-deploy',
                    'X-XSRF-TOKEN': xsrf,
                },
                body: JSON.stringify({
                    type_id: initialPage.props.post.type_id,
                    translations: [
                        {
                            language_id: initialPage.props.languages[0]?.id,
                            title: 'Judul dari klien lama',
                            slug: null,
                            body: null,
                            status: 'Draft',
                            published_at: null,
                            meta_title: null,
                            meta_description: null,
                        },
                    ],
                }),
            });

            return {
                status: response.status,
                location: response.headers.get('x-inertia-location'),
            };
        }, editHref as string);

        // Redirect back membawa versi aset lama → 409: klien lama tak sempat
        // merender pesan; satu-satunya jalan keluar adalah full reload.
        expect(outcome.status).toBe(409);
        expect(outcome.location).toBe(page.url());

        // Klien Inertia menanggapi 409 + X-Inertia-Location URL sama dengan
        // window.location.reload().
        await page.reload();

        // Error sesi bertahan melewati 409: klien baru menampilkan pesan
        // penolakan dari server ...
        await expect(page.getByTestId('lock-conflict')).toContainText(
            /Salin dulu pekerjaan yang belum tersimpan/i,
        );
        // ... data server utuh (form lama tak menimpa) ...
        await expect(page.locator('#post-title-1')).toHaveValue(title);
        // ... dan draft format lama masih ditawarkan, dengan dasar tak dikenal.
        await expect(page.getByTestId('autosave-banner')).toContainText(
            /versi dasar draft ini tidak diketahui/i,
        );

        // Pemulihan: draft lama tak membawa token, jadi penyimpanan tetap
        // ditolak sampai editor memilih rebase secara eksplisit.
        await page.getByRole('button', { name: 'Pulihkan' }).click();
        await expect(page.locator('#post-title-1')).toHaveValue(
            `${title} draft`,
        );
        await expect(page.getByTestId('autosave-conflict')).toBeVisible();
        await page
            .getByRole('button', { name: 'Simpan semua perubahan' })
            .click();
        await expect(page.getByTestId('lock-conflict')).toContainText(
            /Salin dulu pekerjaan yang belum tersimpan/i,
        );
        expect(page.url()).toContain('/edit');

        await page
            .getByRole('button', {
                name: 'Pertahankan draft saya (timpa versi server)',
            })
            .click();
        await page
            .getByRole('button', { name: 'Simpan semua perubahan' })
            .click();
        await page.waitForURL('**/admin/posts');
        await expect(page.getByText(`${title} draft`).first()).toBeVisible();
    });

    test('tab pra-deploy tanpa reload: penolakan tampil sebagai toast, isi form tetap utuh', async ({
        page,
    }: {
        page: Page;
    }) => {
        // ASSET_URL diisi di e2e (playwright.config.ts), sehingga versi aset
        // Inertia konstan: tab pra-deploy TIDAK dimuat ulang dan memproses
        // redirect back dengan JavaScript lamanya. Form lama tak merender
        // error lock_version — satu-satunya jalur UI yang dikenalnya adalah
        // toast flash (useFlashToast, tak berubah sejak pra-locking).
        test.setTimeout(120000);
        const stamp = Date.now();
        const title = `E2E pra-deploy toast ${stamp}`;

        await login(page, 'editor@e2e.test');
        await page.goto('/admin/posts/create');
        await page.locator('#post-title-1').fill(title);
        await page
            .getByRole('button', { name: 'Simpan semua perubahan' })
            .click();
        await page.waitForURL('**/admin/posts');
        const editHref = await page
            .getByRole('row', { name: title })
            .getByRole('link', { name: 'Ubah' })
            .getAttribute('href');
        expect(editHref).not.toBeNull();
        await page.goto(editHref as string);
        const postId = Number(
            /\/posts\/(\d+)\/edit$/.exec(editHref as string)?.[1],
        );
        expect(Number.isInteger(postId)).toBe(true);

        // Form lama tak mengenal lock_version: buang field itu dari submit
        // nyata. Permintaan tetap diproses klien Inertia (header, redirect,
        // toast) — hanya payloadnya yang meniru form pra-deploy.
        const updateUrl = new RegExp(`/admin/posts/${postId}(?:\\?.*)?$`);
        await page.route(updateUrl, async (route) => {
            if (route.request().method() !== 'PUT') {
                await route.continue();

                return;
            }

            const body = route.request().postDataJSON() as Record<
                string,
                unknown
            >;

            delete body.lock_version;
            await route.continue({ postData: JSON.stringify(body) });
        });

        // Penanda di window: hilang bila halaman sempat dimuat ulang.
        await page.evaluate(() => {
            (window as { pr6HalamanSama?: boolean }).pr6HalamanSama = true;
        });
        await page.locator('#post-title-1').fill(`${title} draft`);
        await page
            .getByRole('button', { name: 'Simpan semua perubahan' })
            .click();

        // Toast flash membawa instruksi dari server ...
        await expect(
            page.locator('[data-sonner-toast][data-type="error"]'),
        ).toContainText(/Salin dulu pekerjaan yang belum tersimpan/i);
        // ... halaman tidak dimuat ulang dan ketika tetap di form ...
        expect(
            await page.evaluate(
                () => (window as { pr6HalamanSama?: boolean }).pr6HalamanSama,
            ),
        ).toBe(true);
        await expect(page.locator('#post-title-1')).toHaveValue(
            `${title} draft`,
        );
        expect(page.url()).toContain('/edit');

        // ... dan data server utuh.
        await page.unroute(updateUrl);
        await page.reload();
        await expect(page.locator('#post-title-1')).toHaveValue(title);
    });
});
