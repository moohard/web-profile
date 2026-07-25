import {
    Calculator,
    Calendar,
    FileCheck,
    FileText,
    Gavel,
    HandHelping,
    MessageSquareWarning,
    Scale,
    Users,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';

export interface QuickAccessItem {
    label: string;
    description: string;
    href: string;
    icon: string;
    IconComponent: LucideIcon;
    external: boolean;
    cta: string;
    className?: string;
    accent: 'green' | 'gold' | 'orange';
    tier: 'primary' | 'secondary';
}

export const QUICK_ACCESS_ITEMS: QuickAccessItem[] = [
    {
        label: 'Cek Perkara',
        description:
            'Cek riwayat, tahapan, dan status perkara Anda secara daring melalui SIPP.',
        href: 'https://sipp.pa-penajam.go.id',
        icon: 'FileText',
        IconComponent: FileText,
        external: true,
        cta: 'Cek Perkara',
        accent: 'green',
        tier: 'primary',
    },
    {
        label: 'E-Court',
        description:
            'Layanan pendaftaran perkara, pembayaran, dan pemanggilan secara elektronik.',
        href: 'https://ecourt.mahkamahagung.go.id',
        icon: 'Scale',
        IconComponent: Scale,
        external: true,
        cta: 'Akses E-Court',
        accent: 'gold',
        tier: 'primary',
    },
    {
        label: 'Biaya Perkara',
        description:
            'Hitung estimasi panjar biaya perkara sesuai radius domisili pemohon.',
        href: '/biaya-perkara',
        icon: 'Calculator',
        IconComponent: Calculator,
        external: false,
        cta: 'Hitung Biaya',
        accent: 'orange',
        tier: 'primary',
    },
    {
        label: 'Pengaduan',
        description:
            'Sampaikan pengaduan atau aspirasi pelayanan melalui SIWAS MA RI.',
        href: 'https://siwas.mahkamahagung.go.id',
        icon: 'MessageSquareWarning',
        IconComponent: MessageSquareWarning,
        external: true,
        cta: 'Kirim Pengaduan',
        accent: 'green',
        tier: 'primary',
    },
    {
        label: 'Jadwal Sidang',
        description: 'Lihat jadwal dan informasi persidangan secara berkala.',
        href: 'https://sipp.pa-penajam.go.id/list_jadwal_sidang',
        icon: 'Calendar',
        IconComponent: Calendar,
        external: true,
        cta: 'Lihat Jadwal',
        accent: 'green',
        tier: 'secondary',
    },
    {
        label: 'Validasi Akta Cerai',
        description:
            'Verifikasi keabsahan dokumen akta cerai yang diterbitkan.',
        href: '/validasi-akta-cerai',
        icon: 'FileCheck',
        IconComponent: FileCheck,
        external: false,
        cta: 'Validasi',
        accent: 'gold',
        tier: 'secondary',
    },
    {
        label: 'Prodeo',
        description: 'Informasi syarat berperkara tanpa biaya (prodeo).',
        href: '/prodeo',
        icon: 'HandHelping',
        IconComponent: HandHelping,
        external: false,
        cta: 'Lihat Syarat',
        accent: 'orange',
        tier: 'secondary',
    },
    {
        label: 'Gugatan Mandiri',
        description:
            'Buat gugatan atau permohonan secara mandiri secara daring.',
        href: 'https://gugatanmandiri.badilag.net/',
        icon: 'Gavel',
        IconComponent: Gavel,
        external: true,
        cta: 'Buat Gugatan',
        accent: 'green',
        tier: 'secondary',
    },
    {
        label: 'PTSP',
        description: 'Pelayanan Terpadu Satu Pintu dan informasi petugas.',
        href: '/ptsp',
        icon: 'Users',
        IconComponent: Users,
        external: false,
        cta: 'Info PTSP',
        accent: 'gold',
        tier: 'secondary',
    },
];

export function getPrimaryQuickAccess(
    items: QuickAccessItem[] = QUICK_ACCESS_ITEMS,
): QuickAccessItem[] {
    return items.filter((item) => item.tier === 'primary').slice(0, 4);
}

export function getSecondaryQuickAccess(
    items: QuickAccessItem[] = QUICK_ACCESS_ITEMS,
): QuickAccessItem[] {
    return items.filter((item) => item.tier === 'secondary');
}
