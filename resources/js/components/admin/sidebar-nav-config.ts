import {
    BarChart3,
    Building2,
    Cpu,
    DatabaseBackup,
    FileText,
    Files,
    FolderTree,
    GalleryVerticalEnd,
    History,
    Home,
    Image,
    Languages,
    LayoutDashboard,
    LayoutTemplate,
    Lightbulb,
    Mail,
    Menu as MenuIcon,
    MessageCircleQuestion,
    Quote,
    Settings as SettingsIcon,
    Shield,
    Sparkles,
    Star,
    Tag,
    Trash2,
    Trophy,
    Users,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { dashboard } from '@/routes/admin';
import activityLog from '@/routes/admin/activity-log';
import aiAssistant from '@/routes/admin/ai-assistant';
import awards from '@/routes/admin/awards';
import backups from '@/routes/admin/backups';
import banners from '@/routes/admin/banners';
import categories from '@/routes/admin/categories';
import contactMessages from '@/routes/admin/contact-messages';
import contentTypes from '@/routes/admin/content-types';
import faqChats from '@/routes/admin/faq-chats';
import galleries from '@/routes/admin/galleries';
import homepage from '@/routes/admin/homepage';
import homepageLinksRoutes from '@/routes/admin/homepage-links';
import innovations from '@/routes/admin/innovations';
import integrityZones from '@/routes/admin/integrity-zones';
import media from '@/routes/admin/media';
import menus from '@/routes/admin/menus';
import pages from '@/routes/admin/pages';
import posts from '@/routes/admin/posts';
import ratingCriteria from '@/routes/admin/rating-criteria';
import ratings from '@/routes/admin/ratings';
import settings from '@/routes/admin/settings';
import tags from '@/routes/admin/tags';
import templates from '@/routes/admin/templates';
import testimonials from '@/routes/admin/testimonials';
import users from '@/routes/admin/users';
import websiteSettings from '@/routes/admin/website-settings';
import widgets from '@/routes/admin/widgets';

/**
 * Tujuh kelompok utama sidebar admin sesuai peta penyederhanaan modul.
 */
export type NavGroup =
    | 'dashboard'
    | 'content'
    | 'media'
    | 'website'
    | 'interaction'
    | 'reports'
    | 'settings';

export type NavItem = {
    label: string;
    href: string;
    icon: LucideIcon;
    group: NavGroup;
    permission?: string;
    dynamicFrom?: 'contentTypes';
    /** Item teknis: tampil di grup Lanjutan yang tertutup-default. */
    advanced?: boolean;
};

/** Urutan tujuh kelompok utama di sidebar admin. */
export const GROUP_ORDER: NavGroup[] = [
    'dashboard',
    'content',
    'media',
    'website',
    'interaction',
    'reports',
    'settings',
];

export const NAV_ITEMS: NavItem[] = [
    // 1. Dashboard
    {
        label: 'Dashboard',
        href: dashboard.url(),
        icon: LayoutDashboard,
        group: 'dashboard',
    },

    // 2. Konten (Semua Konten + entri dinamis jenis konten + Halaman + Kategori & Tag + Sampah)
    {
        label: 'Semua Konten',
        href: posts.index.url(),
        icon: Files,
        group: 'content',
        permission: 'posts.viewAny',
    },
    {
        label: 'Halaman',
        href: pages.index.url(),
        icon: FileText,
        group: 'content',
        permission: 'pages.viewAny',
    },
    {
        label: 'Kategori',
        href: categories.index.url(),
        icon: FolderTree,
        group: 'content',
        permission: 'categories.viewAny',
    },
    {
        label: 'Tag',
        href: tags.index.url(),
        icon: Tag,
        group: 'content',
        permission: 'tags.viewAny',
    },
    {
        label: 'Sampah Konten',
        href: posts.trash.url(),
        icon: Trash2,
        group: 'content',
        permission: 'posts.viewAny',
    },
    {
        label: 'Jenis Konten',
        href: contentTypes.index.url(),
        icon: Files,
        group: 'content',
        permission: 'content-types.viewAny',
        advanced: true,
    },

    // 3. Media (Pustaka Media bersama + Galeri)
    {
        label: 'Pustaka Media',
        href: media.index.url(),
        icon: Image,
        group: 'media',
        permission: 'media.viewAny',
    },
    {
        label: 'Galeri Foto',
        href: galleries.index.url(),
        icon: GalleryVerticalEnd,
        group: 'media',
        permission: 'galleries.viewAny',
    },

    // 4. Kelola Website (Beranda satu pintu, Navigasi, Tata Letak, Identitas & Kontak)
    {
        label: 'Kelola Beranda',
        href: homepage.index.url(),
        icon: Home,
        group: 'website',
        permission: 'admin.access-appearance',
    },
    {
        label: 'Navigasi Menu',
        href: menus.index.url(),
        icon: MenuIcon,
        group: 'website',
        permission: 'admin.access-appearance',
    },
    {
        label: 'Tata Letak & Widget',
        href: widgets.index.url(),
        icon: LayoutTemplate,
        group: 'website',
        permission: 'admin.access-appearance',
    },
    {
        label: 'Identitas & Kontak',
        href: websiteSettings.index.url(),
        icon: Building2,
        group: 'website',
        permission: 'settings.viewAny',
    },
    {
        label: 'Slide Banner',
        href: banners.index.url(),
        icon: Image,
        group: 'website',
        permission: 'admin.access-appearance',
        advanced: true,
    },
    {
        label: 'Tautan & Dokumen Beranda',
        href: homepageLinksRoutes.index.url(),
        icon: Home,
        group: 'website',
        permission: 'admin.access-appearance',
        advanced: true,
    },
    {
        label: 'Inovasi Layanan',
        href: innovations.index.url(),
        icon: Lightbulb,
        group: 'website',
        permission: 'admin.access-appearance',
        advanced: true,
    },
    {
        label: 'Zona Integritas',
        href: integrityZones.index.url(),
        icon: Shield,
        group: 'website',
        permission: 'admin.access-appearance',
        advanced: true,
    },
    {
        label: 'Penghargaan',
        href: awards.index.url(),
        icon: Trophy,
        group: 'website',
        permission: 'admin.access-appearance',
        advanced: true,
    },

    // 5. Interaksi Pengunjung
    {
        label: 'Pesan Kontak',
        href: contactMessages.index.url(),
        icon: Mail,
        group: 'interaction',
        permission: 'contact-messages.viewAny',
    },
    {
        label: 'Testimoni',
        href: testimonials.index.url(),
        icon: Quote,
        group: 'interaction',
        permission: 'testimonials.viewAny',
    },
    {
        label: 'Penilaian Layanan',
        href: ratings.index.url(),
        icon: Star,
        group: 'interaction',
        permission: 'ratings.viewAny',
    },
    {
        label: 'Chatbot FAQ',
        href: faqChats.index.url(),
        icon: MessageCircleQuestion,
        group: 'interaction',
        permission: 'contact-messages.viewAny',
    },

    // 6. Laporan
    {
        label: 'Statistik Pengunjung',
        href: `${dashboard.url()}#visit-stats`,
        icon: BarChart3,
        group: 'reports',
        permission: 'contact-messages.viewAny',
    },
    {
        label: 'Rekap Penilaian & Survei',
        href: ratings.index.url(),
        icon: Star,
        group: 'reports',
        permission: 'ratings.viewAny',
    },

    // 7. Pengaturan
    {
        label: 'Pengguna',
        href: users.index.url(),
        icon: Users,
        group: 'settings',
        permission: 'admin.access-system',
    },
    {
        label: 'Bahasa',
        href: settings.languages.index.url(),
        icon: Languages,
        group: 'settings',
        permission: 'admin.access-system',
    },
    {
        label: 'SEO & Pengaturan Sistem',
        href: settings.index.url(),
        icon: SettingsIcon,
        group: 'settings',
        permission: 'admin.access-system',
    },
    {
        label: 'Asisten AI',
        href: aiAssistant.index.url(),
        icon: Sparkles,
        group: 'settings',
        permission: 'writing-styles.viewAny',
    },
    {
        label: 'Kriteria Penilaian',
        href: ratingCriteria.index.url(),
        icon: Star,
        group: 'settings',
        permission: 'admin.access-system',
        advanced: true,
    },
    {
        label: 'Template Registry',
        href: templates.index.url(),
        icon: LayoutTemplate,
        group: 'settings',
        permission: 'admin.access-system',
        advanced: true,
    },
    {
        label: 'Provider AI Lanjutan',
        href: settings.ai.url(),
        icon: Cpu,
        group: 'settings',
        permission: 'admin.access-system',
        advanced: true,
    },
    {
        label: 'Log Aktivitas',
        href: activityLog.index.url(),
        icon: History,
        group: 'settings',
        permission: 'admin.access-system',
        advanced: true,
    },
    {
        label: 'Cadangan Sistem',
        href: backups.index.url(),
        icon: DatabaseBackup,
        group: 'settings',
        permission: 'admin.access-system',
        advanced: true,
    },
];

export const GROUP_LABELS: Record<NavGroup, string> = {
    dashboard: 'Dashboard',
    content: 'Konten',
    media: 'Media',
    website: 'Kelola Website',
    interaction: 'Interaksi Pengunjung',
    reports: 'Laporan',
    settings: 'Pengaturan',
};
