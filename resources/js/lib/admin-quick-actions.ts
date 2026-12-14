import {
    Building2,
    FileEdit,
    FileText,
    Globe,
    Home,
    PenSquare,
    Phone,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { GROUP_LABELS, NAV_ITEMS } from '@/components/admin/sidebar-nav-config';
import { index as homepageIndex } from '@/routes/admin/homepage';
import { create as pagesCreate } from '@/routes/admin/pages';
import {
    create as postsCreate,
    index as postsIndex,
    trash as postsTrash,
} from '@/routes/admin/posts';
import { index as settingsIndex } from '@/routes/admin/settings';
import { index as websiteSettingsIndex } from '@/routes/admin/website-settings';

export type QuickActionItem = {
    id: string;
    label: string;
    subtitle: string;
    href: string;
    keywords: string[];
    icon: LucideIcon;
    featured?: boolean;
};

type TaskShortcutDefinition = {
    permission: string;
    item: QuickActionItem;
};

const TASK_SHORTCUTS: TaskShortcutDefinition[] = [
    {
        permission: 'posts.create',
        item: {
            id: 'action:create-post',
            label: 'Tulis Konten / Berita Baru',
            subtitle: 'Aksi Cepat · Buat artikel, berita, atau pengumuman',
            href: postsCreate.url(),
            featured: true,
            icon: PenSquare,
            keywords: [
                'tulis',
                'buat',
                'tambah',
                'artikel',
                'berita',
                'pengumuman',
                'konten baru',
                'tulis konten baru',
            ],
        },
    },
    {
        permission: 'pages.create',
        item: {
            id: 'action:create-page',
            label: 'Buat Halaman Baru',
            subtitle:
                'Aksi Cepat · Tambah halaman profil atau informasi statis',
            href: pagesCreate.url(),
            featured: true,
            icon: FileEdit,
            keywords: [
                'buat halaman',
                'halaman baru',
                'tambah halaman',
                'profil',
                'statis',
            ],
        },
    },
    {
        permission: 'settings.viewAny',
        item: {
            id: 'action:settings-contact',
            label: 'Ubah Nomor Kontak, Alamat & WhatsApp',
            subtitle:
                'Identitas & Kontak · Telepon, alamat, email, WhatsApp, peta',
            href: websiteSettingsIndex.url({ query: { tab: 'contact' } }),
            featured: true,
            icon: Phone,
            keywords: [
                'telepon',
                'nomor',
                'kontak',
                'whatsapp',
                'wa',
                'alamat',
                'email',
                'peta',
                'maps',
            ],
        },
    },
    {
        permission: 'settings.viewAny',
        item: {
            id: 'action:settings-identity',
            label: 'Ubah Nama & Logo Website',
            subtitle:
                'Identitas & Kontak · Nama instansi, logo, ikon tab, footer',
            href: websiteSettingsIndex.url({ query: { tab: 'identity' } }),
            featured: true,
            icon: Building2,
            keywords: [
                'logo',
                'favicon',
                'nama website',
                'identitas',
                'footer',
            ],
        },
    },
    {
        permission: 'admin.access-appearance',
        item: {
            id: 'action:homepage',
            label: 'Kelola Banner, Hero & Jam Pelayanan Beranda',
            subtitle: 'Kelola Website · Tampilan halaman depan satu pintu',
            href: homepageIndex.url(),
            featured: true,
            icon: Home,
            keywords: [
                'beranda',
                'banner',
                'hero',
                'jam pelayanan',
                'jadwal',
                'statistik',
                'survei',
                'marquee',
            ],
        },
    },
    {
        permission: 'admin.access-system',
        item: {
            id: 'action:settings-seo',
            label: 'Pengaturan SEO Website',
            subtitle: 'Pengaturan · Judul meta, deskripsi pencarian, sitemap',
            href: settingsIndex.url({ query: { tab: 'seo' } }),
            icon: Globe,
            keywords: ['seo', 'meta', 'og', 'google', 'sitemap'],
        },
    },
];

const NAV_EXTRA_KEYWORDS: Record<string, string[]> = {
    [postsTrash.url()]: ['sampah', 'terhapus', 'pulihkan', 'restore'],
};

type BucketedItem = {
    item: QuickActionItem;
    bucket: number;
    order: number;
};

function mergeUniqueKeywords(
    existing: string[],
    additions: string[],
): string[] {
    const seen = new Set(existing.map((keyword) => keyword.toLowerCase()));
    const merged = [...existing];

    for (const candidate of additions) {
        const trimmed = candidate.trim();

        if (trimmed === '') {
            continue;
        }

        const key = trimmed.toLowerCase();

        if (!seen.has(key)) {
            seen.add(key);
            merged.push(trimmed);
        }
    }

    return merged;
}

export function buildAdminQuickActions(options: {
    userPermissions: string[];
    contentTypes?: { slug: string; name: string }[];
}): QuickActionItem[] {
    const permissionSet = new Set(options.userPermissions);
    const byHref = new Map<string, BucketedItem>();
    let insertionOrder = 0;

    function upsertItem(candidate: QuickActionItem, bucket: number): void {
        const existing = byHref.get(candidate.href);

        if (existing !== undefined) {
            existing.item = {
                ...existing.item,
                keywords: mergeUniqueKeywords(existing.item.keywords, [
                    candidate.label,
                    ...candidate.keywords,
                ]),
            };
            existing.bucket = Math.min(existing.bucket, bucket);

            return;
        }

        byHref.set(candidate.href, {
            item: {
                ...candidate,
                keywords: [...candidate.keywords],
            },
            bucket,
            order: insertionOrder,
        });
        insertionOrder += 1;
    }

    for (const shortcut of TASK_SHORTCUTS) {
        if (!permissionSet.has(shortcut.permission)) {
            continue;
        }

        upsertItem(shortcut.item, shortcut.item.featured === true ? 0 : 3);
    }

    for (const navItem of NAV_ITEMS) {
        if (
            navItem.permission !== undefined &&
            !permissionSet.has(navItem.permission)
        ) {
            continue;
        }

        const groupLabel = GROUP_LABELS[navItem.group];
        const subtitle =
            navItem.advanced === true ? `${groupLabel} · Lanjutan` : groupLabel;

        upsertItem(
            {
                id: `nav:${navItem.href}`,
                label: navItem.label,
                subtitle,
                href: navItem.href,
                keywords: NAV_EXTRA_KEYWORDS[navItem.href] ?? [],
                icon: navItem.icon,
            },
            navItem.advanced === true ? 4 : 1,
        );
    }

    if (permissionSet.has('posts.viewAny')) {
        for (const contentType of options.contentTypes ?? []) {
            upsertItem(
                {
                    id: `content-type:${contentType.slug}`,
                    label: contentType.name,
                    subtitle: `${GROUP_LABELS.content} · Jenis Konten`,
                    href: postsIndex.url({
                        query: { type: contentType.slug },
                    }),
                    keywords: [contentType.slug],
                    icon: FileText,
                },
                2,
            );
        }
    }

    return [...byHref.values()]
        .sort((left, right) =>
            left.bucket !== right.bucket
                ? left.bucket - right.bucket
                : left.order - right.order,
        )
        .map((entry) => entry.item);
}

function splitWords(text: string): string[] {
    return text.split(/[\s/,&·()-]+/).filter(Boolean);
}

function scoreQuickActionMatch(
    item: QuickActionItem,
    normalizedQuery: string,
    tokens: string[],
): number | null {
    const labelLower = item.label.toLowerCase();
    const subtitleLower = item.subtitle.toLowerCase();
    const keywordsLower = item.keywords.map((keyword) => keyword.toLowerCase());
    const labelWords = splitWords(labelLower);

    let score = 0;

    for (const token of tokens) {
        const inLabel = labelLower.includes(token);
        const inSubtitle = subtitleLower.includes(token);
        const inKeywords = keywordsLower.some((keyword) =>
            keyword.includes(token),
        );

        if (!inLabel && !inSubtitle && !inKeywords) {
            return null;
        }

        if (labelLower.startsWith(token)) {
            score += 150;
        } else if (labelWords.some((word) => word.startsWith(token))) {
            score += 120;
        } else if (inLabel) {
            score += 90;
        } else if (
            keywordsLower.some(
                (keyword) =>
                    keyword === token ||
                    keyword.startsWith(token) ||
                    splitWords(keyword).some((word) => word.startsWith(token)),
            )
        ) {
            score += 45;
        } else if (inKeywords) {
            score += 30;
        } else {
            score += 15;
        }
    }

    if (labelLower === normalizedQuery) {
        score += 1000;
    } else if (labelLower.startsWith(normalizedQuery)) {
        score += 600;
    } else if (labelLower.includes(normalizedQuery)) {
        score += 400;
    }

    if (tokens.every((token) => labelLower.includes(token))) {
        score += 250;
    } else if (tokens.some((token) => labelLower.includes(token))) {
        score += 80;
    }

    if (keywordsLower.includes(normalizedQuery)) {
        score += 200;
    } else if (
        keywordsLower.some((keyword) => keyword.startsWith(normalizedQuery))
    ) {
        score += 120;
    }

    if (item.featured === true) {
        score += 5;
    }

    return score;
}

export function filterAdminQuickActions(
    actions: QuickActionItem[],
    query: string,
    limit = 8,
): QuickActionItem[] {
    if (limit <= 0) {
        return [];
    }

    const normalizedQuery = query.trim().toLowerCase().replace(/\s+/g, ' ');

    if (normalizedQuery === '') {
        const featured = actions.filter((item) => item.featured === true);
        const others = actions.filter((item) => item.featured !== true);

        return [...featured, ...others].slice(0, limit);
    }

    const tokens = normalizedQuery.split(' ').filter(Boolean);
    const matches: { item: QuickActionItem; score: number; index: number }[] =
        [];

    actions.forEach((item, index) => {
        const score = scoreQuickActionMatch(item, normalizedQuery, tokens);

        if (score !== null) {
            matches.push({ item, score, index });
        }
    });

    return matches
        .sort((left, right) =>
            right.score !== left.score
                ? right.score - left.score
                : left.index - right.index,
        )
        .slice(0, limit)
        .map((entry) => entry.item);
}
