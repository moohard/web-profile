import {
    Calculator,
    Calendar,
    FileCheck,
    FileText,
    MessageSquareWarning,
    Scale,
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
}

export const QUICK_ACCESS_ITEMS: QuickAccessItem[] = [
    {
        label: 'Jadwal Sidang',
        description:
            'Lihat jadwal dan informasi persidangan Pengadilan Agama Penajam secara berkala dan akurat.',
        href: 'https://sipp.pa-penajam.go.id/list_jadwal_sidang',
        icon: 'Calendar',
        IconComponent: Calendar,
        external: true,
        cta: 'Lihat Jadwal',
        className: 'lg:col-span-2 col-span-3',
        accent: 'green',
    },
    {
        label: 'Info Perkara',
        description:
            'Cek riwayat, tahapan, dan status perkara Anda secara daring melalui SIPP.',
        href: 'https://sipp.pa-penajam.go.id',
        icon: 'FileText',
        IconComponent: FileText,
        external: true,
        cta: 'Cek Perkara',
        className: 'lg:col-span-1 col-span-3',
        accent: 'gold',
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
        className: 'lg:col-span-1 col-span-3',
        accent: 'orange',
    },
    {
        label: 'Pengaduan',
        description:
            'Sampaikan pengaduan atau aspirasi pelayanan melalui saluran resmi SIWAS MA RI.',
        href: 'https://siwas.mahkamahagung.go.id',
        icon: 'MessageSquareWarning',
        IconComponent: MessageSquareWarning,
        external: true,
        cta: 'Kirim Pengaduan',
        className: 'lg:col-span-2 col-span-3',
        accent: 'green',
    },
    {
        label: 'Biaya Perkara',
        description:
            'Hitung estimasi panjar biaya perkara sesuai dengan radius domisili pemohon.',
        href: '/biaya-perkara',
        icon: 'Calculator',
        IconComponent: Calculator,
        external: false,
        cta: 'Hitung Biaya',
        className: 'lg:col-span-2 col-span-3',
        accent: 'gold',
    },
    {
        label: 'Validasi Akta Cerai',
        description:
            'Verifikasi keabsahan dan keaslian dokumen akta cerai yang diterbitkan.',
        href: '/validasi-akta-cerai',
        icon: 'FileCheck',
        IconComponent: FileCheck,
        external: false,
        cta: 'Validasi Dokumen',
        className: 'lg:col-span-1 col-span-3',
        accent: 'orange',
    },
];
