# Review UI/UX — Website Pengadilan Agama Penajam (Juli 2026)

Metode: code review menyeluruh atas seluruh halaman publik (`resources/js/pages/public/*`, `resources/js/components/public/**`) dan design tokens (`resources/css/app.css`, `design_guidelines.json`). Halaman admin **tidak** direview sesuai arahan. Runtime PHP/Composer/node_modules tidak tersedia di pod ini sehingga review dilakukan berbasis kode + screenshot yang sudah ada dari sesi testing sebelumnya (`test_reports/nav_1920.png`, `footer_desktop.png`), bukan browsing langsung.

## Ringkasan

Dibandingkan baseline "kaku" yang tercatat di `memory/PRD.md` (9 blok section seragam, hero pendek tanpa lapisan, tipografi generik, nol animasi), kondisi saat ini **sudah jauh lebih baik**: identitas hijau/gold/orange konsisten, tipografi display (Newsreader) + body (Plus Jakarta Sans) diterapkan luas, hero berlapis dengan motif & panel info, mega-menu, animasi masuk (`Reveal`), dan `data-testid` sangat lengkap. Namun ada beberapa pola yang **berisiko menghadirkan kembali kekakuan dalam bentuk baru** — repetisi komponen dan konsistensi lintas halaman — yang dirinci di bawah.

## Temuan

### 1. Referensi desain untuk konten admin sudah usang (P1)
`docs/design-system/component-reference.md` — dipakai sebagai acuan `MARKUP_CONFORM` saat admin menambah HTML — masih memuat markup generik lama (`bg-slate-900`, `rounded bg-primary`, tanpa token hijau/gold/Newsreader/motif). Jika konten admin (halaman/berita) dibuat mengikuti referensi ini, hasilnya akan tampak kaku dan tidak konsisten dengan sisa situs yang sudah kaya secara visual. Ini adalah kemungkinan sumber "kekakuan" yang masih tersembunyi.

### 2. Header section pada halaman dalam tidak memakai komponen bersama (P1)
`SectionHeading` (eyebrow + garis gold + judul display + subtitle) sudah jadi pola resmi di homepage, tapi `page-show.tsx`, `post-archive.tsx`, `post-show.tsx`, `search.tsx`, dan `sitemap.tsx` masing-masing menulis ulang markup serupa secara manual (5 implementasi berbeda untuk pola yang sama). Akibatnya ukuran (`text-3xl` vs `text-4xl`), tracking, dan struktur sedikit berbeda antar halaman — konsistensi visual "halaman dalam" jadi rapuh dan lebih sulit dipelihara.

### 3. Section terang ("paper" vs "white") hampir tidak terbedakan (P2)
Di homepage, dari 9 section bertema, 6 memakai tone `paper`/`white` (News, LiveInfo, HoursAgenda, DocumentDownloads, Innovations, Survey) dan hanya 2 memakai `forest` (Stats, Awards). Karena `--paper` (krem sangat pucat) dan `bg-card` (putih) nyaris identik secara visual, urutan panjang section terang ini bisa kembali terasa monoton sebelum mencapai band hijau — mirip masalah "9 blok berturut-turut" versi awal, meski kini komposisi kartu di dalamnya lebih variatif.

### 4. Animasi masuk seragam di semua tempat (P2)
Komponen `Reveal` (fade + rise 24px, durasi 0.55s, easing sama) dipakai berulang di hampir seluruh section — quick-access, news, live-info, dokumen, inovasi, zona integritas, penghargaan, survei, arsip berita, hasil pencarian, peta situs. Variasinya hanya `delay`. Secara individual bagus, tapi karena satu-satunya gerakan yang pernah dipakai di seluruh situs adalah gerakan yang sama, scroll pengalaman terasa berulang di halaman panjang.

### 5. Empty state tidak konsisten (P3)
Beberapa komponen (`Innovations`, `IntegrityZones`, `AwardsShowcase`) menampilkan fallback teks abu-abu polos saat data kosong, sementara `post-archive.tsx` dan `search.tsx` sudah punya empty state yang lebih baik (kartu dashed-border + ikon). Tidak seragam antar section homepage.

### 6. Temuan minor dari sesi testing sebelumnya (P3, non-visual)
Testing agent iterasi 7 mencatat bug kecil pada skema `BreadcrumbList` JSON-LD (parent tanpa `item` URL absolut di `/posbakum` & `/kontak`, parent "Berita" hilang pada breadcrumb detail berita). Tidak berdampak pada tampilan, tapi memengaruhi SEO breadcrumb rich-result.

## Hal yang sudah baik (tidak perlu diubah)
- Hero beranda: berlapis, motif geometris, gradient radial, dua CTA jelas, panel "Status hari ini" dinamis.
- Mega-menu + sub-label gold pada navigasi, versi mobile dengan accordion.
- Editorial `NewsSection` (sorotan besar + daftar bernomor + tab pil) jauh lebih hidup dari grid kartu generik.
- `QuickAccess` bento asimetris yang bertumpuk di atas hero — solusi elegan untuk transisi hero→konten.
- Footer dengan CTA band melayang, jam pelayanan, peta, dan rating — informatif tanpa terasa penuh sesak.
- Aksesibilitas: `focus-visible` ring konsisten, `aria-*` lengkap, `prefers-reduced-motion` dihormati di banyak tempat.
- `data-testid` sangat lengkap di seluruh komponen publik.

## Rekomendasi (urutan prioritas)

**P1**
1. Perbarui `component-reference.md` agar mencerminkan token & komponen brand aktual (forest/gold/Newsreader/motif/rule-gold), supaya konten yang dibuat lewat admin tidak kembali kaku.
2. Ekstrak komponen `PageHeader` bersama (eyebrow + rule-gold + H1 + subtitle) dan pakai di `page-show`, `post-archive`, `post-show`, `search`, `sitemap` — 1 sumber kebenaran, bukan 5 duplikasi.

**P2**
3. Pertegas beda visual `paper` vs `white`, atau kurangi jumlah section terang berurutan di homepage (mis. gabungkan LiveInfoCards + HoursAgenda ke satu section) agar ritme hijau/terang lebih tegas.
4. Tambah 1–2 variasi gerakan masuk (mis. slide dari kiri/kanan bergantian per section, atau scale-in untuk band statistik) supaya scroll tidak terasa berulang.

**P3**
5. Satukan empty state ke satu komponen (gaya dashed-card + ikon yang sudah ada di `post-archive`/`search`) dan terapkan ke `Innovations`, `IntegrityZones`, `AwardsShowcase`.
6. Perbaiki `item` URL absolut & parent "Berita" yang hilang pada BreadcrumbList JSON-LD (temuan testing iterasi 7).

## Catatan
Review ini murni analisis kode (tidak ada perubahan file). Untuk validasi visual langsung (screenshot/browser), lingkungan PHP/Composer/Node perlu disiapkan ulang di pod ini karena saat ini kosong.
