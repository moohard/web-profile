# PRD — Website Company Profile CMS (Pengadilan Agama Penajam)

## Problem statement (asli)
"analisa project saya dan review ui/ux dari homepage karena menurut saya terlalu kaku"

Arahan user:
- Nuansa pengadilan agama, tetap modern, interaktif, informatif
- Boleh mengubah struktur section homepage
- Palet: hijau (base), gold, orange
- Referensi: pa-jakartaselatan.go.id, pa-semarang.go.id
- Staging: https://staging-web.pa-penajam.go.id (diblok Cloudflare untuk agent, review dilakukan di lingkungan lokal)

## Stack
Laravel 13 + Inertia 3 + React 19 + TypeScript + Tailwind v4 + Vite, spatie (settings, media-library, permission), SQLite/PgSQL.

## Temuan review "kaku" (2026-06)
1. Semua section memakai pola identik: `max-w-7xl` + `py-12 md:py-16` + SectionHeading center + grid kartu seragam → ritme monoton (9 blok berturut-turut).
2. Hero pendek (380px), gradient rata, tanpa lapisan/ornamen, tidak menyatu dengan konten di bawahnya.
3. Tipografi generik (Instrument Sans untuk semua), tidak ada hierarki display.
4. Library `motion` sudah ada tapi tidak dipakai → nol animasi masuk/scroll.
5. Hijau/gold/orange hanya jadi aksen tipis; tidak ada blok warna dominan.
6. Berita = 3 kartu setara, tanpa sorotan; agenda pakai tabel.

## Yang sudah dikerjakan (2026-06-26, sesi 3e) — Peta situs, SEO schema, cetak
- **Halaman /peta-situs** (`SitemapPageController` + `pages/public/sitemap.tsx`): kartu per grup menu + Kanal Berita + Akses Cepat + Semua Halaman; tautan juga ada di baris bawah footer.
- **JSON-LD BreadcrumbList** otomatis dari komponen breadcrumb (semua halaman dalam), dan **JSON-LD FAQPage** (`Support\Seo\FaqSchema`) untuk halaman yang punya ≥2 heading berbentuk pertanyaan.
- **Tombol Bagikan & Cetak** (`page-actions.tsx`) di halaman layanan/profil dan detail berita — Web Share API dengan fallback salin tautan.
- **Gaya cetak** (`@media print` di app.css): header/topbar/ticker/footer/daftar isi/tombol disembunyikan, URL tautan eksternal dicetak.
- Konten halaman seeder kini memuat 2 FAQ (biaya & bantuan) agar schema FAQ valid.
- Test iteration 7: semua kriteria utama lulus; temuan minor breadcrumb JSON-LD (duplikasi di /posbakum, induk hilang di detail berita, item URL menunjuk dirinya sendiri) sudah diperbaiki & diverifikasi ulang.

## Yang sudah dikerjakan (2026-06-26, sesi 3d) — Orientasi pengunjung
- **Breadcrumb otomatis** (`components/public/breadcrumb-trail.tsx`): jejak Beranda → Menu induk → Judul, dibangun dari struktur menu header; dipakai di halaman statis, arsip berita, detail berita, dan halaman pencarian (tidak tampil di beranda).
- **Daftar isi otomatis** (`components/public/table-of-contents.tsx`): mengumpulkan h2/h3 konten, memberi id slug, sticky di kolom kanan halaman statis, dengan scroll-spy IntersectionObserver; tidak tampil bila heading < 2.
- **Penanda submenu aktif** pada mega-menu (badge "Dibuka" + aria-current) dan pada menu mobile.
- Plugin **@tailwindcss/typography** ditambahkan (sebelumnya kelas `prose` tidak berefek → konten halaman/berita tampil polos).
- Konten 18 halaman seeder diperkaya menjadi 4 bagian (Ringkasan, Poin penting, Dasar layanan, Butuh bantuan?) agar daftar isi bermakna; konten yang sudah diedit admin tidak ditimpa.
- Test iteration 6: semua kriteria lulus; 1 temuan minor (duplikasi label breadcrumb di /berita) sudah diperbaiki & diverifikasi ulang.

## Yang sudah dikerjakan (2026-06-26, sesi 3c) — Sub-label emas pada menu
- Kolom `caption` pada `menu_item_translations` (migrasi baru) → dikirim ke frontend lewat `PublicLayoutProps::mapMenuItem`.
- Bilah navigasi: tiap menu utama kini punya **pita sub-label berlatar gold** di bawah label (hijau tetap untuk bar utama), berubah lebih pekat saat hover/aktif; di menu mobile sub-label tampil sebagai baris kecil.
- Admin → Menu: input **Sub-label** inline pada tiap item (simpan saat blur) + field Sub-label pada dialog "Tambah item"; tambahan tombol **Hapus per item menu** (route `admin.menus.items.destroy`) dan item baru kini otomatis diletakkan di urutan terakhir (sort_order = max+10).
- Sub-label default hasil seeder: Beranda→Halaman Utama, Profil→PA Penajam, Layanan Publik→Prosedur & Bantuan Hukum, Informasi Perkara→SIPP & Jadwal Sidang, Transparansi→Keterbukaan Informasi, Berita→Kabar & Pengumuman, Hubungi Kami→Alamat & Kontak.
- Test iteration 5 (frontend, testing agent): **100% pass**; item uji yang tertinggal sudah dihapus dan tombol hapus item sudah diverifikasi manual.

## Yang sudah dikerjakan (2026-06-26, sesi 3b) — Navigasi + Header/Footer
- **Akar masalah "tidak ada navigation menu"**: tabel `menus`/`menu_items` kosong (0 item) dan data kontak/sosial di Settings kosong.
- `PublicNavigationSeeder` (idempoten, dipanggil dari `DatabaseSeeder`): menu Header 7 grup + submenu (Beranda, Profil, Layanan Publik, Informasi Perkara, Transparansi, Berita, Hubungi Kami), menu Footer, **18 halaman pendukung** (sejarah, visi-misi, prosedur-berperkara, biaya-perkara, prodeo, ptsp, zona-integritas, dst) berisi konten awal, serta pengisian alamat/telepon/email/sosial/peta & `site_name` bila masih kosong.
- **Header baru 2 baris**: baris identitas (logo + wordmark serif, tombol cari, pengalih bahasa, CTA E-Court) + bilah navigasi hijau pekat dengan **mega-menu** (kolom fitur gelap + daftar submenu 2 kolom, animasi motion), penanda halaman aktif garis gold, header mengecil saat scroll, menu mobile sheet dengan accordion + kotak cari.
- **Pencarian situs baru**: `SearchController` + route `/pencarian` + halaman `public/search.tsx` (mencari judul/isi post terbit dan judul halaman).
- **Footer baru**: pita CTA melayang (E-Court & Pengaduan SIWAS), kolom identitas+kontak+sosial, Menu & Tautan Terkait, **Jam Pelayanan** (dari Settings), **peta lokasi** (maps_embed) + tombol petunjuk arah, kartu **penilaian ringkas** dengan dialog form.
- **TopBar** kini menampilkan tanggal, status buka/tutup, jam pelayanan, telepon, email (disembunyikan di mobile).
- Fix: `trustProxies(at: '*')` di `bootstrap/app.php` → login admin lewat URL preview HTTPS tidak lagi kena Mixed Content.
- Test iteration 4 (frontend, testing agent): **100% pass** — 24 rute submenu 200, mega-menu, pencarian, footer, mobile menu, tanpa horizontal scroll.

## Yang sudah dikerjakan (2026-06-26, sesi 3) — Konten homepage jadi dinamis
- Tabel baru `homepage_links` (group: `quick_access` | `document` | `live_info` | `related_link`) + model `HomepageLink`, `HomepageLinkController`, `HomepageLinkRequest`, resource route `/admin/homepage-links` (permission `admin.access-appearance`).
- Menu sidebar admin baru: **Tampilan → Konten Beranda** (index dikelompokkan per bagian + form tambah/ubah dengan field kondisional: ikon lucide, teks tombol, tier, badge, aksen, urutan, aktif, buka tab baru).
- Data hardcoded lama (9 akses cepat, 6 dokumen, 2 kartu live info, 4 tautan terkait) **di-seed otomatis** lewat migrasi sehingga tampilan tidak berubah.
- `HomeController` kini mengirim `quickAccess`, `documents`, `liveInfo`, `marqueeItems` dari DB/settings; `PublicLayoutProps` mengambil `ecourtUrl` & `relatedLinks` dari settings/DB (cache di-flush saat CRUD).
- SiteSettings baru: `ecourt_url` + `marquee_items_json` → form di Admin → Pengaturan → Portal beranda (URL e-Court, pita layanan satu per baris).
- Hero "Status hari ini" kini memakai `address` dan jam kerja hari kerja pertama dari `service_hours` (SiteSettings), bukan teks hardcoded.
- Util `resources/js/lib/lucide-icon.tsx` (`getIconComponent`, `DynamicIcon`) dipakai bersama QuickAccess & Inovasi.
- Test iteration 3 (frontend, testing agent): 100% pass — CRUD create/edit/nonaktif/hapus tercermin di homepage, validasi menolak judul kosong & skema `javascript:`, marquee & footer tautan terkait terverifikasi.

## Yang sudah dikerjakan (2026-06-25, sesi 2)
- **Header/TopBar/Ticker/Footer** disamakan dengan bahasa visual homepage:
  - TopBar: hijau paling gelap, tanggal berbahasa Indonesia + kontak, aksen gold.
  - Ticker pengumuman: band gold lembut, pil "INFO", **fade gradient di kedua sisi** sehingga teks tidak tampak terpotong (bug yang dilaporkan → terverifikasi fixed oleh testing agent).
  - Header: sticky blur, wordmark display serif + baris "Mahkamah Agung Republik Indonesia", nav pil, CTA E-Court gold, sheet mobile bergaya baru.
  - Footer: hijau paling gelap + motif, rule gold, kolom kontak/menu/tautan/sosial, ikon sosial bulat, kartu penilaian terang agar kontras.
- **Halaman dalam** (post-archive, post-show, page-show) memakai token & tipografi yang sama: eyebrow gold, judul display serif, kartu hairline + hover lift, pagination pil, prose dengan tautan hijau & blockquote gold.
- **Zona Integritas** tanpa gambar kini menampilkan ikon area perubahan + label "AREA n" (fallback yang terlihat sengaja), gambar tetap dipakai bila diunggah.
- **Media picker** admin: `data-testid` (`media-picker-trigger`, `media-item-{id}`) + petunjuk "Unggah gambar melalui menu Media" saat pustaka masih kosong.
- Test iteration 2: 100% pass (ticker fix terverifikasi, tanpa console error, tanpa horizontal scroll, admin form Penghargaan & Zona Integritas tetap tersimpan normal).

## Yang sudah dikerjakan (2026-06-25, sesi 1)
- Token brand baru: `--brand-forest`, `--brand-forest-deep`, `--brand-forest-ink`, `--paper`, `--hairline`; utilitas `.motif-geometric`, `.motif-geometric-gold`, `.rule-gold`, `.mask-fade-*`, `.underline-gold`.
- Tipografi: display **Newsreader** (serif) + body **Plus Jakarta Sans** (via bunny fonts di vite.config.ts).
- Hero baru berlapis (motif geometris islami, glow gold/orange, media ter-mask), judul display + sorotan gold, 2 CTA, panel "Status hari ini" (buka/tutup otomatis + jadwal sidang + lokasi). Varian `home` vs `page`.
- QuickAccess jadi bento asimetris + bertumpuk di atas hero (-mt), pil tautan sekunder.
- Berita jadi editorial: sorotan besar + daftar bernomor, tab pil kustom.
- Statistik jadi band hijau pekat dengan angka gold (format id-ID).
- Section wrapper baru (`section.tsx`) dengan nada paper/white/forest dan ritme spasi berbeda; marquee jadi pita hijau; CTA putusan jadi pita full-bleed; dokumen jadi daftar hairline 2 kolom; jam pelayanan kartu hijau; agenda jadi timeline tanggal; survei pakai progress bar; zona integritas & penghargaan kartu gambar.
- Animasi masuk saat scroll (`Reveal`, motion/react) + hormati prefers-reduced-motion.
- Semua elemen interaktif diberi `data-testid`.
- Test: testing agent frontend — 100% pass, tanpa console error, tanpa horizontal scroll (desktop & mobile).

## Catatan lingkungan lokal
- `/app/.env` dibuat untuk review lokal (SQLite `/app/database/database.sqlite`, APP_URL/ASSET_URL ke preview URL). Tidak memengaruhi staging/produksi.
- Nilai demo statistik & survei diisi di DB lokal agar layout bisa dinilai.
- Jalankan: `npm run build` lalu `php artisan serve --host 0.0.0.0 --port 3000`.

## Catatan lingkungan (2026-06-26)
- PHP tidak ikut ter-restore di pod fork; dipasang ulang: repo sury.org → `php8.4-cli` + ekstensi (mbstring, xml, curl, zip, sqlite3, pgsql, gd, intl, bcmath) dan composer di `/usr/local/bin/composer`.

## Eksekusi (2) Widget contoh + (3) Rapikan permission (2026-07-26, sesi lanjutan)
- **Widget contoh (2 buah)**: `database/seeders/WidgetSeeder.php` (idempotent, dipanggil dari `DatabaseSeeder`) membuat 2 `HtmlWidget`: "Layanan Bantuan Hukum" (posisi AfterContent, scope All — CTA Posbakum) dan "Tetap Terhubung" (posisi Footer, scope All — tombol Hubungi Kami/Peta Situs). Sekaligus diperbaiki `html-widget.tsx` yang sebelumnya generic (`rounded border p-4` + judul polos, bikin kartu bertumpuk ganda) jadi wrapper netral (title = eyebrow gold kecil, konten HTML bawa styling sendiri) supaya cocok dipakai di context terang (AfterContent/Sidebar) maupun gelap (Footer).
- **Rapikan permission Editor/Author**: `UserRole::permissions()` (sebelumnya cuma subset kecil, dipakai 1 Pest test saja) dijadikan SATU sumber kebenaran lengkap + `UserRole::crudResources()`; `RolePermissionSeeder` direfactor untuk sync permission role dari method ini (bukan array terpisah yang sebelumnya bisa silent-drift dari seeder). Perilaku fungsional Editor/Author TIDAK berubah (sudah benar dari awal via Policy per-model) — ini murni cleanup sumber kebenaran ganda.
- Ditemukan saat riset: widget dengan scope=All ternyata JUGA tampil di homepage (bukan cuma halaman/post/arsip) karena `HomeController` juga memanggil `PublicLayoutProps::region()` — sempat dikira bug oleh asumsi awal, tapi setelah dicek screenshot, tampilannya rapi & tidak mengganggu (dianggap fitur, bukan bug, tidak diubah).
- Verifikasi: `php artisan test` 553 passed / 7 failed (7 gagal semuanya PRE-EXISTING & tidak terkait sesi ini — menu count mismatch, SetupSmokeTest cek pgsql-vs-sqlite lokal, 2 contract test string-source-code persis). 2 test widget yang tadinya gagal karena seeder baru (`WidgetCrudTest`) sudah diperbaiki assertion-nya. testing_agent iterasi 9: 100% backend (51/51), 95% frontend (1 temuan yang setelah dicek ternyata bukan bug). Akun Editor/Author dibuat manual via tinker untuk testing (`editor@papenajam.test` / `author@papenajam.test`, password `password`) — BUKAN dari seeder resmi, tercatat di `test_credentials.md`.

## Eksekusi backlog P1–P2 (2026-07-26, sesi lanjutan)
Environment PHP/Composer dipasang ulang di pod ini (php8.4-cli via sury.org + composer + sqlite + `storage:link`) agar bisa implementasi + verifikasi backend penuh (bukan cuma statis). Server lokal: `php artisan serve --host 0.0.0.0 --port 3000` (berjalan background).

3 dari 4 item selesai & diverifikasi testing_agent (100% pass, tanpa bug):
- **P1 selesai — Judul/subjudul section homepage ke Settings**: `SiteSettings::homepage_section_texts_json` (list 10 section: quick_access, news, stats, live_info, hours_agenda, documents, innovations, integrity, awards, survey) dengan default = teks yang sudah ada. Admin bisa edit di `/admin/settings` card "Judul & subjudul section beranda". `HomeController` decode → prop `sectionTexts` → dipakai `home.tsx` (helper `text()`) dan diteruskan sebagai prop opsional (eyebrow/title/subtitle) ke `NewsSection`, `LiveInfoCards`, `HoursAgenda`, `DocumentDownloads`, `SurveyWidget`, `QuickAccess` (semua backward-compatible, fallback ke teks lama bila kosong). Diverifikasi end-to-end via curl: ubah → simpan → tampil di homepage → revert.
- **P2 selesai — Upload berkas dokumen di Konten Beranda**: endpoint baru `POST /admin/homepage-links/upload-document` (`HomepageLinkController::uploadDocument`) menyimpan file ke `storage/app/public/homepage-documents` (disk `public`, mimes pdf/doc/docx/xls/xlsx, maks 10MB) dan mengembalikan URL publik. Form `admin/homepage-links/form.tsx` menampilkan tombol "Unggah berkas" (khusus grup `document`) yang mengisi otomatis field URL via `useHttp`. Diverifikasi via curl (upload → URL 200 accessible) dan browser (tombol muncul saat grup = Dokumen & formulir).
- **P2 selesai — Pecah site-header.tsx (671 baris)**: dipecah jadi `components/public/header/{utils.ts, search-form.tsx, nav-caption.tsx, mega-panel.tsx, desktop-nav.tsx, mobile-nav.tsx}`; `site-header.tsx` kini hanya ~230 baris yang meng-compose semuanya. Diverifikasi via screenshot: mega-menu hover, mobile nav sheet, search toggle — semua identik seperti sebelumnya.
- **P1 belum dikerjakan — Isi konten asli halaman + data kontak/sosial resmi**: butuh data resmi (alamat/telepon/email/sosmed & teks 18 halaman) yang tidak boleh dikarang untuk situs pengadilan resmi. Sudah web-search alamat resmi (ditemukan sebagian), tapi BELUM dikonfirmasi ke user & belum diisi ke admin — ditunda, perlu klarifikasi/sumber dari user.
- Verifikasi: `tsc --noEmit` + `eslint` bersih di semua file diubah; `php -l` bersih; `php artisan migrate` + `db:seed` sukses; `yarn build` sukses; testing_agent iterasi 8 (100% pass backend & frontend, 0 bug). `memory/test_credentials.md` diperbaiki (password sebelumnya salah tertulis `password123`, seharusnya `password`).

## Eksekusi perbaikan P1–P3 (2026-07-25, sesi lanjutan)
Semua temuan dari review di bawah sudah dieksekusi di kode (tanpa halaman admin):
- **P1**: `docs/design-system/component-reference.md` ditulis ulang total agar memakai token brand aktual (forest/gold/Newsreader/motif/rule-gold) + rujukan ke komponen `PageHeader`/`Section`/`EmptyState`/`Reveal` nyata, bukan markup slate generik lama.
- **P1**: Komponen baru `resources/js/components/public/page-header.tsx` (eyebrow + rule-gold + H1 + subtitle, prop `size='default'|'compact'`) menggantikan 5 implementasi manual berbeda di `page-show.tsx`, `post-show.tsx`, `post-archive.tsx`, `search.tsx`, `sitemap.tsx`.
- **P2**: `Section` (home) tone `white` diganti dari `bg-card` (putih polos, nyaris sama dengan `paper`) ke `bg-[var(--secondary)]` (putih ber-tint hijau) agar berbeda kasat mata dari `paper`; `HoursAgenda` tone diubah dari `white`→`paper` sehingga tidak ada 2 section homepage bertema identik yang bersebelahan (urutan sekarang: paper→forest→white→paper→forest→paper→white→paper→forest→white).
- **P2**: `Reveal` (`reveal.tsx`) dapat prop `direction: 'up'|'left'|'right'|'scale'` (default tetap `up`, backward-compatible). Diterapkan variasi: `NewsSection` (sorotan dari kiri, daftar dari kanan), `QuickAccess` (kartu utama dari kiri), `LiveInfoCards` & `AwardsShowcase` (scale-in).
- **P3**: Komponen baru `resources/js/components/public/empty-state.tsx` (ikon + judul + deskripsi, `tone='light'|'dark'`) menggantikan teks fallback polos di `Innovations`, `IntegrityZones`, `AwardsShowcase` (dark tone karena section forest).
- **P3**: `breadcrumb-trail.tsx` — `trailFromMenu` direstruktur agar induk (parent) selalu punya `url` absolut saat berbeda dari halaman saat ini (dulu bisa `undefined` bila parent match tidak diperiksa lebih dulu); prop `parent` eksplisit (dipakai `post-show.tsx`) kini selalu diprioritaskan atas pencocokan menu otomatis, menjamin breadcrumb "Beranda → Berita → judul" tampil konsisten pada detail berita (sebelumnya bisa hilang). Duplikasi label spesifik di `/posbakum` adalah isu data menu (bukan kode) — di luar scope karena admin dikecualikan.
- Verifikasi: `yarn install` + `npx tsc --noEmit` (nol error baru — semua error yang tersisa adalah modul `@/routes/*` hasil generate Laravel Wayfinder yang memang belum ada karena PHP/Composer tidak terpasang di pod ini) + `npx eslint` pada seluruh file yang diubah (bersih, nol warning/error). Tidak ada validasi visual langsung (browser) karena runtime PHP tidak tersedia di pod.

## Review UI/UX (2026-07-25) — report only, no code changes
Laporan lengkap: `docs/plans/2026-07-25-ui-ux-review.md`. Scope: seluruh halaman publik (bukan admin).
Kesimpulan: baseline "kaku" lama sudah banyak diperbaiki (hero berlapis, editorial news, bento quick-access, mega-menu, animasi Reveal, data-testid lengkap). Temuan baru yang berisiko menghadirkan kekakuan versi lain:
1. P1: `docs/design-system/component-reference.md` masih markup generik lama (slate-900, tanpa token brand) — berisiko konten admin baru jadi kaku lagi.
2. P1: Header halaman dalam (page-show/post-archive/post-show/search/sitemap) masing-masing menulis ulang pola eyebrow+H1 sendiri (5 duplikasi) — tidak konsisten, sulit dipelihara. Rekomendasi: ekstrak komponen `PageHeader` bersama.
3. P2: 6 dari 9 section homepage pakai tone `paper`/`white` yang nyaris identik secara visual → ritme terang berturut-turut masih panjang.
4. P2: Animasi masuk (`Reveal`) seragam (fade+rise) di semua section — perlu variasi.
5. P3: Empty state tidak seragam antar komponen homepage.
6. P3: Bug minor BreadcrumbList JSON-LD dari testing iterasi 7 belum diperbaiki.

## Eksekusi P0–P2 PRD v1.1 (2026-07-26/27, sesi fork lanjutan)
Fork sebelumnya (commit dde38d1) sudah implementasi SEMUA P0–P2: Galeri publik (route/controller/arsip+detail+lightbox/sitemap), 4 tipe widget baru + WidgetType enum, pratinjau viewport mobile/tablet/desktop di PagePreviewDialog, SpamGuard (honeypot+time-trap+Turnstile opsional) di kontak/testimoni/rating, arsip kategori/tag (TaxonomyController + taxonomy-archive.tsx), sitemap xhtml:link alternate, lang/id/validation.php, manualChunks code-splitting, tema admin (.admin-shell). Test iterasi 10: 95%, 1 bug HIGH tersisa.
Sesi ini menyelesaikan sisanya:
- **Fix bug HIGH iterasi 10 (silent failure SpamGuard)**: komponen baru `spam-guard-errors.tsx` (banner destructive, render form.errors.form_started_at/website/turnstile_token) dipasang di `contact-form.tsx`, `testimonial-form.tsx`, `rating-summary.tsx`. Ditambah data-testid: contact-form-{name,email,message,submit}, testimonial-form-submit, rating-form-submit, {contact,testimonial,rating}-spam-guard-error. Verifikasi e2e playwright: fast-submit → banner "Formulir terkirim terlalu cepat. Silakan coba lagi." tampil; slow-submit (>4s) → toast sukses + form reset.
- **Audit aksesibilitas (P2 terakhir yang belum jalan)**: axe-core 4.10 WCAG 2.0 A/AA pada /, /berita, /kontak, /galeri → 24 node color-contrast (serious). Semua diperbaiki: eyebrow gold di section terang `color-mix 78%→55%` (section-heading, page-header), badge quick-access 60%→52%, `text-white/45→/60` (hero "Status hari ini", "Ikuti kami", integrity-zones "Area n"), `text-white/40→/60` ("Tutup" jam layanan footer), judul widget kini class `.widget-eyebrow` (gold gelap di area terang, gold terang di footer via override CSS). Audit ulang: **0 pelanggaran** di 4 halaman.
- Environment pod di-rebuild: php8.4-cli + composer + vendor + node_modules + `/app/.env` (SQLite, APP_URL preview) + migrate --seed + npm run build + `php artisan serve --port 3000`. `php artisan test`: 568 pass / 8 fail (semua pre-existing: SetupSmokeTest pgsql-vs-sqlite, contract test string, menu count — bukan regresi).


Laporan: `docs/plans/2026-07-27-analisa-kesesuaian-prd-v1.1.md`. Kesimpulan: ±90% PRD v1.1 terimplementasi; tech stack §10 sesuai 100%.
**STATUS: SEMUA gap P0–P2 di bawah SUDAH SELESAI & diverifikasi (lihat entri "Eksekusi P0–P2" di atas).**
Gap utama:
- P0: **Galeri belum punya sisi publik** (admin CRUD ada, route/controller/halaman publik tidak ada).
- P0: **Widget efektif hanya 1 tipe** (`HtmlWidget`), belum ada `WidgetType` enum / tipe bawaan lain.
- P1: pratinjau **mobile** di editor belum ada (diminta eksplisit PRD §7.5); anti-spam form kontak hanya rate-limit (tanpa honeypot/captcha); arsip/filter per kategori & tag belum ada.
- P2: sitemap tanpa `xhtml:link` alternate; belum ada audit aksesibilitas; `lang/id/validation.php` belum ada; code-splitting bundle; tema admin belum brand.
Ide tambahan (SEO/perf, analitik & lead-gen, keamanan/audit) terdaftar di §4 laporan — a.l. audit log, backup terjadwal, security headers, analitik privasi-ramah, log query pencarian, OG image otomatis, redirect manager.

## Ekspor Riwayat CSV (2026-07-26, sesi lanjutan)
- `Admin/ExportController` (tanpa dependency baru): streaming CSV Excel-friendly (BOM UTF-8 + delimiter `;` untuk Excel locale Indonesia), `lazy()` hemat memori. Endpoint: GET `/admin/faq-chats/export` & `/admin/contact-messages/export` (permission `contact-messages.viewAny`), param opsional `month=YYYY-MM` (validasi regex). PENTING: route `/contact-messages/export` HARUS terdaftar sebelum `/{contactMessage}` di group (route collision).
- Komponen reusable `components/admin/export-csv-toolbar.tsx` (input type=month default bulan berjalan + tombol Unduh CSV) dipasang di header halaman Chatbot FAQ & Pesan Kontak. data-testid: {faq-chats,contact-messages}-export-{month,button}.
- CATATAN wayfinder: JANGAN jalankan `php artisan wayfinder:generate` polos — pakai `--with-form` (vite plugin pakai formVariants:true); tanpa flag itu file rute Fortify kehilangan `.form` dan tsc gagal. Nama method rute `export` di-generate sebagai `exportMethod` (reserved word).
- Test `tests/Feature/Admin/ExportTest.php` (6 test, lulus): BOM+header+isi CSV chatbot, filter bulan inklusif/eksklusif, format bulan invalid ditolak, CSV pesan kontak, route show tidak tertabrak export, Author 403. E2E playwright: kedua tombol mengunduh `riwayat-chatbot-2026-07.csv` & `pesan-kontak-2026-07.csv`.

## Riwayat Chatbot FAQ (2026-07-26, sesi lanjutan)
- Tabel `faq_chat_messages` (session_id index, question, answer, failed bool) + model `FaqChatMessage` (tanpa LogsAdminActivity — data pengunjung). `FaqChatController` menyimpan setiap tanya-jawab (termasuk failed saat provider error).
- Halaman admin **Interaksi → Chatbot FAQ** (`/admin/faq-chats`, `FaqChatLogController`, permission `contact-messages.viewAny` — reuse, tanpa seeder baru; Author 403): kartu statistik (total/sesi unik/7 hari/gagal), **Pertanyaan sering diajukan** (group by lower(trim(question)) top 10), tabel paginated 20 dengan filter per sesi (klik id sesi) & jawaban expandable. data-testid: faq-chats-page, faq-top-questions, faq-chat-session-{id}, faq-chat-answer-{id}, faq-chat-clear-session.
- Test `tests/Feature/Admin/FaqChatLogTest.php` (5 test, lulus): persist Q&A + session, failed flag, statistik+top questions (dedup case-insensitive), filter sesi, Author ditolak. E2E playwright: tanya "Apa itu Posbakum?" di publik → muncul di admin dengan jawaban grounded & badge Terjawab.

## Chatbot FAQ AI (2026-07-26, sesi lanjutan)
- Task AI baru `AiTask::FaqAnswer` di infrastruktur ai_configs yang ada (kartu "Chatbot FAQ" otomatis muncul di Pengaturan → Konfigurasi AI; TASK_LABELS di AiConfigController & EnumContractTest + AiConfigSettingsTest di-update 3→4).
- **LLM: Emergent universal key** via proxy OpenAI-compatible `https://integrations.emergentagent.com/llm` (endpoint `/chat/completions`, Bearer EMERGENT_LLM_KEY, model `gpt-4.1-mini`) — di-bootstrap AiConfigSeeder dari `services.emergent.*` (env EMERGENT_LLM_KEY/BASE_URL/CHAT_MODEL di /app/.env). Admin bisa ganti provider kapan pun lewat UI.
- `Services/Ai/Tasks/FaqAnswerTask`: retrieval kata kunci sederhana atas page_translations Published (skor title×3+konten, top 4, strip_tags, limit 1400 char) + blok kontak resmi dari SiteSettings → prompt grounding "jawab HANYA dari konteks, jangan mengarang, arahkan ke kontak bila tak ada". Multi-turn: history (role user/assistant, max 8) diformat ke prompt.
- Endpoint publik `POST /faq-chat` (`Public/FaqChatController`, throttle faq-chat 10/menit/IP): validasi message≤500 + session_id wajib + history; error provider → JSON ramah `error:true`. Prop `faqChatEnabled` dibagikan via PublicLayoutProps (widget sembunyi bila config off).
- Widget `components/public/faq-chat.tsx` (mount public-layout, tombol gold kanan-bawah `bottom-22` di atas WhatsApp): panel chat, welcome, bubble, loading "Mengetik…", disclaimer AI, session id di sessionStorage, kirim 6 pesan terakhir sebagai history, fetch + X-XSRF-TOKEN, handle 429. data-testid: faq-chat-{toggle,panel,close,messages,input,send,loading}.
- Test `tests/Feature/Public/FaqChatTest.php` (6 test, lulus): 503 saat disabled, validasi, role history invalid, jawaban via mock + multi-turn args, exception → pesan ramah, prop shared. E2E nyata diverifikasi: tinker (jawaban grounded menyebut PTSP/e-Court/telepon resmi) + playwright multi-turn ("Kalau biayanya berapa?" dipahami konteks cerai). Full suite kembali baseline (8 fail pre-existing).

## Mode Aksesibilitas (2026-07-26, sesi lanjutan)
- Komponen `resources/js/components/public/accessibility-toolbar.tsx`: tombol mengambang kiri-bawah (ikon Accessibility, WhatsApp tetap kanan-bawah) membuka panel: **Ukuran teks** A−/A+ (100/112.5/125% via `html{font-size}`, semua ikut karena Tailwind rem), **Kontras tinggi** (class `hc` pada `<html>`), **Atur ulang**. Preferensi di localStorage `a11y-prefs`; diterapkan sebelum paint via inline script di `app.blade.php` (anti-flash). Escape menutup panel; aria-expanded/aria-pressed/aria-live lengkap.
- CSS `html.hc` di app.css: foreground/muted digelapkan, border/hairline dipertegas, paper/secondary → putih murni, teks `text-white/40..85` → putih penuh, link prose bergaris bawah. PENTING: JANGAN override `--accent-gold`/`--accent-orange` di hc — menggelapkan gold global merusak kontras area gelap (hero/footer forest), sempat +25 pelanggaran axe sebelum di-revert.
- Verifikasi playwright: panel buka/tutup, A+ → font-size 112.5%, hc class aktif, persist setelah reload penuh, reset bersih; **axe WCAG A/AA mode hc: 0 pelanggaran** di /, /berita, /kontak (mode normal juga tetap 0). SSR/SEO test tetap lulus. data-testid: accessibility-toggle, accessibility-panel, a11y-text-{increase,decrease}, a11y-contrast-toggle, a11y-reset, a11y-close.

## Backup Terjadwal (2026-07-26, sesi lanjutan)
- **spatie/laravel-backup v10**: cadangan = dump database (env DB_CONNECTION; sqlite lokal via binary `sqlite3`, PgSQL produksi via `pg_dump` — paket nix `postgresql_16` ditambahkan ke `nixpacks.toml`) + seluruh media `storage/app/public`. Disimpan di disk `local` (`storage/app/private/PA Penajam/*.zip`), retensi default spatie (harian 16 hari, mingguan 8 minggu, dst).
- Jadwal `routes/console.php`: `backup:clean` 01.30 + `backup:run` 02.00 setiap hari (scheduler produksi via `schedule:work` di start.sh). Notifikasi gagal ke `BACKUP_MAIL_TO` (default admin@papenajam.test).
- Halaman admin **Sistem → Cadangan** (`/admin/backups`, `BackupController`, permission `admin.access-system`): daftar berkas (nama/tanggal/ukuran/total storage), tombol "Backup sekarang" (`backup:run` sinkron), unduh, hapus (validasi nama file regex + exists → 404). data-testid: backups-page, backup-create-button, backup-download-{file}, backup-delete-{file}.
- Test `tests/Feature/Admin/BackupPageTest.php` (5 test, lulus semua): akses Admin, Editor 403, download 404 utk file tak ada, download+hapus file nyata, jadwal terdaftar di scheduler. Backup nyata diverifikasi CLI (zip berisi db-dumps + 114 file media) dan UI (tombol membuat berkas baru). Full suite 580 pass / 8 fail pre-existing (identik baseline).

## Audit Log (2026-07-26, sesi lanjutan)
- **spatie/laravel-activitylog v5** (API baru: trait `Models\Concerns\LogsActivity`, `Support\LogOptions`, perubahan disimpan di kolom `attribute_changes` bukan `properties`, `dontLogEmptyChanges()` bukan `dontSubmitEmptyLogs()`).
- Trait `app/Models/Concerns/LogsAdminActivity.php` (logAll + logOnlyDirty + logExcept password/remember_token/api_key/two_factor_*) dipasang di 33 model admin (Post/Page + translations, Menu/MenuItem, Widget, ContentType, Category, Tag, Gallery, Testimonial, ContactMessage, User, HomepageLink, Language, WritingStyle, RatingCriterion, AiConfig, Award, Innovation, IntegrityZone, SettingTranslation, dst).
- Login/logout tercatat via Event::listen di `AppServiceProvider::configureAuthActivityLog()` (log_name `auth`). Simpan Pengaturan situs dicatat manual di `SettingsController::update` (log_name `settings`).
- Seeder TIDAK mencemari log: `DatabaseSeeder` bungkus `activity()->disableLogging()`/`enableLogging()`.
- Halaman admin `/admin/activity-log` (`ActivityLogController`, permission `admin.access-system` = Admin only) + sidebar Sistem → "Log Aktivitas": tabel waktu/pengguna/aksi/objek/perubahan (expand old→new per field), filter pengguna/objek/aksi, pagination 25. data-testid: activity-log-page, activity-filter-{causer,subject,event}, activity-changes-{id}.
- Test `tests/Feature/Admin/ActivityLogTest.php` (7 test, semua lulus): create+causer, update old/new dirty-only, login event, password tidak dicatat, Admin ok / Editor 403, filter. Full suite 575 pass / 8 fail pre-existing (identik baseline). UI diverifikasi playwright.
- CATATAN pod: file di luar /app hilang saat restart (php/composer perlu reinstall via sury.org); instalasi composer bisa terpotong → cek `vendor/<pkg>/src` lalu `composer reinstall <pkg> --no-scripts`.

## Analisa kesesuaian PRD v1.1 — UPDATE runtime (2026-07-27, sesi ini)
Laporan: `docs/plans/2026-07-27-analisa-kesesuaian-prd-v1.1-update.md` (laporan lama diberi banner superseded). Metode: statis + runtime penuh. Hasil: **±98% sesuai PRD**; 10/10 gap P0–P2 lama TERVERIFIKASI tertutup (galeri publik, 5 tipe widget, viewport preview, SpamGuard, taxonomy archive, sitemap xhtml:link, axe 0 pelanggaran, lang/id, manualChunks, tema admin). Test suite 597 pass / 8 fail pre-existing (baseline sama). Chatbot FAQ diuji live (jawaban grounded). SSR+hreflang+JSON-LD terverifikasi di HTML awal.
**Temuan baru:**
- ⚠️ P1 BELUM DIPERBAIKI (user minta laporan dulu): `start.sh` mencari `bootstrap/ssr/ssr.mjs` padahal Vite menghasilkan `ssr.js` → SSR diam-diam mati di produksi (melanggar PRD §7.5 SSR wajib). Fix 1 baris. Cek juga log staging.
- ✅ P1 SUDAH DIPERBAIKI di sesi ini: composer.lock & package-lock.json tidak sinkron (activitylog, backup, @tailwindcss/typography hilang dari lock — build produksi bakal gagal). Lock di-update via `composer update spatie/laravel-activitylog spatie/laravel-backup` + `npm install`, tanpa regresi.
- ℹ️ P2: env staging/produksi harus punya `ARK_*` & `MEGANOVA_*` agar 3 task AI (selain FAQ) aktif; di lokal hanya FaqAnswer terkonfigurasi (EMERGENT key).
Environment pod di-rebuild: php8.4 (sury.org) + composer + vendor + node_modules + `/app/.env` (SQLite, APP_URL preview, EMERGENT_LLM_KEY) + migrate --seed + build:ssr + `php artisan serve --port 3000` + `node bootstrap/ssr/ssr.js` (SSR port 13714). Akun editor/author dibuat ulang via tinker (role `Editor`/`Author` huruf besar).

## Security Headers + 2FA Wajib Admin (2026-07-27, sesi lanjutan)
- **SecurityHeaders middleware** (`app/Http/Middleware/SecurityHeaders.php`, append ke grup web): CSP dengan **nonce Vite** (`Vite::useCspNonce()`, nonce di 2 inline script `app.blade.php`), HSTS (hanya HTTPS), nosniff, X-Frame-Options SAMEORIGIN, Referrer-Policy, Permissions-Policy. CSP allowlist: origin aset (ASSET_URL), Turnstile (challenges.cloudflare.com, script+frame+connect), frame-src Google Maps + YouTube. `config/security.php`: `SECURITY_CSP_ENABLED` / `SECURITY_HSTS_ENABLED` (default true); CSP auto-off saat Vite hot/dev. Verifikasi browser: **0 pelanggaran CSP** di homepage, FAQ chat, a11y toolbar (nonce bekerja), admin.
- **2FA wajib Admin** (`RequireAdminTwoFactor`, ditambah ke grup admin di `bootstrap/app.php`): Admin dengan `two_factor_confirmed_at` null di-redirect ke `security.edit` (di luar grup admin → bebas loop; halaman itu di-gate RequirePassword). Editor/Author TIDAK diwajibkan. Config `admin.require_two_factor` (env `ADMIN_REQUIRE_2FA`, **default true di produksi**). Banner peringatan di `settings/security.tsx` (prop `mustEnableTwoFactor`, data-testid `admin-2fa-required-banner`). E2E: login → confirm password → security page + banner + modal QR Enable 2FA tampil normal di bawah CSP.
- PENTING lingkungan lokal: `/app/.env` set `ADMIN_REQUIRE_2FA=false` supaya testing admin tidak terblokir TOTP; `phpunit.xml` juga set false (test enforcement meng-enable sendiri via config()).
- Tests baru: `SecurityHeadersTest` (4) + `AdminTwoFactorEnforcementTest` (6) — semua lulus. Full suite: 612 pass / 9 fail. Kegagalan ke-9 = `TiptapSsrTest` **PRE-EXISTING LATEN** (dibuktikan via git stash): hanya berjalan (bukan skip) bila server SSR node hidup di port 13714 — SSR render `/admin/posts/create` tidak memuat fallback "Memuat Konten dalam Bahasa Indonesia". Bukan regresi sesi ini.
- `config/inertia.php` ssr.enabled kini `env('INERTIA_SSR_ENABLED', true)` (perilaku default tak berubah).

## Retensi Data Pribadi + Statistik Kunjungan (2026-07-27, sesi lanjutan)
- **Retensi data pribadi**: setting `site.retention_contact_months` & `site.retention_rating_months` (settings migration; 0=nonaktif) di SiteSettings; kartu "Retensi data pribadi" di Admin → Pengaturan (data-testid retention-{contact,rating}-months); command `retention:prune` (`PruneRetentionData`) hapus ContactMessage & Rating > N bulan (bulk query delete → tanpa banjir activity log; ringkasan dicatat 1 entri activity 'retention'); jadwal harian 01:00 di routes/console.php. Juga membersihkan hash pengunjung hari sebelumnya (agregat tetap).
- **Statistik kunjungan** (privacy-first, tanpa cookie/IP mentah): middleware `TrackVisit` (terminate(), web group setelah SecurityHeaders) — hanya GET 200 tamu (bukan user login), skip path admin/settings/auth/build/storage/sitemap/feed, skip bot & UA kosong (regex termasuk 'headless' → Playwright headless TIDAK terhitung, gunakan curl -A Chrome untuk simulasi). Hash = sha256(tanggal|ip|ua|app.key) rotasi harian. Tabel: `visit_daily_stats` (date unique, views, visitors) + `visit_daily_visitors` (dedup, dibersihkan prune). Dashboard admin: kartu `visit-stats` (Hari ini/7/30 hari/Total) + tabel bulanan 12 bulan `visit-monthly-table` (DashboardController::visitStats, grouping bulanan di PHP agar DB-agnostik).
- Catatan: `SiteSettingsUpdateTest` payload ditambah 2 field retensi (rule required baru). Test baru: VisitTrackingTest (5) + RetentionPruneTest (5) — lulus semua. testing_agent iterasi 12: **100% backend & frontend, 0 bug**. Kegagalan ContentTrashLifecycle di satu run = race `npm run build` paralel dengan test (ViteException manifest) — bukan kode.

- **Unduh CSV statistik kunjungan** (2026-07-27): `ExportController::visits` + route `admin.visits.export` (`/admin/visits/export`, dalam grup admin) → CSV bulanan (Bulan;Nama bulan;Pengunjung;Tayangan + baris TOTAL, BOM UTF-8 delimiter `;`). Tombol "Unduh CSV" di header kartu Statistik Kunjungan dashboard (data-testid `visit-export-button`, wayfinder `exportMethod as visitsExport` — ingat regenerate pakai `--with-form`). Test CSV di VisitTrackingTest lulus; e2e download diverifikasi browser.

## Review "CMS pada umumnya" (2026-07-27, sesi lanjutan)
testing_agent iterasi 13 menjalankan alur editorial lengkap via UI admin: **4/4 lulus 100%** — (1) create page → publik `/prosedur-uji-cms`; (2) menu item Header → navbar publik & bisa diklik; (3) kategori "Pengumuman Uji" + tag quick-create "uji-cms" + post Berita → tampil di /berita, /kategori/pengumuman-uji, /tag/uji-cms; (4) Draft tidak tampil publik, trash → restore OK. Konten demo dibiarkan (page id=21, post 'Pengumuman Uji Layanan', post 'Draft Uji CMS').
**UX friction dicatat (belum diperbaiki, bukan bug fungsional):** (a) dialog menu item gagal diam-diam bila label EN kosong (hanya titik merah di tab, tanpa banner error); (b) menu item tipe Page minta "ID target" numerik manual — perlu picker/combobox halaman; (c) tidak ada toast sukses setelah simpan Page/Post; (d) urutan section /admin/menus: Footer tampil di atas Header; (e) link_ref tidak divalidasi exists → bisa broken link bila page target dihapus. Catatan teknis testing agent: TipTap pakai selector `.ProseMirror`; content type 'Berita' id=2; wajib isi label kedua bahasa aktif di menu item.

## Perbaikan 7 UX Friction CMS Admin (2026-07-27, sesi lanjutan)
Melanjutkan temuan "Review CMS pada umumnya" (iterasi 13) + 2 item dari handoff (Tiptap upload, tab bahasa). Semua 7 diimplementasikan & diverifikasi (testing_agent iterasi 14 + 1 bug minor ditemukan & langsung diperbaiki):
1. **Silent-fail label EN kosong diperbaiki** (Menu item, Category, Tag): `translations.*.label/name` di request diubah dari `required`→`nullable`, ditambah `withValidator()`/`after()` yang mewajibkan HANYA bahasa default terisi (pola sama seperti `PageRequest`/`PostRequest` yang sudah benar). Frontend memfilter translation kosong sebelum submit (`ItemDialog`, `CategoryFormDialog`, `TagFormDialog`) — bahasa non-default kini benar-benar opsional, bukan diam-diam gagal.
2. **Picker dropdown untuk link menu**: `MenuController::index()` kini mengirim `pageOptions`/`contentTypeOptions`/`postOptions` (judul, bukan ID) → `ItemDialog` menampilkan `<Select>` (data-testid `menu-item-target-select`) sesuai `link_type` (Page/ContentArchive/ContentSingle), menggantikan input teks "ID target" manual.
3. **Toast sukses**: SUDAH ada di starter kit (`useFlashToast` + `Inertia::flash('toast', ...)` di semua controller relevan) — dikonfirmasi BEKERJA (bukan bug, testing agent sebelumnya salah observasi/toast auto-dismiss cepat). Tidak ada perubahan kode diperlukan.
4. **Urutan menu Header sebelum Footer**: `Menu::scopeAt()` + `MenuController::index()` orderBy eksplisit (`CASE WHEN location='Header' THEN 0 ELSE 1`), plus `scopeAt()` ditambah `->latest('id')` untuk determinism saat >1 menu per lokasi (memperbaiki juga test lama yang sempat flaky).
5. **Validasi link_ref exists**: `MenuItemRequest::withValidator()` cek `DB::table('pages'|'posts'|'content_types')->where('id', $linkRef)->exists()` sesuai `link_type` — mencegah broken link sejak dibuat (hanya di endpoint create, bukan `sync`/reorder agar tidak memblokir reorder data lama).
6. **Tombol "Unggah dari PC" di Tiptap**: collection media baru `content` di model `Post`/`Page`; endpoint `POST /admin/media/quick-upload` (balas JSON, dipanggil via `useHttp`) di `MediaController::quickUpload()`; tombol toolbar baru (`data-testid=editor-upload-from-device`) di `rich-text-editor.tsx` — aktif hanya bila Post/Page sudah punya `id` (disabled saat create/belum tersimpan, dengan tooltip penjelasan).
7. **Tab bahasa auto-jump saat validasi gagal**: `PostForm`/`PageForm`/`ItemDialog`/`CategoryFormDialog`/`TagFormDialog` kini punya `activeLanguageId` terkontrol + `useEffect` yang otomatis pindah ke tab bahasa yang error. **Bug ditemukan testing agent & diperbaiki**: error "bahasa default wajib diisi" memakai key generik `translations` (bukan indexed, karena bahasa default kosong dibuang dari payload sebelum submit — tidak ada index untuk dirujuk) → auto-jump tidak pernah trigger. Fix: effect juga cek `errorsAt.translations` dan loncat ke tab bahasa default bila itu yang error. Diverifikasi manual via screenshot (submit dari tab English kosong-default → otomatis pindah ke tab "Bahasa Indonesia" + banner error).

Test baru: 13 Pest test (MenuCrudTest ×4, CategoryCrudTest ×2, TagCrudTest ×2, MediaUploadTest ×3, ditambah 1 fix `Menu::scopeAt` yang memperbaiki 1 test lama yang flaky). Full suite: **623 pass / 5 fail** — SEMUA 5 kegagalan PRE-EXISTING & tidak terkait sesi ini (dibuktikan via `git stash`): SetupSmokeTest ×3 (env sqlite lokal vs kontrak pgsql, `.env.example` hilang), `PostsD4D5UiContractTest` & `TiptapEditorContractTest` (kontrak string-source-code yang sudah stale sebelum sesi ini). testing_agent iterasi 14: 6/7 lulus penuh + 1 bug (auto-jump) yang langsung diperbaiki setelah laporan.
**Catatan infra**: URL preview publik sempat menampilkan halaman fallback platform "Preview Unavailable" pada beberapa percobaan screenshot tool (browser automation) — namun `curl` langsung ke domain yang sama selalu mengembalikan 200 OK dengan HTML CMS yang benar. Ini murni gejala platform/gateway (bukan bug aplikasi); workaround: retry atau akses via `localhost:3000` bila reviewer/testing agent mengalami ini lagi.
Environment pod di-rebuild total (fork baru): php8.4-cli + composer + node_modules + migrate (data lama sudah ada, tidak di-reseed) + `npm run build && npm run build:ssr` + `php artisan serve --host 0.0.0.0 --port 3000` + `node bootstrap/ssr/ssr.js` (SSR port 13714, keduanya berjalan manual di background, bukan lewat supervisor karena app ini Laravel bukan struktur FastAPI/React standar).

## Security Audit Menyeluruh (2026-07-26)

**Problem statement asli:** "lakukan security audit pada project". Scope yang dikonfirmasi: seluruh frontend, backend, dependency, konfigurasi, dan secrets; tes non-destruktif; langsung perbaiki temuan yang aman.

**Keputusan arsitektur:** pertahankan Laravel + React/Inertia dan auth/policy yang ada; pusatkan validasi tautan pada `App\Rules\SafeUrl`; batasi endpoint AI ke HTTPS + host publik; trusted proxy wajib eksplisit dan trusted host mengikuti `APP_URL`; gunakan SpamGuard bersama pada FAQ; sinkronkan lockfile Composer yang sebelumnya kehilangan dependency wajib.

**Selesai diimplementasikan:** hardening URL CMS dan SSRF AI, batas payload AI, COOP/CORP + HSTS, anti-spam FAQ frontend/backend, trusted host/proxy, test APP_KEY khusus testing, sinkronisasi `composer.lock`, laporan `/app/SECURITY_AUDIT.md`, serta unit test URL aman. Build frontend lulus; npm production dan Composer audit 0 advisory; test URL/header/upload/rate-limit/auth/admin guard lulus.

**Backlog audit:**
- P0: pastikan production menetapkan `APP_URL`, `TRUSTED_PROXIES`, `SESSION_SECURE_COOKIE=true`, dan `BACKUP_ARCHIVE_PASSWORD`.
- P1: tambahkan network egress control untuk SSRF berlapis; antivirus/CDR dokumen Office; queue terisolasi untuk backup besar.
- P2: update tooling saat dependency tree menyediakan `brace-expansion` fixed; hilangkan warning test pembacaan `.env`; lanjutkan code-splitting bundle vendor.

**Next tasks:** validasi environment production terhadap checklist audit; masukkan Composer/npm audit dan test keamanan ke CI; review role admin dan 2FA per kuartal.

### Production Hardening & Network Egress (2026-07-27)

**Problem statement asli:** "Terapkan checklist environment production di laporan. Potensi peningkatan: tambahkan network egress control untuk perlindungan SSRF berlapis."

**Keputusan:** target adalah VPS dengan Nginx/Caddy di host dan container aplikasi Laravel/PostgreSQL; canonical origin dikunci ke `https://pa-penajam.go.id`; reverse proxy dideteksi otomatis hanya dari RFC1918/loopback; secret nyata tidak disimpan di repository.

**Selesai:** startup production fail-closed, APP_KEY 256-bit validation, trusted proxy auto-detection, exact-host HTTPS allowlist, private/reserved DNS rejection, redirect outbound disabled, AI/Turnstile guard, nftables egress policy per-IP container, SMTP/DB/DNS sets terpisah, DNS refresh timer 60 detik, secret generator, template environment, dan runbook VPS di `deploy/PRODUCTION_SECURITY.md`. Test security/AI/header lulus bersih 59 assertions; broader regression 143 assertions; Pint, ShellCheck, frontend build, Composer audit, dan npm production audit lulus. Warning test `.env` sudah dihilangkan melalui bootstrap test sementara tanpa meninggalkan file secret.

**Backlog audit terbaru:**
- P0 operasional: isi placeholder `/etc/pa-penajam/production.env` di VPS dan jalankan `deploy/security/install-egress-control.sh` sebagai root. Firewall host belum dapat diaktifkan dari workspace tanpa akses root VPS.
- P1: antivirus/CDR dokumen Office dan queue terisolasi untuk backup besar.
- P2: update dependency tooling `brace-expansion` saat fixed branch kompatibel tersedia; lanjutkan code-splitting bundle vendor.

**Next tasks:** verifikasi deny log `pa-egress-deny` di VPS, uji metadata endpoint `169.254.169.254` terblokir dari container, dan tambahkan audit security ke CI.

## Backlog
- ✅ SELESAI (2026-07-27, sesi ini): Validasi inline menu item hanya satu bahasa terisi (item #229 lama) — lihat "Perbaikan 7 UX Friction" di atas.
- ✅ SELESAI (2026-07-27): fix `start.sh` SSR_BUNDLE `ssr.mjs` → `ssr.js` (P1 dari analisa PRD; nixpacks sudah menjalankan `npm run build:ssr` sehingga bundle tersedia — SSR kini aktif kembali di produksi pada deploy berikutnya).
- P1: Isi konten asli 18 halaman hasil seeder + data kontak & sosial resmi (menunggu data resmi dari user/pengadilan — tidak boleh dikarang).
- P1: Pustaka media masih kosong di DB lokal → unggah gambar penghargaan & Zona Integritas via Admin → Media, lalu pilih di form Penghargaan/Zona Integritas.
- P2: Section berita butuh minimal 6 konten agar layout editorial optimal; pertimbangkan gambar unggulan pada post.
- P2: Halaman admin (dashboard/CRUD) masih memakai tema default shadcn — belum diselaraskan dengan brand.
- P2: Code-splitting bundle homepage (>500 kB).
- P2: Pesan validasi Laravel masih bahasa Inggris untuk aturan umum (belum ada `lang/id/validation.php`).
- P2: Judul/subjudul section homepage masih hardcoded di `home.tsx` (bisa dipindah ke Settings grup "Teks Homepage").
- P1: Isi konten asli 18 halaman hasil seeder (saat ini berisi kerangka poin) via Admin → Halaman.
- P1: Ganti data kontak & media sosial contoh dengan data resmi (Admin → Pengaturan).
- P2: Halaman "Layanan Hukum" (tahapan pendaftaran perkara + estimasi biaya).
- P2: Pecah `site-header.tsx` (±650 baris) menjadi beberapa modul komponen.
- P3: `saveCaption` mengirim seluruh payload menu; bisa diganti endpoint PATCH khusus.
- P1: Buat checklist verifikasi go-live produksi (status SSR, sitemap, security headers, verifikasi 2FA admin) — diminta user, belum dibuat.
- ✅ SELESAI (2026-07-27): kontrak `SetupSmokeTest`, HSTS, dan SSR Tiptap dibuat deterministik lintas environment; `.env.example` aman dipulihkan. Full suite kini 664 pass / 2 skip terkontrol.

## Analisis Commit Terbaru & E2E Komprehensif (2026-07-27)

**Problem statement asli:** "analisa perubahan terakhir, dan lakukan test e2e comprehensive".

**Cakupan yang dipilih:** seluruh perubahan commit merge terbaru `9d9d5ce`, semua alur utama aplikasi, dan kredensial yang tersimpan di proyek. Merge dibandingkan terhadap kedua parent: sisi pertama membawa hardening keamanan/CRUD admin (73 file), sisi kedua membawa tab bahasa berkode ID/EN dan bendera SVG (2 file).

**Arsitektur pengujian:** runtime lokal terisolasi memakai PHP 8.4, SQLite fresh seed, Vite client+SSR, Laravel pada port 3000, dan Inertia SSR pada 13714. Tidak ada koneksi atau perubahan terhadap data produksi.

**Hasil dan perbaikan:** alur publik, auth, proteksi admin, halaman CMS utama, bahasa ID/EN, aksesibilitas, responsive desktop/mobile, security headers, SafeUrl/SSRF, upload, ekspor, dan build tervalidasi. Ditemukan bug nyata `navigator is not defined` pada SSR halaman Security; diperbaiki dengan guard server pada passkey registration. Penanda SSR editor dan `data-testid` tab bahasa ditambahkan, ID SVG bendera dibuat unik, serta tes HSTS/Tiptap/setup dibuat stabil lintas environment.

**Verifikasi akhir:** 664 test lulus, 2 skip terkontrol (PostgreSQL-only dan rate-limit lama), 3.775 assertion; TypeScript, ESLint, build client+SSR, Pint file terkait, Prettier file terkait, Composer audit, dan npm production audit lulus. Browser memverifikasi login admin, tab ID/EN, halaman Security+Passkeys, SSR sehat, dan tanpa horizontal overflow.

**Backlog terprioritas:**
- P0: tidak ada regresi fungsional terbuka dari commit terbaru.
- P1: aktifkan konfigurasi FAQ AI bila alur chatbot live perlu diuji dengan provider nyata.
- P2: rapikan format global lama (Pint/Prettier) dan pecah `vendor-react` yang masih >500 kB.

## Performance Test Menyeluruh Tiap Halaman (2026-07-27)

**Problem statement asli:** "lakukan perf test menyeluruh tiap halaman". Scope yang dikonfirmasi: semua halaman publik/admin dan endpoint/form utama; browser Web Vitals + backend load; 50 pengguna bersamaan; CRUD/submission dengan cleanup.

**Keputusan pengujian:** inventory 179 route dipisahkan menjadi halaman konkret, API/form mutasi, download, dan template dinamis. Seluruh 40 URL publik seeded, 7 guest/auth, dan 62 admin/settings diukur pada desktop dan mobile. Load read 50-concurrent dijalankan pada runtime lokal artisan/SQLite dan dibandingkan dengan PHP CLI 8 worker terpisah; hasil diberi batasan tegas agar tidak dianggap kapasitas produksi.

**Hasil:** desktop LCP p95 publik 1.900 ms, admin 384 ms; mobile LCP p95 publik 1.336 ms, admin 272 ms. Transfer halaman umum 1,50-1,73 MB. Read burst 0% error, tetapi p95 lokal mencapai 2,81 s homepage dan 2,46 s admin settings. Form valid: contact 90 ms, testimonial 111 ms, rating 142 ms; throttling 5/3/3 per menit bekerja. CRUD admin valid berada 24-83 ms dan seluruh data perf dibersihkan.

**Bug yang ditemukan dan diperbaiki:** route resource `/admin/users/{user}` mendaftarkan action `show` yang tidak tersedia sehingga menghasilkan 500. Route `show` dikecualikan; testing agent memverifikasi 19 test / 102 assertion lulus dan respons sekarang 405 tanpa exception.

**Backlog:**
- P0: benchmark ulang pada PHP-FPM/PostgreSQL dengan worker produksi sebelum menetapkan SLO kapasitas.
- P1: code splitting/cache asset untuk menurunkan transfer awal 1,50-1,73 MB.
- P1: profile query + SSR timing pada homepage, search, sitemap page, dan admin settings.
- P2: klasifikasikan download/JSON terpisah dari Web Vitals page runner.

## Optimasi Code Splitting & Critical Routes (2026-07-27)

**Problem statement asli:** "Prioritaskan code splitting aset dan profiling homepage/search/admin settings." Target yang dipilih: initial bundle turun minimal 30%, tidak ada chunk >500 KB, LCP publik <1,5 detik, warm TTFB <100 ms, serta UI/fungsi tetap identik.

**Keputusan arsitektur:** entry client dipisahkan untuk publik (`public.tsx`) dan user settings (`settings.tsx`), sementara Blade memilih entry berdasarkan komponen Inertia. Vendor React/Inertia dipecah dengan pola package yang presisi; Motion memakai `LazyMotion`; Sonner publik hanya dimuat saat flash tersedia. SSR tetap memakai entry server tunggal agar markup dan SEO tidak berubah.

**Optimasi backend:** bahasa aktif dimemoisasi; region widget, payload editorial homepage, dan hasil search memakai cache versioned; query homepage link/content type digabung; footer translation settings menjadi satu query. Semua mutasi CMS relevan menginvalidasi cache. Homepage anonim memakai response cache 5 menit yang bypass untuk auth/Inertia/query/flash dan mengganti CSP nonce per request secara aman.

**Hasil final terverifikasi independen (iteration 22):** bundle home turun 31,7%, search 33,39%, settings/profile 37,37%; chunk terbesar 402.722 byte. LCP homepage 504-692 ms, search 312 ms. Warm TTFB homepage browser median 17,5 ms dan curl 14,927 ms. Query warm: homepage ≤16, search ≤14, settings ≤5. Cache CSP nonce, security headers, flash bypass, CMS invalidation, SSR, dan UI regression semuanya lulus.

**Verifikasi:** full suite sebelum response cache: 670 pass / 2 skip terkontrol / 3.785 assertion. Pascaperbaikan response cache: core 17 pass / 207 assertion dan CRUD terkait 34 pass / 227 assertion; TypeScript, ESLint, Prettier, Pint, build client+SSR, serta dependency audit lulus.

**Backlog:**
- P1: pantau hit ratio cache dan Web Vitals pada runtime PHP-FPM/PostgreSQL sebenarnya.
- P2: lanjutkan pemecahan `site-header.tsx` agar maintenance lebih mudah; bukan blocker performa saat ini.
