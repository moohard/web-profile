<?php

declare(strict_types=1);

namespace Database\Seeders;

use App\Enums\LinkType;
use App\Enums\MenuLocation;
use App\Enums\PageMode;
use App\Models\ContentType;
use App\Models\Language;
use App\Models\Menu;
use App\Models\MenuItem;
use App\Models\Page;
use App\Settings\SiteSettings;
use App\Support\PublicLayoutProps;
use Illuminate\Database\Seeder;

/**
 * Struktur navigasi standar pengadilan agama + halaman pendukungnya.
 * Idempoten: aman dijalankan ulang, tidak menimpa data kontak yang sudah diisi.
 */
class PublicNavigationSeeder extends Seeder
{
    public function run(): void
    {
        $langId = Language::query()->where('code', 'id')->value('id');

        if (! $langId) {
            return;
        }

        $langEn = Language::query()->where('code', 'en')->value('id');

        $this->seedPages((int) $langId);
        $this->seedMenu(MenuLocation::Header, 'Menu Utama', $this->headerTree(), (int) $langId, $langEn);
        $this->seedMenu(MenuLocation::Footer, 'Menu Footer', $this->footerTree(), (int) $langId, $langEn);
        $this->seedContactSettings();

        PublicLayoutProps::flushCache();
    }

    private function seedPages(int $langId): void
    {
        foreach ($this->pages() as $index => $page) {
            $model = Page::query()->firstOrCreate(
                ['template_key' => 'page-'.$page['slug']],
                [
                    'mode' => PageMode::Code,
                    'hero_enabled' => true,
                    'sidebar_enabled' => false,
                ],
            );

            $existing = $model->translations()->where('language_id', $langId)->first();
            $html = $this->pageHtml($page['title'], $page['intro'], $page['points']);

            if ($existing !== null) {
                // Perbarui hanya konten yang masih berupa kerangka bawaan seeder.
                if (str_contains((string) ($existing->content['html'] ?? ''), 'diperbarui melalui menu Admin')) {
                    $existing->update(['content' => ['html' => $html]]);
                }

                continue;
            }

            $model->translations()->create([
                'language_id' => $langId,
                'slug' => $page['slug'],
                'title' => $page['title'],
                'content' => ['html' => $html],
                'hero_heading' => $page['title'],
                'hero_subheading' => $page['intro'],
                'status' => 'Published',
                'meta_description' => $page['intro'],
                'meta_title' => $page['title'],
            ]);

            unset($index);
        }
    }

    /**
     * @param  list<string>  $points
     */
    private function pageHtml(string $title, string $intro, array $points): string
    {
        $items = implode('', array_map(
            static fn (string $point): string => '<li>'.e($point).'</li>',
            $points,
        ));

        return '<h2>Ringkasan</h2>'
            .'<p>'.e($intro).'</p>'
            .'<h2>Poin penting</h2>'
            .'<ul>'.$items.'</ul>'
            .'<h2>Dasar layanan</h2>'
            .'<p>Layanan ini diselenggarakan mengacu pada peraturan perundang-undangan dan '
            .'Standar Pelayanan Peradilan yang berlaku di lingkungan peradilan agama.</p>'
            .'<h2>Apakah layanan ini dikenakan biaya?</h2>'
            .'<p>Komponen biaya mengikuti ketentuan resmi yang berlaku dan diumumkan secara terbuka. '
            .'Rincian panjar biaya perkara dapat dilihat pada halaman <a href="/biaya-perkara">Biaya Perkara</a>, '
            .'sedangkan masyarakat tidak mampu dapat mengajukan <a href="/prodeo">Prodeo</a>.</p>'
            .'<h2>Bagaimana cara mendapatkan bantuan?</h2>'
            .'<p>Hubungi petugas Pelayanan Terpadu Satu Pintu (PTSP) pada jam layanan, manfaatkan '
            .'<a href="/posbakum">Pos Bantuan Hukum</a>, atau kirim pertanyaan melalui halaman '
            .'<a href="/kontak">Hubungi Kami</a>.</p>'
            .'<p><em>Halaman <strong>'.e($title).'</strong> ini dapat diperbarui melalui menu Admin → Halaman.</em></p>';
    }

    /**
     * @param  list<array<string, mixed>>  $tree
     */
    private function seedMenu(MenuLocation $location, string $name, array $tree, int $langId, ?int $langEn): void
    {
        $menu = Menu::query()->firstOrCreate(
            ['location' => $location->value],
            ['name' => $name],
        );

        if ($menu->allItems()->exists()) {
            $this->backfillCaptions($menu, $tree);

            return;
        }

        foreach ($tree as $index => $node) {
            $parent = $this->createItem($menu, null, $node, $index, $langId, $langEn);

            foreach ($node['children'] ?? [] as $childIndex => $child) {
                $this->createItem($menu, $parent->id, $child, $childIndex, $langId, $langEn);
            }
        }
    }

    /**
     * Isi sub-label untuk menu yang sudah terlanjur dibuat tanpa caption.
     *
     * @param  list<array<string, mixed>>  $tree
     */
    private function backfillCaptions(Menu $menu, array $tree): void
    {
        $captions = collect($tree)
            ->filter(fn (array $node): bool => isset($node['caption']))
            ->mapWithKeys(fn (array $node): array => [$node['label'] => $node['caption']])
            ->all();

        if ($captions === []) {
            return;
        }

        $menu->allItems()->with('translations')->get()
            ->each(function (MenuItem $item) use ($captions): void {
                $item->translations->each(function ($translation) use ($captions): void {
                    $caption = $captions[$translation->label] ?? null;

                    if ($caption !== null && blank($translation->caption)) {
                        $translation->update(['caption' => $caption]);
                    }
                });
            });
    }

    /**
     * @param  array<string, mixed>  $node
     */
    private function createItem(Menu $menu, ?int $parentId, array $node, int $index, int $langId, ?int $langEn): MenuItem
    {
        $type = $node['type'] ?? 'url';
        $linkRef = null;

        if ($type === 'archive') {
            $linkRef = (string) ContentType::query()->where('slug', $node['ref'])->value('id');
        }

        $item = MenuItem::query()->create([
            'menu_id' => $menu->id,
            'parent_id' => $parentId,
            'link_type' => $type === 'archive' ? LinkType::ContentArchive : LinkType::Url,
            'link_ref' => $linkRef,
            'url' => $type === 'archive' ? null : $node['url'],
            'sort_order' => ($index + 1) * 10,
        ]);

        $item->translations()->create([
            'language_id' => $langId,
            'label' => $node['label'],
            'caption' => $node['caption'] ?? null,
        ]);

        if ($langEn !== null) {
            $item->translations()->create([
                'language_id' => $langEn,
                'label' => $node['label_en'] ?? $node['label'],
                'caption' => $node['caption_en'] ?? null,
            ]);
        }

        return $item;
    }

    private function seedContactSettings(): void
    {
        $site = app(SiteSettings::class);
        $changed = false;

        if (blank($site->site_name) || $site->site_name === 'Papenajam') {
            $site->site_name = 'Pengadilan Agama Penajam';
            $changed = true;
        }

        if (blank($site->address)) {
            $site->address = 'Jl. Propinsi Km. 6, Kelurahan Nipah-Nipah, Kecamatan Penajam, Kabupaten Penajam Paser Utara, Kalimantan Timur 76141';
            $changed = true;
        }

        if (blank($site->phone)) {
            $site->phone = '(0542) 7211023';
            $changed = true;
        }

        if (blank($site->email)) {
            $site->email = 'info@pa-penajam.go.id';
            $changed = true;
        }

        if ($site->social_links === []) {
            $site->social_links = [
                'facebook' => 'https://www.facebook.com/',
                'instagram' => 'https://www.instagram.com/',
                'youtube' => 'https://www.youtube.com/',
            ];
            $changed = true;
        }

        if (blank($site->maps_embed)) {
            $site->maps_embed = 'https://www.google.com/maps?q=Pengadilan%20Agama%20Penajam&output=embed';
            $changed = true;
        }

        if ($changed) {
            $site->save();
        }
    }

    /** @return list<array{slug: string, title: string, intro: string, points: list<string>}> */
    private function pages(): array
    {
        return [
            ['slug' => 'sejarah', 'title' => 'Sejarah Pengadilan', 'intro' => 'Riwayat pembentukan dan perkembangan Pengadilan Agama Penajam sebagai pelaksana kekuasaan kehakiman di lingkungan peradilan agama.', 'points' => ['Dasar hukum pembentukan pengadilan', 'Perkembangan gedung dan wilayah pelayanan', 'Kepemimpinan dari masa ke masa']],
            ['slug' => 'visi-misi', 'title' => 'Visi & Misi', 'intro' => 'Visi dan misi Pengadilan Agama Penajam yang selaras dengan cetak biru pembaruan peradilan Mahkamah Agung RI.', 'points' => ['Terwujudnya Pengadilan Agama Penajam yang Agung', 'Menjaga kemandirian badan peradilan', 'Memberikan pelayanan hukum yang berkeadilan', 'Meningkatkan kredibilitas dan transparansi']],
            ['slug' => 'struktur-organisasi', 'title' => 'Struktur Organisasi', 'intro' => 'Susunan organisasi dan tata kerja Pengadilan Agama Penajam beserta pembagian tugas tiap unit.', 'points' => ['Ketua dan Wakil Ketua', 'Hakim', 'Kepaniteraan', 'Kesekretariatan']],
            ['slug' => 'tugas-pokok-dan-fungsi', 'title' => 'Tugas Pokok & Fungsi', 'intro' => 'Tugas pokok dan fungsi Pengadilan Agama sesuai Undang-Undang Nomor 7 Tahun 1989 beserta perubahannya.', 'points' => ['Memeriksa, mengadili, dan menyelesaikan perkara tingkat pertama', 'Fungsi pengawasan dan pembinaan', 'Fungsi administratif dan pelayanan publik']],
            ['slug' => 'profil-pegawai', 'title' => 'Profil Hakim & Pegawai', 'intro' => 'Profil pimpinan, hakim, serta aparatur Pengadilan Agama Penajam yang melayani pencari keadilan.', 'points' => ['Pimpinan pengadilan', 'Majelis hakim', 'Pejabat kepaniteraan dan kesekretariatan']],
            ['slug' => 'wilayah-yurisdiksi', 'title' => 'Wilayah Yurisdiksi', 'intro' => 'Cakupan wilayah hukum Pengadilan Agama Penajam di Kabupaten Penajam Paser Utara.', 'points' => ['Kecamatan Penajam', 'Kecamatan Waru', 'Kecamatan Babulu', 'Kecamatan Sepaku']],
            ['slug' => 'prosedur-berperkara', 'title' => 'Prosedur Berperkara', 'intro' => 'Tahapan pendaftaran dan penyelesaian perkara di Pengadilan Agama Penajam, mulai dari pendaftaran hingga putusan.', 'points' => ['Menyiapkan surat gugatan/permohonan dan berkas pendukung', 'Mendaftar melalui PTSP atau e-Court', 'Membayar panjar biaya perkara', 'Mengikuti mediasi dan persidangan', 'Menerima salinan putusan/akta cerai']],
            ['slug' => 'biaya-perkara', 'title' => 'Biaya Perkara', 'intro' => 'Komponen dan estimasi panjar biaya perkara sesuai radius wilayah pemanggilan para pihak.', 'points' => ['Biaya pendaftaran perkara', 'Biaya panggilan sesuai radius', 'Biaya redaksi dan meterai', 'Sisa panjar dikembalikan kepada pihak']],
            ['slug' => 'posbakum', 'title' => 'Pos Bantuan Hukum (Posbakum)', 'intro' => 'Layanan konsultasi dan pembuatan dokumen hukum secara cuma-cuma bagi masyarakat tidak mampu.', 'points' => ['Konsultasi hukum gratis', 'Bantuan pembuatan surat gugatan/permohonan', 'Syarat: surat keterangan tidak mampu']],
            ['slug' => 'prodeo', 'title' => 'Prodeo (Berperkara Gratis)', 'intro' => 'Layanan pembebasan biaya perkara bagi masyarakat tidak mampu sesuai ketentuan Mahkamah Agung RI.', 'points' => ['Mengajukan permohonan prodeo bersamaan gugatan', 'Melampirkan SKTM/KIS/KKS', 'Ditetapkan melalui penetapan majelis hakim']],
            ['slug' => 'sidang-keliling', 'title' => 'Sidang Keliling', 'intro' => 'Layanan persidangan di luar gedung pengadilan untuk menjangkau masyarakat yang jauh dari kantor.', 'points' => ['Lokasi dan jadwal sidang keliling', 'Jenis perkara yang dilayani', 'Persyaratan dan pendaftaran']],
            ['slug' => 'ptsp', 'title' => 'Pelayanan Terpadu Satu Pintu (PTSP)', 'intro' => 'Satu pintu layanan administrasi perkara dan informasi publik Pengadilan Agama Penajam.', 'points' => ['Meja informasi dan pengaduan', 'Pendaftaran perkara dan pengambilan produk pengadilan', 'Jam layanan sesuai jadwal pelayanan']],
            ['slug' => 'validasi-akta-cerai', 'title' => 'Validasi Akta Cerai', 'intro' => 'Verifikasi keaslian akta cerai yang diterbitkan Pengadilan Agama Penajam.', 'points' => ['Menyiapkan nomor akta cerai', 'Mengajukan validasi melalui PTSP', 'Hasil validasi diterbitkan secara resmi']],
            ['slug' => 'zona-integritas', 'title' => 'Zona Integritas', 'intro' => 'Komitmen pembangunan Zona Integritas menuju Wilayah Bebas dari Korupsi (WBK) dan Wilayah Birokrasi Bersih Melayani (WBBM).', 'points' => ['Manajemen perubahan', 'Penataan tata laksana', 'Penguatan pengawasan', 'Peningkatan kualitas pelayanan publik']],
            ['slug' => 'lhkpn', 'title' => 'LHKPN & LHKASN', 'intro' => 'Kepatuhan pelaporan harta kekayaan penyelenggara negara dan aparatur sipil negara.', 'points' => ['Kewajiban pelaporan tahunan', 'Rekapitulasi kepatuhan pelaporan', 'Tautan e-LHKPN KPK']],
            ['slug' => 'standar-operasional-prosedur', 'title' => 'Standar Operasional Prosedur', 'intro' => 'Dokumen SOP kepaniteraan dan kesekretariatan sebagai acuan mutu pelayanan.', 'points' => ['SOP kepaniteraan', 'SOP kesekretariatan', 'Standar waktu penyelesaian layanan']],
            ['slug' => 'laporan-kinerja', 'title' => 'Laporan & Kinerja', 'intro' => 'Dokumen akuntabilitas kinerja, laporan tahunan, dan realisasi anggaran.', 'points' => ['Laporan Kinerja Instansi Pemerintah (LKjIP)', 'Laporan tahunan', 'Realisasi anggaran dan pengadaan']],
            ['slug' => 'survei-kepuasan-masyarakat', 'title' => 'Survei Kepuasan Masyarakat', 'intro' => 'Hasil Survei Kepuasan Masyarakat (SKM) dan Survei Persepsi Anti Korupsi (SPAK) sebagai umpan balik layanan.', 'points' => ['Metodologi dan periode survei', 'Nilai indeks kepuasan', 'Tindak lanjut perbaikan layanan']],
        ];
    }

    /** @return list<array<string, mixed>> */
    private function headerTree(): array
    {
        return [
            ['label' => 'Beranda', 'label_en' => 'Home', 'caption' => 'Halaman Utama', 'url' => '/'],
            ['label' => 'Profil', 'label_en' => 'Profile', 'caption' => 'PA Penajam', 'url' => '/sejarah', 'children' => [
                ['label' => 'Sejarah Pengadilan', 'label_en' => 'Court History', 'url' => '/sejarah'],
                ['label' => 'Visi & Misi', 'label_en' => 'Vision & Mission', 'url' => '/visi-misi'],
                ['label' => 'Struktur Organisasi', 'label_en' => 'Organisation Structure', 'url' => '/struktur-organisasi'],
                ['label' => 'Tugas Pokok & Fungsi', 'label_en' => 'Duties & Functions', 'url' => '/tugas-pokok-dan-fungsi'],
                ['label' => 'Profil Hakim & Pegawai', 'label_en' => 'Judges & Staff', 'url' => '/profil-pegawai'],
                ['label' => 'Wilayah Yurisdiksi', 'label_en' => 'Jurisdiction', 'url' => '/wilayah-yurisdiksi'],
            ]],
            ['label' => 'Layanan Publik', 'label_en' => 'Public Services', 'caption' => 'Prosedur & Bantuan Hukum', 'url' => '/prosedur-berperkara', 'children' => [
                ['label' => 'Prosedur Berperkara', 'label_en' => 'Case Procedure', 'url' => '/prosedur-berperkara'],
                ['label' => 'Biaya Perkara', 'label_en' => 'Case Fees', 'url' => '/biaya-perkara'],
                ['label' => 'Pendaftaran e-Court', 'label_en' => 'e-Court Registration', 'url' => 'https://ecourt.mahkamahagung.go.id'],
                ['label' => 'Pos Bantuan Hukum', 'label_en' => 'Legal Aid Post', 'url' => '/posbakum'],
                ['label' => 'Prodeo', 'label_en' => 'Free of Charge', 'url' => '/prodeo'],
                ['label' => 'Sidang Keliling', 'label_en' => 'Mobile Court', 'url' => '/sidang-keliling'],
                ['label' => 'PTSP', 'label_en' => 'One-Stop Service', 'url' => '/ptsp'],
            ]],
            ['label' => 'Informasi Perkara', 'label_en' => 'Case Information', 'caption' => 'SIPP & Jadwal Sidang', 'url' => 'https://sipp.pa-penajam.go.id', 'children' => [
                ['label' => 'Cek Perkara (SIPP)', 'label_en' => 'Case Tracking (SIPP)', 'url' => 'https://sipp.pa-penajam.go.id'],
                ['label' => 'Jadwal Sidang', 'label_en' => 'Hearing Schedule', 'url' => 'https://sipp.pa-penajam.go.id/list_jadwal_sidang'],
                ['label' => 'Direktori Putusan', 'label_en' => 'Decision Directory', 'url' => 'https://putusan3.mahkamahagung.go.id/pengadilan/profil/pengadilan/pa-penajam.html'],
                ['label' => 'Validasi Akta Cerai', 'label_en' => 'Divorce Certificate Validation', 'url' => '/validasi-akta-cerai'],
                ['label' => 'Panggilan Sidang', 'label_en' => 'Court Summons', 'type' => 'archive', 'ref' => 'panggilan-sidang'],
            ]],
            ['label' => 'Transparansi', 'label_en' => 'Transparency', 'caption' => 'Keterbukaan Informasi', 'url' => '/zona-integritas', 'children' => [
                ['label' => 'Zona Integritas', 'label_en' => 'Integrity Zone', 'url' => '/zona-integritas'],
                ['label' => 'LHKPN & LHKASN', 'label_en' => 'Asset Reports', 'url' => '/lhkpn'],
                ['label' => 'Standar Operasional Prosedur', 'label_en' => 'Standard Procedures', 'url' => '/standar-operasional-prosedur'],
                ['label' => 'Laporan & Kinerja', 'label_en' => 'Reports & Performance', 'url' => '/laporan-kinerja'],
                ['label' => 'Survei Kepuasan Masyarakat', 'label_en' => 'Public Satisfaction Survey', 'url' => '/survei-kepuasan-masyarakat'],
                ['label' => 'Pengaduan (SIWAS)', 'label_en' => 'Complaints (SIWAS)', 'url' => 'https://siwas.mahkamahagung.go.id'],
            ]],
            ['label' => 'Berita', 'label_en' => 'News', 'caption' => 'Kabar & Pengumuman', 'type' => 'archive', 'ref' => 'berita', 'children' => [
                ['label' => 'Berita Terkini', 'label_en' => 'Latest News', 'type' => 'archive', 'ref' => 'berita'],
                ['label' => 'Pengumuman', 'label_en' => 'Announcements', 'type' => 'archive', 'ref' => 'pengumuman'],
                ['label' => 'Agenda', 'label_en' => 'Agenda', 'type' => 'archive', 'ref' => 'agenda'],
                ['label' => 'Artikel', 'label_en' => 'Articles', 'type' => 'archive', 'ref' => 'artikel'],
            ]],
            ['label' => 'Hubungi Kami', 'label_en' => 'Contact Us', 'caption' => 'Alamat & Kontak', 'url' => '/kontak'],
        ];
    }

    /** @return list<array<string, mixed>> */
    private function footerTree(): array
    {
        return [
            ['label' => 'Profil Pengadilan', 'label_en' => 'Court Profile', 'url' => '/sejarah'],
            ['label' => 'Prosedur Berperkara', 'label_en' => 'Case Procedure', 'url' => '/prosedur-berperkara'],
            ['label' => 'Biaya Perkara', 'label_en' => 'Case Fees', 'url' => '/biaya-perkara'],
            ['label' => 'Zona Integritas', 'label_en' => 'Integrity Zone', 'url' => '/zona-integritas'],
            ['label' => 'Berita', 'label_en' => 'News', 'type' => 'archive', 'ref' => 'berita'],
            ['label' => 'Testimoni', 'label_en' => 'Testimonials', 'url' => '/testimoni'],
            ['label' => 'Hubungi Kami', 'label_en' => 'Contact Us', 'url' => '/kontak'],
        ];
    }
}
