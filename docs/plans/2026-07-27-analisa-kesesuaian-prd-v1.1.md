# Analisa Kesesuaian PRD v1.1 vs Implementasi Project

> **UPDATE:** laporan ini sudah digantikan oleh `2026-07-27-analisa-kesesuaian-prd-v1.1-update.md` — seluruh gap P0–P2 di bawah telah ditutup & diverifikasi runtime; ada 2 temuan deployment baru di laporan update.

**Tanggal:** 27 Juli 2026
**Metode:** inspeksi kode (migrations, models, enums, routes, controllers, komponen React, config paket, seeder, test suite). Runtime PHP tidak tersedia di pod ini, jadi verifikasi bersifat statis — status *data riil* mengacu pada catatan sesi sebelumnya di `memory/PRD.md`.
**Pembanding:** `docs/PRD-Website-Company-Profile-CMS-v1.1.md`, ditambah review terdahulu `docs/plans/2026-07-26-prd-v1.1-compliance-review.md` (beberapa temuan di sana sudah ditutup, dicatat di §5).

---

## 1. Kesimpulan singkat

Implementasi **sudah menutup ±90% spesifikasi PRD v1.1**. Seluruh 10 pilar Peta Fitur (§9) punya dasar kode nyata, tech stack persis seperti §10 (Laravel 13 + Inertia + React 19 + Fortify + Purify + paket Spatie + Laravel AI SDK), dan model data §7 terpetakan hampir 1:1 ke 50 migrasi.

Yang tersisa bukan "belum dimulai", melainkan **satu fitur yang benar-benar belum punya sisi publik (Galeri)**, beberapa **implementasi parsial** (widget hanya 1 tipe, pratinjau mobile, arsip kategori/tag), dan sejumlah **gap operasional/konten**, bukan gap arsitektur.

| Kategori | Jumlah |
|---|---|
| Sesuai PRD, lengkap | 8 dari 10 pilar |
| Parsial / perlu improve | 6 item (§3) |
| Belum ada sama sekali | 1 item (Galeri publik) |
| Sengaja ditunda oleh PRD | 2 item (Lampiran A) |

---

## 2. Matriks kesesuaian per bagian PRD

| PRD | Requirement | Status | Bukti / catatan |
|---|---|---|---|
| §4.1 | `posts` + `content_types` dinamis | ✅ Lengkap | `create_content_types_table`, `ContentTypeController` CRUD, sidebar admin dinamis (`dynamicFrom: 'contentTypes'`) |
| §4.1 | Galeri terpisah | ⚠️ **Setengah** | Model + migrasi + admin CRUD (`GalleryController`, `pages/admin/galleries`) **ADA**, tapi **tidak ada route publik, controller publik, maupun halaman React** untuk galeri. Konten galeri tidak bisa dilihat pengunjung. |
| §4.2 | Custom page + catch-all route | ✅ Lengkap | `routes/web.php` catch-all + `PublicPathResolver` (urutan locale → type → page → 404 sesuai §7.6) |
| §5 | Mode Code (HTML-saja) vs Template | ✅ Lengkap | `PageMode` enum, `PageRequest` validasi per-mode, `PageTemplateRegistry` (5 template) |
| §5.1 | Sanitasi HTML | ✅ Lengkap | `stevebauman/purify` + `app/Services/Html/Sanitizer.php`; profil `cms_page` allowlist tag+class, `CSS.AllowedProperties` dikosongkan, skema URI dibatasi |
| §5.1 | AI `MARKUP_CONFORM` + referensi komponen | ✅ Lengkap | `Services/Ai/Tasks/MarkupConformTask`, system prompt di-bootstrap dari `docs/design-system/component-reference.md` (`AiConfigSeeder`) |
| §5 | Mode code khusus Admin | ✅ Lengkap | dijaga di policy + `PageRequest`/`PreviewPageRequest` |
| §6 | Header/footer global, hero & sidebar per halaman, widget | ✅ Lengkap | `PublicLayoutProps`, `hero_enabled`/`sidebar_enabled` pada `pages` |
| §6.1 | Halaman ↔ menu terpisah, `link_type` 4 varian | ✅ Lengkap | `LinkType` enum (Page/ContentArchive/ContentSingle/Url) + UI select di `admin/menus` |
| §7.1 | Tabel konten + translations (Opsi B) | ✅ Lengkap | seluruh tabel `*_translations` ada persis seperti PRD |
| §7.2 | `widget_placements` + `widget_placement_targets` polimorfik | ✅ Lengkap | migrasi ada; `WidgetPosition` mencakup BeforeContent/AfterContent/Sidebar/Footer sesuai v1.1 |
| §7.2 | Widget punya `type` + `config` JSON | ⚠️ **Parsial** | Kolom ada, tapi **hanya satu tipe terdaftar** (`HtmlWidget`). `widget-renderer.tsx` `default: return null`. Tidak ada `WidgetType` enum. Praktisnya sistem widget = "HTML block". |
| §7.3 | `media` + WebP + varian responsif | ✅ Lengkap | `HasDefaultMediaConversions` (webp_small/medium/large + responsive), `Cwebp` optimizer |
| §7.3 | `users` + role Admin/Editor/Author | ✅ Lengkap | `UserRole::permissions()` kini satu sumber kebenaran, disinkronkan `RolePermissionSeeder` (diperbaiki sesi 2026-07-26) |
| §7.3 | `site_settings` hibrida | ✅ Lengkap | `spatie/laravel-settings` (`SiteSettings`, `SeoSettings`, `WhatsappSettings`) + tabel `setting_translations` + helper `setting_t()` |
| §7.3 | `ai_configs` per-tugas, api_key terenkripsi | ✅ Lengkap | 3 task (TRANSLATION / CONTENT_REFINEMENT / MARKUP_CONFORM), admin page `/admin/settings/ai`, key server-only |
| §7.3 | `contact_messages` + notifikasi + anti-spam | ⚠️ **Parsial** | Form + inbox admin + `ContactMessageMail` (queued) ✅. Anti-spam **hanya rate-limit** (`throttle:contact-submit`) — tidak ada honeypot/captcha, sehingga bot sederhana masih lolos. |
| §7.3 | `testimonials` + moderasi | ✅ Lengkap | status PENDING/APPROVED, approve/reorder/destroy di admin, template halaman `testimonials` |
| §7.3 | `rating_criteria` + `ratings` + `rating_scores` | ✅ Lengkap | satu kali kirim via `visitor_hash` unik (migrasi `make_ratings_visitor_hash_unique`), agregat di `rating-summary.tsx` |
| §7.4 | Terjemahan AI, alur saran → tinjau | ✅ Lengkap | endpoint `ai.translate` / `ai.apply-translation` / `ai.refine` / `ai.markup-conform`, semua ter-throttle + permission |
| §7.4 | Gaya bahasa per jenis konten | ✅ Kode lengkap | `writing_style_id` diteruskan ke `ContentRefinementTask` |
| §7.5 | Server-rendered untuk SEO | ✅ Lengkap | Inertia SSR aktif (`ssr.tsx`, `build:ssr`, node SSR di `start.sh`), ada `WalkingSkeletonSsrTest` |
| §7.5 | meta/OG per bahasa + hreflang | ✅ Lengkap | `Support/Seo/SeoProps` + `PublicLocaleLinks::hreflang` + `x-default` |
| §7.5 | Sitemap | ✅ Ada, bisa dilengkapi | `sitemap:generate` harian + fallback regenerasi 6 jam + `robots.txt`. **Belum memuat `xhtml:link` alternate per bahasa**, dan galeri (belum publik) otomatis absen. |
| §7.5 | JSON-LD | ✅ Lengkap | BreadcrumbList, FAQPage (`FaqSchema`), Article/OG di post |
| §7.5 | Mobile-first + **pratinjau mobile di editor** | ⚠️ **Parsial** | Frontend publik responsif ✅. Namun `PagePreviewDialog` hanya dialog lebar desktop (`sm:max-w-4xl`) — **tidak ada toggle viewport mobile** yang diminta eksplisit PRD §7.5. |
| §7.5 | Aksesibilitas WCAG | ⚠️ Belum diverifikasi | Primitif Radix + ARIA dipakai di beberapa komponen, tapi **tidak ada audit/test aksesibilitas** (axe/lighthouse) di repo |
| §7.6 | Routing berlapis + locale | ✅ Lengkap | catch-all + `SetLocale` + canonical redirect prefix default |
| §8.1 | Struktur sidebar admin 6 grup | ✅ Lengkap | `sidebar-nav-config.ts` grup dashboard/content/pages/appearance/interaction/system |
| §8.3 | Visibilitas per role | ✅ Lengkap | permission map + policy per-model + `AdminSidebarVisibilityTest` |
| §8.4/8.5 | Editor 2 kolom + toggle bahasa + tombol AI | ✅ Lengkap | `admin/pages/form.tsx`, `admin/posts/form.tsx` |
| §9 #1 | Kategori & tag | ⚠️ **Parsial** | CRUD admin ✅, ditampilkan sebagai label di arsip/detail ✅, tapi **tidak ada halaman arsip per kategori / per tag maupun filter di arsip** — label tidak bisa diklik ke daftar terfilter |
| §9 #10 | WhatsApp float, kontak, testimoni, penilaian | ✅ Lengkap | `whatsapp-float.tsx` + settings |
| §10 | Tech stack | ✅ Sesuai 100% | composer.json cocok persis dengan daftar §10 |

---

## 3. Fitur yang perlu di-*improve* (prioritas)

**P0 — gap fungsional nyata**
1. **Galeri belum punya sisi publik.** Ini satu-satunya entitas konten PRD yang datanya tidak bisa diakses pengunjung. Perlu: route (`/galeri`, `/galeri/{slug}`) atau integrasi ke `PublicPathResolver`, controller publik, halaman arsip + detail (lightbox), entri sitemap, dan opsi target menu.
2. **Sistem widget efektif hanya 1 tipe.** PRD memodelkan `type` + `config` JSON supaya ada beragam widget. Minimal tambahkan tipe bawaan yang jelas berguna: `MenuWidget`, `LatestPostsWidget`, `ContactInfoWidget`, `SocialLinksWidget`, `HtmlWidget` (eksisting) — plus `WidgetType` enum agar admin memilih dari daftar, bukan mengetik string.

**P1 — kepatuhan spesifikasi**
3. **Pratinjau mobile di editor** (diminta eksplisit PRD §7.5): tambahkan toggle lebar 375 / 768 / full pada `PagePreviewDialog` (cukup membungkus konten dengan container ber-`max-width` + label ukuran).
4. **Anti-spam form kontak** masih rate-limit saja: tambahkan honeypot + time-trap (submit < 2 detik ditolak), opsional Turnstile/hCaptcha. Berlaku juga untuk form testimoni & rating.
5. **Arsip kategori & tag**: jadikan label kategori/tag pada arsip & detail berita sebagai tautan ke daftar terfilter (`/berita?kategori=...` atau rute khusus), lalu masukkan ke sitemap.

**P2 — poles**
6. **Sitemap alternate hreflang** (`xhtml:link`) belum ada; menambahkannya memperkuat sinyal multi-bahasa.
7. **Audit aksesibilitas** belum pernah dijalankan meski WCAG disebut "wajib": tambahkan smoke test axe-core pada 3–4 halaman kunci + cek kontras gold-di-hijau.
8. **Pesan validasi Laravel masih bahasa Inggris** (`lang/id/validation.php` tidak ada) — terlihat oleh admin non-teknis.
9. **Code-splitting bundle homepage** (>500 kB) — relevan ke target Core Web Vitals PRD §7.5.
10. **Tema admin masih default shadcn**, belum diselaraskan dengan brand forest/gold situs publik.

**Gap operasional (bukan kode)** — carry-over yang masih terbuka:
- Konten asli 18 halaman seeder + data kontak/sosial resmi masih menunggu data dari pihak pengadilan.
- Versi bahasa Inggris hampir kosong; sebaiknya EN dinonaktifkan sampai kontennya siap agar pengunjung tidak menemukan halaman kosong.
- Pustaka media lokal masih kosong (gambar penghargaan & zona integritas belum diunggah).

---

## 4. Fitur tambahan yang layak ditambahkan (di luar PRD)

**A. SEO & performa**
- `Cache-Control`/ETag + full-page cache untuk halaman publik anonim (target CWV PRD §7.5).
- Gambar OG otomatis per artikel (render judul di atas template brand) — meningkatkan CTR saat dibagikan di WhatsApp/Facebook.
- Redirect manager (301) di admin, supaya slug yang diubah tidak mematikan tautan lama.
- Schema `GovernmentOrganization` + `LocalBusiness`/jam layanan di homepage (saat ini baru Breadcrumb/FAQ/Article).

**B. Analitik & lead generation**
- Analitik privasi-ramah (Plausible/Umami self-hosted) menggantikan counter statis `kunjunganWebsite`; dashboard admin menampilkan halaman terpopuler & kata kunci pencarian internal.
- Log query pencarian internal (`/pencarian`) → laporan "yang dicari warga tapi tidak ketemu" = daftar konten yang harus dibuat.
- Newsletter/langganan pengumuman (email) untuk panggilan sidang & pengumuman baru, memanfaatkan queue yang sudah jalan.
- Chatbot FAQ berbasis `ai_configs` yang sudah ada (task baru `FAQ_ANSWER`) dengan grounding ke konten halaman layanan.

**C. Keamanan & audit**
- **Audit log** (siapa mengubah apa, kapan) — hampir wajib untuk situs instansi; `spatie/laravel-activitylog`.
- Backup terjadwal DB + media (`spatie/laravel-backup`) ke object storage.
- Security headers (CSP ketat, HSTS, Referrer-Policy) — penting karena mode code mengizinkan HTML admin.
- 2FA **diwajibkan** untuk role Admin (Fortify sudah mendukung, tinggal ditegakkan lewat middleware).
- Retensi & ekspor data `contact_messages`/`ratings` (hapus otomatis > N bulan) untuk kepatuhan data pribadi.

**D. Nilai tambah khas situs pengadilan**
- Verifikasi dokumen/putusan via QR code.
- Alur pengaduan terstruktur (kategori + nomor tiket + status), lebih akuntabel daripada form kontak umum.
- Mode aksesibilitas (perbesar teks, kontras tinggi) — sering jadi butir penilaian keterbukaan informasi.

---

## 5. Perubahan sejak review 2026-07-26

Sudah ditutup: widget contoh kini di-seed (`WidgetSeeder`, 2 widget), permission Editor/Author dirapikan jadi satu sumber kebenaran (`UserRole::permissions()`), `ai_configs` di-bootstrap otomatis dari env lewat `AiConfigSeeder` (bukan lagi tabel kosong), dan bug BreadcrumbList JSON-LD sudah diperbaiki.
Masih terbuka: konten EN, konten asli 18 halaman, data kontak resmi, duplikasi label breadcrumb `/posbakum` (isu data menu).

---

## 6. Ditunda secara resmi oleh PRD (bukan gap)

- **Custom fields per jenis konten** (Open Item #3 / Lampiran A.1).
- **Terjemahan mendalam**: alt-text per bahasa penuh (`media_translations`) & teks di dalam `config` widget (Lampiran A.2) — versi ramping sudah dipakai (`alt` + `alt_overrides`).
