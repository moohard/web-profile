import { FileText } from 'lucide-react';
import { describe, expect, it } from 'vitest';
import {
    buildAdminQuickActions,
    filterAdminQuickActions,
} from './admin-quick-actions';
import type { QuickActionItem } from './admin-quick-actions';

const ALL_PERMISSIONS = [
    'posts.viewAny',
    'posts.create',
    'pages.viewAny',
    'pages.create',
    'categories.viewAny',
    'tags.viewAny',
    'content-types.viewAny',
    'media.viewAny',
    'media.create',
    'galleries.viewAny',
    'admin.access-appearance',
    'settings.viewAny',
    'contact-messages.viewAny',
    'testimonials.viewAny',
    'ratings.viewAny',
    'admin.access-system',
    'writing-styles.viewAny',
];

const AUTHOR_PERMISSIONS = [
    'posts.viewAny',
    'posts.create',
    'media.viewAny',
    'media.create',
];

const SAMPLE_CONTENT_TYPES = [
    { slug: 'berita', name: 'Berita' },
    { slug: 'pengumuman', name: 'Pengumuman' },
];

describe('buildAdminQuickActions', () => {
    it('menyertakan seluruh pintasan aksi berorientasi tugas beserta kata kunci dan status featured untuk peran berizin penuh', () => {
        const actions = buildAdminQuickActions({
            userPermissions: ALL_PERMISSIONS,
            contentTypes: SAMPLE_CONTENT_TYPES,
        });

        const byHref = new Map(actions.map((item) => [item.href, item]));

        const createPost = byHref.get('/admin/posts/create');
        expect(createPost).toBeDefined();
        expect(createPost?.label).toBe('Tulis Konten / Berita Baru');
        expect(createPost?.featured).toBe(true);
        expect(createPost?.keywords).toEqual(
            expect.arrayContaining([
                'tulis',
                'buat',
                'tambah',
                'artikel',
                'berita',
                'pengumuman',
            ]),
        );

        const createPage = byHref.get('/admin/pages/create');
        expect(createPage).toBeDefined();
        expect(createPage?.label).toBe('Buat Halaman Baru');
        expect(createPage?.featured).toBe(true);
        expect(createPage?.keywords).toEqual(
            expect.arrayContaining(['buat halaman', 'profil', 'statis']),
        );

        const editContact = byHref.get('/admin/website-settings?tab=contact');
        expect(editContact).toBeDefined();
        expect(editContact?.label).toBe('Ubah Nomor Kontak, Alamat & WhatsApp');
        expect(editContact?.featured).toBe(true);
        expect(editContact?.keywords).toEqual(
            expect.arrayContaining([
                'telepon',
                'nomor',
                'kontak',
                'whatsapp',
                'wa',
                'alamat',
                'email',
                'peta',
                'maps',
            ]),
        );

        const editIdentity = byHref.get('/admin/website-settings?tab=identity');
        expect(editIdentity).toBeDefined();
        expect(editIdentity?.label).toBe('Ubah Nama & Logo Website');
        expect(editIdentity?.featured).toBe(true);
        expect(editIdentity?.keywords).toEqual(
            expect.arrayContaining([
                'logo',
                'favicon',
                'nama website',
                'identitas',
                'footer',
            ]),
        );

        const manageHomepage = byHref.get('/admin/homepage');
        expect(manageHomepage).toBeDefined();
        expect(manageHomepage?.label).toBe(
            'Kelola Banner, Hero & Jam Pelayanan Beranda',
        );
        expect(manageHomepage?.featured).toBe(true);
        expect(manageHomepage?.keywords).toEqual(
            expect.arrayContaining([
                'beranda',
                'banner',
                'hero',
                'jam pelayanan',
                'jadwal',
                'statistik',
                'survei',
                'marquee',
            ]),
        );

        const seoSettings = byHref.get('/admin/settings?tab=seo');
        expect(seoSettings).toBeDefined();
        expect(seoSettings?.label).toBe('Pengaturan SEO Website');
        expect(seoSettings?.featured).not.toBe(true);
        expect(seoSettings?.keywords).toEqual(
            expect.arrayContaining(['seo', 'meta', 'og', 'google', 'sitemap']),
        );
    });

    it('menggabungkan NAV_ITEMS, contentTypes dinamis, serta mendeduplikasi berdasarkan href tanpa entri ganda', () => {
        const actions = buildAdminQuickActions({
            userPermissions: ALL_PERMISSIONS,
            contentTypes: SAMPLE_CONTENT_TYPES,
        });

        const hrefs = actions.map((item) => item.href);
        expect(new Set(hrefs).size).toBe(hrefs.length);

        expect(hrefs).toContain('/admin/posts?type=berita');
        expect(hrefs).toContain('/admin/posts?type=pengumuman');
        expect(hrefs).toContain('/admin/posts/trash');
        expect(hrefs).toContain('/admin/ratings');

        // /admin/homepage hanya muncul sekali dengan pintasan tugas ber-keyword kaya mengambil prioritas,
        // namun pencarian label sidebar "Kelola Beranda" tetap cocok.
        const homepageMatches = actions.filter(
            (item) => item.href === '/admin/homepage',
        );
        expect(homepageMatches).toHaveLength(1);
        expect(homepageMatches[0]?.label).toBe(
            'Kelola Banner, Hero & Jam Pelayanan Beranda',
        );

        const searchKelolaBeranda = filterAdminQuickActions(
            actions,
            'Kelola Beranda',
        );
        expect(searchKelolaBeranda[0]?.href).toBe('/admin/homepage');
    });

    it('membatasi katalog secara ketat sesuai permission Author dan menyembunyikan modul tidak berizin', () => {
        const authorActions = buildAdminQuickActions({
            userPermissions: AUTHOR_PERMISSIONS,
            contentTypes: SAMPLE_CONTENT_TYPES,
        });

        const hrefs = authorActions.map((item) => item.href);

        // Yang berhak dilihat Author:
        expect(hrefs).toContain('/admin/posts/create');
        expect(hrefs).toContain('/admin/posts');
        expect(hrefs).toContain('/admin/posts?type=berita');
        expect(hrefs).toContain('/admin/posts?type=pengumuman');
        expect(hrefs).toContain('/admin/media');

        // Yang tidak boleh pernah muncul untuk Author:
        expect(hrefs).not.toContain('/admin/homepage');
        expect(hrefs).not.toContain('/admin/website-settings');
        expect(hrefs).not.toContain('/admin/website-settings?tab=contact');
        expect(hrefs).not.toContain('/admin/website-settings?tab=identity');
        expect(hrefs).not.toContain('/admin/menus');
        expect(hrefs).not.toContain('/admin/contact-messages');
        expect(hrefs).not.toContain('/admin/settings');
        expect(hrefs).not.toContain('/admin/settings?tab=seo');
        expect(hrefs).not.toContain('/admin/pages');
        expect(hrefs).not.toContain('/admin/pages/create');
    });

    it('menyembunyikan contentTypes dinamis apabila user tidak memiliki posts.viewAny serta menjaga gate masing-masing aksi', () => {
        const mediaOnlyActions = buildAdminQuickActions({
            userPermissions: ['media.viewAny'],
            contentTypes: SAMPLE_CONTENT_TYPES,
        });

        const hrefs = mediaOnlyActions.map((item) => item.href);
        expect(hrefs).toContain('/admin/media');
        expect(hrefs).not.toContain('/admin/posts');
        expect(hrefs).not.toContain('/admin/posts/create');
        expect(hrefs).not.toContain('/admin/posts?type=berita');
        expect(hrefs).not.toContain('/admin/posts?type=pengumuman');
    });
});

describe('filterAdminQuickActions', () => {
    it('mengembalikan maksimal limit item saat query kosong dengan memprioritaskan featured diikuti navigasi utama', () => {
        const actions = buildAdminQuickActions({
            userPermissions: ALL_PERMISSIONS,
            contentTypes: SAMPLE_CONTENT_TYPES,
        });

        const defaultSuggestions = filterAdminQuickActions(actions, '   ');
        expect(defaultSuggestions).toHaveLength(8);

        const featuredCount = defaultSuggestions.filter(
            (item) => item.featured === true,
        ).length;
        expect(featuredCount).toBe(5);

        // Seluruh item featured berada di urutan paling atas sebelum item non-featured.
        for (let index = 0; index < featuredCount; index += 1) {
            expect(defaultSuggestions[index]?.featured).toBe(true);
        }

        for (
            let index = featuredCount;
            index < defaultSuggestions.length;
            index += 1
        ) {
            expect(defaultSuggestions[index]?.featured).not.toBe(true);
        }

        // Item navigasi teratas mengikuti setelah item featured.
        expect(defaultSuggestions[featuredCount]?.href).toBe('/admin');
        expect(defaultSuggestions[featuredCount + 1]?.href).toBe(
            '/admin/posts',
        );

        // Tetap memprioritaskan featured meski urutannya di belakang dalam array input.
        const custom: QuickActionItem[] = [
            {
                id: 'nav-1',
                label: 'Dashboard',
                subtitle: 'Dashboard',
                href: '/admin',
                keywords: [],
                icon: FileText,
            },
            {
                id: 'feat-1',
                label: 'Aksi Unggulan',
                subtitle: 'Aksi Cepat',
                href: '/admin/posts/create',
                keywords: [],
                icon: FileText,
                featured: true,
            },
        ];
        expect(filterAdminQuickActions(custom, '', 1)[0]?.id).toBe('feat-1');
    });

    it('mencocokkan multi-token case-insensitive dan memeringkat kecocokan prefix/label di atas keyword-only', () => {
        const sample: QuickActionItem[] = [
            {
                id: 'keyword-only',
                label: 'Pengaturan Umum',
                subtitle: 'Konfigurasi dasar',
                href: '/admin/general',
                keywords: ['panduan layanan publik'],
                icon: FileText,
            },
            {
                id: 'label-substring',
                label: 'Kelola Panduan Layanan',
                subtitle: 'Kelola Website',
                href: '/admin/guides-manage',
                keywords: ['publik'],
                icon: FileText,
            },
            {
                id: 'label-prefix',
                label: 'Panduan Layanan Publik',
                subtitle: 'Halaman informasi',
                href: '/admin/guides',
                keywords: [],
                icon: FileText,
            },
        ];

        const ranked = filterAdminQuickActions(sample, 'PANDUAN   layanan');
        expect(ranked.map((item) => item.id)).toEqual([
            'label-prefix',
            'label-substring',
            'keyword-only',
        ]);

        // Token yang tidak cocok di mana pun menggugurkan item.
        expect(
            filterAdminQuickActions(sample, 'panduan tidakada'),
        ).toHaveLength(0);
    });

    it('menemukan tujuan yang tepat untuk kueri bahasa sehari-hari non-developer', () => {
        const actions = buildAdminQuickActions({
            userPermissions: ALL_PERMISSIONS,
            contentTypes: SAMPLE_CONTENT_TYPES,
        });

        expect(
            filterAdminQuickActions(actions, 'nomor whatsapp')[0]?.href,
        ).toBe('/admin/website-settings?tab=contact');

        expect(filterAdminQuickActions(actions, 'jam pelayanan')[0]?.href).toBe(
            '/admin/homepage',
        );

        expect(filterAdminQuickActions(actions, 'tulis berita')[0]?.href).toBe(
            '/admin/posts/create',
        );

        expect(filterAdminQuickActions(actions, 'sampah')[0]?.href).toBe(
            '/admin/posts/trash',
        );

        expect(filterAdminQuickActions(actions, 'logo website')[0]?.href).toBe(
            '/admin/website-settings?tab=identity',
        );

        expect(filterAdminQuickActions(actions, 'buat halaman')[0]?.href).toBe(
            '/admin/pages/create',
        );

        expect(filterAdminQuickActions(actions, 'seo google')[0]?.href).toBe(
            '/admin/settings?tab=seo',
        );
    });
});
