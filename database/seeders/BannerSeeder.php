<?php

declare(strict_types=1);

namespace Database\Seeders;

use App\Models\Banner;
use App\Models\BannerTranslation;
use App\Models\Language;
use Illuminate\Database\Seeder;

class BannerSeeder extends Seeder
{
    public function run(): void
    {
        Banner::query()->delete();

        $idLang = self::languageId('id');
        $enLang = self::languageId('en');

        $banners = [
            [
                'title' => 'Pelayanan Terpadu & Peradilan Elektronik Modern',
                'subtitle' => 'Pengadilan Agama Penajam menghadirkan layanan administrasi perkara, pendaftaran gugatan online (e-Filing), pembayaran panjar elektronik (e-Payment), dan pemanggilan sidang digital (e-Summons).',
                'eyebrow' => 'Layanan Prioritas',
                'cta_text' => 'Ajukan Perkara via e-Court',
                'cta_link' => 'https://ecourt.mahkamahagung.go.id',
                'secondary_cta_text' => 'Cari Informasi Perkara',
                'secondary_cta_link' => 'https://sipp.pa-penajam.go.id',
                'image_path' => '/images/banners/banner-1-ecourt.svg',
                'media_type' => 'image',
                'is_active' => true,
                'sort_order' => 1,
                'en' => [
                    'title' => 'Integrated Services & Modern Electronic Judiciary',
                    'subtitle' => 'Penajam Religious Court provides online case filing (e-Filing), electronic fee payment (e-Payment), and digital court summons (e-Summons) for citizens.',
                    'eyebrow' => 'Priority Service',
                    'cta_text' => 'File Case via e-Court',
                    'secondary_cta_text' => 'Search Case Info',
                ],
            ],
            [
                'title' => 'Komitmen Pelayanan Bersih, Transparan, & Akuntabel',
                'subtitle' => 'Mewujudkan birokrasi peradilan yang bebas dari korupsi serta melayani masyarakat Kabupaten Penajam Paser Utara dengan prima, adil, dan berintegritas tinggi.',
                'eyebrow' => 'Zona Integritas (WBK/WBBM)',
                'cta_text' => 'Laporan & Inovasi WBK',
                'cta_link' => '/page/zona-integritas',
                'secondary_cta_text' => 'Survei Kepuasan Masyarakat',
                'secondary_cta_link' => '#survei',
                'image_path' => '/images/banners/banner-2-integrity.svg',
                'media_type' => 'image',
                'is_active' => true,
                'sort_order' => 2,
                'en' => [
                    'title' => 'Committed to Clean, Transparent, & Accountable Service',
                    'subtitle' => 'Realizing a corruption-free judicial bureaucracy serving the public of Penajam Paser Utara with utmost fairness and high integrity.',
                    'eyebrow' => 'Integrity Zone (WBK/WBBM)',
                    'cta_text' => 'Integrity Reports & Innovation',
                    'secondary_cta_text' => 'Public Satisfaction Survey',
                ],
            ],
            [
                'title' => 'Keadilan untuk Semua Lapisan Masyarakat',
                'subtitle' => 'Dapatkan layanan konsultasi hukum, pembuatan dokumen gugatan mandiri, dan bantuan hukum prodeo bebas biaya bagi masyarakat tidak mampu di Posbakum PA Penajam.',
                'eyebrow' => 'Pos Bantuan Hukum (Posbakum)',
                'cta_text' => 'Konsultasi Layanan PTSP',
                'cta_link' => '#kontak',
                'secondary_cta_text' => 'Panduan Berperkara',
                'secondary_cta_link' => '/page/prosedur-perkara',
                'image_path' => '/images/banners/banner-3-posbakum.svg',
                'media_type' => 'image',
                'is_active' => true,
                'sort_order' => 3,
                'en' => [
                    'title' => 'Justice for All Members of the Community',
                    'subtitle' => 'Access legal consultation, self-guided lawsuit drafting, and pro bono legal aid free of charge for underprivileged citizens.',
                    'eyebrow' => 'Legal Aid Center (Posbakum)',
                    'cta_text' => 'PTSP Service Desk',
                    'secondary_cta_text' => 'Court Procedure Guide',
                ],
            ],
        ];

        foreach ($banners as $data) {
            $enData = $data['en'];
            unset($data['en']);

            /** @var Banner $banner */
            $banner = Banner::create($data);

            if ($idLang !== null) {
                BannerTranslation::create([
                    'banner_id' => $banner->id,
                    'language_id' => $idLang,
                    'title' => $banner->title,
                    'subtitle' => $banner->subtitle,
                    'eyebrow' => $banner->eyebrow,
                    'cta_text' => $banner->cta_text,
                    'secondary_cta_text' => $banner->secondary_cta_text,
                ]);
            }

            if ($enLang !== null) {
                BannerTranslation::create([
                    'banner_id' => $banner->id,
                    'language_id' => $enLang,
                    'title' => $enData['title'],
                    'subtitle' => $enData['subtitle'],
                    'eyebrow' => $enData['eyebrow'],
                    'cta_text' => $enData['cta_text'],
                    'secondary_cta_text' => $enData['secondary_cta_text'],
                ]);
            }
        }
    }

    /**
     * Cari id bahasa atau null bila belum ada — seeder melewati bahasa
     * tersebut grasi alih-alih menggagalkan seluruh db:seed.
     */
    private static function languageId(string $code): ?int
    {
        $id = Language::query()->where('code', $code)->value('id');

        return $id === null ? null : (int) $id;
    }
}
