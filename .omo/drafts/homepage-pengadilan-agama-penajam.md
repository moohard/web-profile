---
slug: homepage-pengadilan-agama-penajam
intent: clear
review_required: true
status: approved
approval_gate: approved
plan_path: .omo/plans/homepage-pengadilan-agama-penajam.md
plan_sha256: e0f489c04bba9d5907c7fcef119c0a073c65a7222c72a802cb1f358b3a96e756
review_round_id: r2-homepage-ha-20260724
round_status: completed
pending-action: ready-for-start-work
review:
  momus:
    status: approved
    workspace_root: /Volumes/Dev/Projects/web-profile
    runtime_home: null
    target: .omo/plans/homepage-pengadilan-agama-penajam.md
    round_id: r2-homepage-ha-20260724
    plan_sha256: e0f489c04bba9d5907c7fcef119c0a073c65a7222c72a802cb1f358b3a96e756
    launch_id: launch-momus-r2
    session: ses_06d3f860cffekBv8BF7Xogvgpa
    result: APPROVED
  independent:
    status: approved
    workspace_root: /Volumes/Dev/Projects/web-profile
    runtime_home: null
    target: .omo/plans/homepage-pengadilan-agama-penajam.md
    round_id: r2-homepage-ha-20260724
    plan_sha256: e0f489c04bba9d5907c7fcef119c0a073c65a7222c72a802cb1f358b3a96e756
    launch_id: launch-oracle-r2
    session: ses_06d3f8527ffdJ8OHRIDa8SU7d2
    result: APPROVED
  r1_summary:
    momus: CHANGES_REQUESTED
    independent: CHANGES_REQUESTED
    fixes_applied: stats+Spatie migrator; hero inject HomeController; CRUD routes/permissions; content types; magicui CLI; CTA security; TDD; no HeroBanner; F3 agent QA
  r2_summary:
    momus: APPROVED
    independent: APPROVED
    plan_sha256: e0f489c04bba9d5907c7fcef119c0a073c65a7222c72a802cb1f358b3a96e756
    remaining_blockers: none
---

# Rancangan Halaman Depan Pengadilan Agama Penajam

## Hasil Eksplorasi & Fakta Kunci

### Tech stack saat ini
- Backend: Laravel 13 + Inertia v3 (sudah ada)
- Frontend: React 19 + Tailwind v4 + shadcn/ui (New York) — sudah terkonfigurasi
- File kunci:
  - `routes/web.php:63` → `GET /` rute bernama `home`
  - `app/Http/Controllers/Public/HomeController.php` → merender Inertia page `public/home`
  - `resources/js/pages/public/home.tsx` → halaman beranda (masih skeleton sederhana)
  - `resources/js/components/public/hero.tsx` → komponen Hero existing (image/heading/CTA)
  - `resources/js/layouts/public-layout.tsx` → shell publik dengan slot hero/widget/sidebar/footer
- shadcn/ui: sudah aktif — `components.json` style `new-york`, 25+ komponen UI tersedia di `resources/js/components/ui/`
- magicui: belum ada — tidak ditemukan `magicui` atau `framer-motion` di dependencies.

### Referensi konten: Pengadilan Agama Tenggarong
Sumber: https://pa-tenggarong.go.id/

Konten utama yang relevan untuk ditiru/adapter:
- Welcome banner dengan status "Berpredikat Informatif" dan tautan media sosial
- Slider/hero: Gedung, Motto, Penghargaan WBK, Keterbukaan Informasi Publik, Top Digital Awards
- Quick access grid: Jadwal Sidang, Info Perkara (SIPP), E-Court, Pengaduan (SIWAS), Biaya Perkara, Validasi Akta Cerai
- Layanan ikonik besar: PTSP Online, Gugatan Mandiri, BIOTA Drive Thru, SIPESUT, SIP-PASTI, Validasi AC
- Zona Integritas (6 item visual)
- Panggilan sidang (list terbaru + link arsip)
- Pengumuman (list terbaru + link arsip)
- Berita terbaru (kartu bergambar + link arsip)
- Inovasi pengadilan (grid ikon/link)
- Banner statis: Program Prioritas Badilag, IKM/IPAK/IPKP, PPID

### Kebutuhan UX modern (shadcn + magicui)
- Gunakan shadcn untuk struktur UI (Hero, Card, Button, Badge, Separator, Tabs)
- Gunakan magicui untuk micro-interaksi:
  - `marquee` — untuk media sosial/announcement ticker
  - `bento-grid` — untuk layanan utama grid
  - `number-ticker` — untuk statistik kunjungan/kinerja
  - `animated-list` — untuk daftar berita/pengumuman animasi
  - `animated-gradient-text` — untuk heading hero
  - `flickering-grid`/`grid-pattern` — untuk dekorasi hero background

## Pendekatan yang Direncanakan

### Komponen Frontend Baru (per section)
1. `resources/js/components/public/home/hero-banner.tsx`
   - Full-width hero dengan background image/video, gradient overlay
   - Animated gradient text untuk heading
   - CTA buttons (Ajukan Perkara, Jadwal Sidang, Hubungi Kami)
   - Social media icons bar (mirip PA Tenggarong)
   - Status badge "Berpredikat Informatif" (animated-shiny-text)

2. `resources/js/components/public/home/quick-access.tsx`
   - Bento grid 6 layanan utama (icons + deskripsi singkat)
   - Ikon dari `lucide-react`: Calendar (Jadwal), FileText (Info Perkara), Monitor (E-Court), MessageSquare (Pengaduan), Calculator (Biaya), BadgeCheck (Validasi AC)
   - Hover animations (magicui bento-grid)

3. `resources/js/components/public/home/service-marquee.tsx`
   - Marquee bar untuk layanan: PTSP Online, Gugatan Mandiri, Drive Thru, SIPESUT, SIP-PASTI
   - Auto-scroll horizontal, pause on hover

4. `resources/js/components/public/home/awards-showcase.tsx`
   - Grid 4 penghargaan utama (WBK, KIP, Top Digital, Mediasi Terbaik)
   - Cards dengan ikon trophy/medal, animasi masuk saat scroll (animated-list)
   - Link ke halaman detail masing-masing

5. `resources/js/components/public/home/news-section.tsx`
   - Tabs: Berita | Pengumuman | Panggilan Sidang
   - Kartu berita dengan gambar, tanggal, excerpt (reuse pattern dari `post-archive.tsx`)
   - "Lihat Semua" button ke archive page

6. `resources/js/components/public/home/stats-counter.tsx`
   - Statistik utama: Perkara Masuk, Perkara Putus, Sidang Hari Ini, Kunjungan Website
   - Number ticker animation (magicui)
   - Card grid dengan ikon

7. `resources/js/components/public/home/zona-integritas.tsx`
   - Carousel/grid 6 gambar ZI
   - Modal preview saat klik gambar

8. `resources/js/components/public/home/inovasi-section.tsx`
   - Grid ikon/link inovasi pengadilan
   - Ikon eksternal + tooltip

### Perubahan Backend (Controller)
- `app/Http/Controllers/Public/HomeController.php`
  - Tambah data: `stats`, `awards`, `zonaIntegritas`, `inovasi`
  - Query dari tabel yang relevan (atau SiteSetting)
  - Format: array of objects dengan shape yang konsisten

### Props Inertia yang Diperbarui
```typescript
type HomeProps = PublicLayoutSharedProps & {
  latestPosts: LatestPost[]; // existing
  seo: SeoProps;
  jsonLd?: Record<string, unknown>;
  // Baru:
  stats: {
    perkaraMasuk: number;
    perkaraPutus: number;
    sidangHariIni: number;
    kunjunganWebsite: number;
  };
  awards: Array<{
    id: number;
    title: string;
    description: string;
    image?: string;
    year: number;
    link?: string;
  }>;
  announcements: Array<{
    id: number;
    title: string;
    url: string;
    date: string;
  }>;
  panggilanSidang: Array<{
    id: number;
    title: string;
    url: string;
    date: string;
  }>;
  zonaIntegritas: Array<{
    id: number;
    image: string;
    title: string;
    link?: string;
  }>;
  inovasi: Array<{
    id: number;
    title: string;
    icon: string;
    link: string;
  }>;
};
```

### Layout Integration
- Tetap gunakan `PublicLayout` sebagai shell
- Hero di-render dari `region.hero.enabled` (existing pattern)
- Semua section baru di-render di dalam `<main>` area
- Sidebar tetap opsional via `region.sidebar.enabled`

## Aspek Keamanan & Aksesibilitas
- Semua link eksternal: `target="_blank" rel="noopener noreferrer"`
- Images: `alt` text deskriptif
- Animated elements: hormati `prefers-reduced-motion` (via `motion-reduce:` Tailwind variants)
- Color contrast: minimal WCAG AA
- Keyboard navigasi: semua interaktif elements focusable

## Out of Scope (Must-NOT-Have)
- Tidak menghapus/mengubah halaman lain selain homepage + settings hero + CRUD Awards/Inovasi/ZI
- Tidak menambah authentication baru
- Tidak mengubah footer (kecuali styling minor)
- Tidak membangun ulang semua banner sekunder PA Tenggarong (Program Prioritas Badilag, IKM/IPAK/IPKP, PPID) di rilis ini — hanya 8 section prioritas

## Keputusan scope (setelah Metis)
- Database + admin **DALAM SCOPE** untuk: hero settings, awards, inovasi, zona_integritas
- Klaim konten: **8 section prioritas**, bukan kloning 1:1 seluruh elemen situs Tenggarong
- Hero: **satu CTA** + social dari `footer.social_links`; render **hanya** via `region.hero` di PublicLayout (bukan ganda di home.tsx)
- Stats: key SiteSettings dengan default `0`; tab Berita/Pengumuman/Panggilan fallback array kosong jika content type belum ada

## Approval Gate

**Status: Menunggu Persetujuan**

Saya telah menyelesaikan eksplorasi dan menyusun rancangan berdasarkan:
1. Tech stack shadcn/ui yang sudah aktif
2. Referensi konten dari Pengadilan Agama Tenggarong
3. Pola existing di codebase (public-layout, hero, post-archive)

**Pendekatan yang akan saya rencanakan:**
- Redesign homepage dengan 8 section baru (Hero Banner, Quick Access, Service Marquee, Awards, News Tabs, Stats Counter, Zona Integritas, Inovasi)
- Menggunakan shadcn components + magicui animations
- Backend: tambah data props baru di HomeController
- Frontend: buat komponen modular per section

**Keputusan yang saya ambil (best-practice defaults):**
- Animasi: gunakan magicui untuk UX premium (marquee, bento-grid, number-ticker)
- Layout: full-width hero + content grid (bukan sidebar-focused)
- News: tabs untuk Berita/Pengumuman/Panggilan (bukan terpisah)
- Stats: 4 kartu statistik utama dengan animasi counter
- Awards: grid 4 penghargaan utama (bukan carousel)

**Keputusan yang telah disetujui:**

1. **Warna tema**: Hijau, gold, dan orange (gunakan sebagai aksen utama, pertahankan kontras WCAG AA).

2. **Hero section**: Background hero **dapat diatur dari admin** (bukan hardcode). Dukung gambar dan video.

3. **Section**: Masukkan **semua** section referensi sekarang (Hero, Quick Access, Marquee, Awards, Berita/Pengumuman/Panggilan Sidang, Statistik, Zona Integritas, Inovasi).

**Status: Disetujui — lanjut pembuatan work plan.**
