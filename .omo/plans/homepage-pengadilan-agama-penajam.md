# homepage-pengadilan-agama-penajam - Work Plan

## TL;DR (For humans)

**What you'll get:** Halaman depan Pengadilan Agama Penajam dengan 8 section (Hero admin-driven + 7 section body), tema hijau-gold-orange, shadcn/ui + magicui, data Awards/Inovasi/Zona Integritas dapat dikelola admin.

**Why this approach:** Hero dan statistik dikunci di SiteSettings (Spatie migrator). Hero homepage di-set di HomeController (pola PageController) agar tidak bocor ke arsip/post. Konten showcase memakai tabel English plural + permission existing `admin.access-appearance`.

**What it will NOT do:** Tidak mengubah auth; tidak kloning banner IKM/IPAK/PPID/Program Prioritas; tidak merender hero ganda; tidak menambah permission string baru.

**Effort:** Large  
**Risk:** Medium — magicui + settings migrator + 3 CRUD admin + layout publik.

**Decisions locked (post Metis + HA round 1):**
- Warna: aksen hijau / gold / orange (WCAG AA).
- Hero: image|video dari admin; **1 CTA**; social dari `footer.social_links`.
- Hero homepage: diisi di **HomeController** saja (bukan `PublicLayoutProps::region()` global).
- Hero UI: **perluas** `resources/js/components/public/hero.tsx` — jangan buat `hero-banner.tsx`.
- 8 section = 1 hero + QuickAccess + Marquee + Awards + NewsTabs + Stats + ZI + Inovasi.
- Stats + hero fields: Spatie `SettingsMigration` di `database/settings/`.
- Tabel: `awards`, `innovations`, `integrity_zones` (English plural).
- Permission CRUD: `admin.access-appearance` (existing).
- Content types: seed idempotent `pengumuman` + `panggilan-sidang`; fallback query `[]`.
- MagicUI: CLI `@magicui/*` → file di `resources/js/components/magicui/`.
- Test strategy: **TDD** backend; frontend tests-after + browser agent QA.

Your next move: setelah dual HA review APPROVED, jalankan `$start-work`. Detail eksekusi di bawah.

---

> TL;DR (machine): Large/Medium — homepage 8 sections, Spatie hero+stats, HomeController hero inject, 3 admin CRUDs under access-appearance, magicui @magicui CLI, TDD backend.

## Scope

### Must have
1. Palet aksen hijau/gold/orange di `resources/css/app.css` (+ keyframes marquee jika CLI tidak menambahkan).
2. Install magicui: marquee, bento-grid, number-ticker via `npx shadcn@latest add @magicui/...` + dependency `motion`.
3. Spatie settings migration menambah hero + stats properties ke group `site`.
4. Admin Settings form: Card Hero + Card Statistik Beranda (permission `admin.access-system`).
5. HomeController mengisi `region.hero` + `region.sidebar.enabled=false` + props section data.
6. Perluas `hero.tsx` + tipe `PublicRegion` untuk mediaType/video/badge (social dari layout footer props).
7. Tabel + model + factory + seeder + admin CRUD untuk awards, innovations, integrity_zones.
8. Seed content types `pengumuman` dan `panggilan-sidang` (idempotent).
9. Section FE: QuickAccess, ServiceMarquee, AwardsShowcase, NewsSection (tabs), StatsCounter, IntegrityZones, Innovations.
10. Integrasi `public/home.tsx` (tanpa merender hero di page).
11. Feature tests TDD + browser QA (tabs, marquee pause, reduced-motion, dialog keyboard).

### Must NOT have
- Tidak mengubah auth/permission model selain memakai `admin.access-appearance` / `admin.access-system` existing.
- Tidak mengisi hero site-wide di `PublicLayoutProps::region()` (mencegah bocor ke post/arsip).
- Tidak membuat `hero-banner.tsx` paralel.
- Tidak invent permission string baru.
- Tidak kloning banner IKM/IPAK/IPKP/Program Prioritas/PPID di rilis ini.
- Tidak hardcode path media/stats di controller.

## Verification strategy

> Zero human intervention — agent-executed only.

- **Test decision:** **TDD (RED→GREEN→REFACTOR)** untuk semua task backend/PHP. Frontend: tests-after + typecheck/build + browser automation.
- **Framework:** Pest 4 (`php artisan test --compact`), `npm run types:check`, `npm run build`.
- **Browser QA:** Chrome DevTools / Playwright MCP — evidence di `.omo/evidence/homepage-pengadilan-agama-penajam/`.
- **F3 Real manual QA** di final wave = **agent browser QA** (bukan human).

## Execution strategy

### Parallel execution waves
**Wave 1 — Foundation & Backend (TDD)**
- Task 1: Theme CSS + marquee keyframes
- Task 2: MagicUI CLI install
- Task 3: Spatie settings migration hero+stats + SiteSettings properties
- Task 4: Admin settings UI + FormRequest rules (hero + stats)
- Task 5: HomeController hero inject + sidebar off + regression tests (PageController untouched)
- Task 6: ContentType seed pengumuman + panggilan-sidang
- Task 7: awards / innovations / integrity_zones schema+models+seed
- Task 8: Admin CRUD 3 resource (routes, controllers, pages, nav, tests)
- Task 9: HomeController section data assembly

**Wave 2 — Frontend**
- Task 10: Extend public Hero component + PublicRegion types + layout prop pass-through
- Task 11: QuickAccess + ServiceMarquee
- Task 12: Awards + IntegrityZones + Innovations sections
- Task 13: NewsSection tabs + StatsCounter + Tabs UI if missing
- Task 14: public/home integration
- Task 15: Browser QA + a11y behavior evidence

### Dependency matrix
| Todo | Depends on | Blocks | Can parallelize with |
| --- | --- | --- | --- |
| 1 | — | 10–14 | 2, 3 |
| 2 | — | 11, 13 | 1, 3 |
| 3 | — | 4, 5, 9 | 1, 2, 6, 7 |
| 4 | 3 | — | 5, 6, 7 |
| 5 | 3 | 14 | 4, 6, 7 |
| 6 | — | 9, 13 | 1–5, 7 |
| 7 | — | 8, 9, 12 | 1–6 |
| 8 | 7 | — | 5, 6, 9 |
| 9 | 3, 5, 6, 7 | 14 | 8 |
| 10 | 1, 5 | 14 | 11–13 |
| 11 | 1, 2 | 14 | 10, 12, 13 |
| 12 | 1, 7 | 14 | 10, 11, 13 |
| 13 | 1, 2 | 14 | 10–12 |
| 14 | 9–13 | 15 | — |
| 15 | 14 | — | — |

## Todos

- [x] 1. Theme: aksen hijau/gold/orange + keyframes marquee di app.css
  What to do / Must NOT do: Di `resources/css/app.css` tambah CSS vars `--accent-green`, `--accent-gold`, `--accent-orange` (+ foreground) di `:root` dan `.dark`; daftarkan di `@theme` sebagai `--color-accent-green` dst. Pastikan teks di atas aksen ≥ WCAG AA 4.5:1 (pilih oklch gelap untuk green text-capable; gold/orange terutama background + dark text). Tambah `@keyframes marquee` + `--animate-marquee` di `@theme` (dan vertical jika dipakai). Jangan ganti seluruh palet primary netral kecuali aksen.
  Parallelization: Wave 1 | Blocked by: — | Blocks: 10–14
  References: `resources/css/app.css:10-143`; `components.json`
  Acceptance criteria:
    - `rg "accent-green|animate-marquee" resources/css/app.css` match.
    - `npm run build` exit 0.
  QA scenarios: happy = build OK; failure = contrast fail → adjust oklch. Evidence `.omo/evidence/homepage-pengadilan-agama-penajam/task-01-theme.txt`
  Commit: Y | feat(theme): add green gold orange accents and marquee keyframes

- [x] 2. Setup magicui via shadcn CLI (@magicui)
  What to do / Must NOT do: Jalankan exact:
  ```
  npx shadcn@latest add @magicui/marquee --yes
  npx shadcn@latest add @magicui/bento-grid --yes
  npx shadcn@latest add @magicui/number-ticker --yes
  ```
  Pastikan `motion` masuk `package.json` dependencies (number-ticker). **Jangan** mengarang key `registries` kecuali CLI gagal — jika gagal, catat error dan gunakan registry URL resmi magicui di `components.json` sesuai pesan CLI. Import path final = lokasi file yang dihasilkan CLI (expect `resources/js/components/magicui/*.tsx`). Jika bento-grid menarik `@radix-ui/react-icons`, boleh keep atau ganti ArrowRight ke lucide di file generated (satu commit fix). Jangan install framer-motion terpisah.
  Parallelization: Wave 1 | Blocked by: — | Blocks: 11, 13
  References: `package.json:31-79`; `components.json:1-21`
  Acceptance criteria:
    - Exists: `resources/js/components/magicui/marquee.tsx` (atau path CLI actual — document in evidence).
    - `package.json` contains `"motion"`.
    - `npm run types:check` exit 0.
  QA scenarios: happy = types:check OK; failure = missing motion → npm i motion. Evidence `.omo/evidence/homepage-pengadilan-agama-penajam/task-02-magicui.txt`
  Commit: Y | chore(deps): install magicui marquee bento-grid number-ticker

- [x] 3. Spatie SettingsMigration: hero + stats properties (TDD)
  What to do / Must NOT do:
  1. RED: test `tests/Feature/Admin/HomepageSettingsMigrationTest.php` asserts setelah migrate, `app(SiteSettings::class)` punya properties dengan default.
  2. GREEN: `php artisan make:settings-migration AddHomepageHeroAndStatsToSiteGroup --no-interaction` → file di `database/settings/`.
  3. Di migration `up()`:
     ```
     $this->migrator->add('site.hero_enabled', true);
     $this->migrator->add('site.hero_media_type', 'image'); // image|video
     $this->migrator->add('site.hero_media_path', null);
     $this->migrator->add('site.hero_heading', 'Selamat Datang di Pengadilan Agama Penajam');
     $this->migrator->add('site.hero_subheading', null);
     $this->migrator->add('site.hero_cta_text', null);
     $this->migrator->add('site.hero_cta_link', null);
     $this->migrator->add('site.stats_perkara_masuk', 0);
     $this->migrator->add('site.stats_perkara_putus', 0);
     $this->migrator->add('site.stats_sidang_hari_ini', 0);
     $this->migrator->add('site.stats_kunjungan', 0);
     ```
  4. `down()`: `$this->migrator->delete(...)` tiap key.
  5. Update `app/Settings/SiteSettings.php` typed properties matching keys (bool, string, ?string, int).
  **Jangan** edit schema tabel `settings` manual; **jangan** PHP-only defaults tanpa migrator.
  Parallelization: Wave 1 | Blocked by: — | Blocks: 4, 5, 9
  References: `app/Settings/SiteSettings.php:1-34`; `database/settings/2026_07_24_000000_add_contact_settings_to_site_group.php:1-17`
  Acceptance criteria:
    - `php artisan test --compact --filter=HomepageSettingsMigrationTest` hijau.
    - tinker: keempat stats = 0; hero_enabled true.
  QA scenarios: happy = migration up+down+up; failure = missing property → add to class. Evidence `.omo/evidence/homepage-pengadilan-agama-penajam/task-03-settings.txt`
  Commit: Y | feat(settings): add homepage hero and stats via Spatie migrator

- [x] 4. Admin Settings UI + SiteSettingsRequest rules untuk hero & stats (TDD)
  What to do / Must NOT do:
  RED first: extend `tests/Feature/Admin/SiteSettingsUpdateTest.php` (atau file baru) untuk:
  - update hero fields valid
  - reject `hero_cta_link` = `javascript:alert(1)`
  - reject `hero_media_path` containing `..` or `data:` or `javascript:`
  - reject unpaired cta (text without link and vice versa optional rules)
  - stats must be integer ≥ 0
  GREEN: update `SiteSettingsRequest` rules exact:
  - `hero_enabled`: required|boolean
  - `hero_media_type`: required_if:hero_enabled,true|in:image,video
  - `hero_media_path`: nullable|string|max:2048 + custom/closure: must be null or relative path starting without `//`, no `..`, no `javascript:`, no `data:`; optional allow only paths under `/storage/` or media library relative
  - `hero_heading`: nullable|string|max:160
  - `hero_subheading`: nullable|string|max:500
  - `hero_cta_text`: nullable|string|max:80|required_with:hero_cta_link
  - `hero_cta_link`: nullable|string|max:2048|required_with:hero_cta_text + rule: relative path starting `/` OR `https://` URL (filter_var FILTER_VALIDATE_URL) — reject javascript/data
  - `stats_perkara_masuk|stats_perkara_putus|stats_sidang_hari_ini|stats_kunjungan`: required|integer|min:0
  Update `SettingsController` index/update + `resources/js/pages/admin/settings/index.tsx`: Card "Hero beranda" (checkbox, select media type, MediaPicker → path string, heading, subheading, cta) + Card "Statistik beranda" (4 number inputs). Middleware tetap `admin.access-system`.
  Parallelization: Wave 1 | Blocked by: 3 | Blocks: —
  References: `app/Http/Requests/Admin/SiteSettingsRequest.php:16-40`; `app/Http/Controllers/Admin/SettingsController.php:19-102`; `resources/js/pages/admin/settings/index.tsx:1-220`; `resources/js/components/media/media-picker.tsx`
  Acceptance criteria:
    - SiteSettingsUpdate tests hijau including negative javascript CTA.
    - Admin form shows both cards.
  QA scenarios: happy = save heading; failure = javascript link 422. Evidence `.omo/evidence/homepage-pengadilan-agama-penajam/task-04-admin-settings.txt`
  Commit: Y | feat(admin): homepage hero and stats settings form with safe URL rules

- [x] 5. HomeController: inject region.hero + sidebar off (jangan ubah region() global) (TDD)
  What to do / Must NOT do:
  RED: `tests/Feature/Public/HomepageHeroRegionTest.php`
  - GET `/` → `region.hero.enabled` mirrors SiteSettings; heading from settings
  - GET page with page hero → page heading wins (existing PublicLayoutRegionTest still green)
  - GET post archive `/berita` (or existing type) → `region.hero` absent or enabled false (NOT site homepage hero)
  GREEN: Di `HomeController@index` setelah `PublicLayoutProps::region()`:
  ```
  $site = app(SiteSettings::class);
  $region = PublicLayoutProps::region();
  $region['hero'] = [
    'enabled' => (bool) $site->hero_enabled,
    'mediaType' => $site->hero_media_type, // image|video
    'image' => $site->hero_media_path, // keep key `image` for layout spread OR document new keys and update layout
    'heading' => $site->hero_heading,
    'subheading' => $site->hero_subheading,
    'ctaText' => $site->hero_cta_text,
    'ctaLink' => $site->hero_cta_link,
  ];
  $region['sidebar'] = ['enabled' => false];
  ```
  **Jangan** menambah hero default di `PublicLayoutProps::region()`. **Jangan** mengubah PageController merge (tetap set hero setelah region()).
  Shape keys: gunakan camelCase konsisten dengan existing layout (`ctaText`, `ctaLink`) + tambah `mediaType`.
  Parallelization: Wave 1 | Blocked by: 3 | Blocks: 14
  References: `app/Http/Controllers/Public/HomeController.php:67-80`; `app/Http/Controllers/Public/PageController.php:45-56`; `app/Support/PublicLayoutProps.php:147-152`; `tests/Feature/PublicLayoutRegionTest.php:127-152`
  Acceptance criteria:
    - HomepageHeroRegionTest + PublicLayoutRegionTest hijau.
    - Archive/post inertia tidak memuat homepage hero heading.
  QA scenarios: happy = home has hero; failure = archive bleeds hero → remove global region inject. Evidence `.omo/evidence/homepage-pengadilan-agama-penajam/task-05-hero-inject.txt`
  Commit: Y | feat(home): inject homepage hero from SiteSettings in HomeController

- [x] 6. Seed content types pengumuman + panggilan-sidang (TDD)
  What to do / Must NOT do:
  RED: test ContentType exists after seed for slugs `pengumuman` and `panggilan-sidang`.
  GREEN: update existing ContentType seeder (find via `rg ContentTypeSeeder database/seeders`) with `updateOrCreate` for both slugs + translations ID (and EN if pattern requires). Register in DatabaseSeeder if new class. Optional: 1 sample published post each in HomepageContentSeeder later (task 7/9). Fallback empty arrays remain in HomeController.
  Parallelization: Wave 1 | Blocked by: — | Blocks: 9, 13
  References: `database/seeders/*ContentType*`; `app/Models/ContentType.php`
  Acceptance criteria:
    - After seed, both slugs active in DB.
    - Test hijau.
  QA scenarios: happy = both CT present; failure = missing translation row → fix seeder. Evidence `.omo/evidence/homepage-pengadilan-agama-penajam/task-06-content-types.txt`
  Commit: Y | feat(seed): ensure pengumuman and panggilan-sidang content types

- [x] 7. Schema + models + factories + HomepageContentSeeder untuk awards/innovations/integrity_zones (TDD)
  What to do / Must NOT do:
  Create migrations:
  - `awards`: id, title string, description text nullable, image_path string nullable, year unsignedSmallInteger nullable, link string nullable, sort_order unsignedInteger default 0, timestamps
  - `innovations`: id, title, icon string (lucide name), link string, sort_order, timestamps
  - `integrity_zones`: id, title, image_path nullable, link nullable, sort_order, timestamps
  Models: `App\Models\Award`, `Innovation`, `IntegrityZone` with fillable + casts.
  Factories + `database/seeders/HomepageContentSeeder.php` seeding 4 awards, 6 integrity items, 6 innovations (demo copy PA Penajam-adapted).
  Call seeder from DatabaseSeeder.
  Image strategy: **string path** (MediaPicker path), not Media Library on v1 — document in model PHPDoc.
  Parallelization: Wave 1 | Blocked by: — | Blocks: 8, 9, 12
  References: `database/migrations/2026_07_19_123543_create_testimonials_table.php` (pattern); `app/Models/Post.php`
  Acceptance criteria:
    - migrate fresh + seed creates rows.
    - Model factory tests or seeder test hijau.
  QA scenarios: happy = counts ≥1; failure = migration fail sqlite → avoid DB-specific types. Evidence `.omo/evidence/homepage-pengadilan-agama-penajam/task-07-schema.txt`
  Commit: Y | feat(db): add awards innovations integrity_zones with seeder

- [x] 8. Admin CRUD minimal 3 resource under admin.access-appearance (TDD)
  What to do / Must NOT do:
  **Routes** in `routes/admin.php` (mirror galleries/testimonials style):
  ```
  Route::middleware('permission:admin.access-appearance')->group(function () {
    Route::resource('awards', AwardController::class)->except(['show']);
    Route::resource('innovations', InnovationController::class)->except(['show']);
    Route::resource('integrity-zones', IntegrityZoneController::class)->except(['show']);
  });
  ```
  Controllers:
  - `app/Http/Controllers/Admin/AwardController.php`
  - `app/Http/Controllers/Admin/InnovationController.php`
  - `app/Http/Controllers/Admin/IntegrityZoneController.php`
  Form requests: `app/Http/Requests/Admin/AwardRequest.php` (+ Innovation, IntegrityZone) with rules: title required, link nullable|url or path rule same as hero_cta_link relative-or-https, image_path safe path rule, sort_order integer min 0.
  Policies: optional — if using middleware permission only, authorize via middleware (consistent with widgets). **Do not invent** `awards.viewAny`; use `admin.access-appearance`.
  Pages (Inertia, follow categories/galleries patterns):
  - `resources/js/pages/admin/awards/{index,form}.tsx`
  - `resources/js/pages/admin/innovations/{index,form}.tsx`
  - `resources/js/pages/admin/integrity-zones/{index,form}.tsx`
  Sidebar: add 3 NavItems in `resources/js/components/admin/sidebar-nav-config.ts` group `appearance`, permission `admin.access-appearance`, icons Trophy/Lightbulb/Shield.
  Wayfinder: regenerate after routes.
  Tests RED→GREEN:
  - `tests/Feature/Admin/AwardCrudTest.php`
  - `tests/Feature/Admin/InnovationCrudTest.php`
  - `tests/Feature/Admin/IntegrityZoneCrudTest.php`
  Each: guest 403/redirect; user without permission 403; admin can index/store/update/delete.
  Parallelization: Wave 1 | Blocked by: 7 | Blocks: —
  References: `routes/admin.php:64-74`; `resources/js/components/admin/sidebar-nav-config.ts:110-124`; `app/Http/Controllers/Admin/GalleryController.php` (pattern)
  Acceptance criteria:
    - 3 CRUD test files hijau.
    - `php artisan route:list --path=admin/awards` shows routes.
  QA scenarios: happy = admin CRUD; failure = 403 without permission. Evidence `.omo/evidence/homepage-pengadilan-agama-penajam/task-08-crud.txt`
  Commit: Y | feat(admin): awards innovations integrity-zones CRUD

- [x] 9. HomeController: assemble section props (TDD)
  What to do / Must NOT do:
  RED: Homepage props test asserts keys + types.
  GREEN: Pass:
  ```
  stats: {
    perkaraMasuk: (int) $site->stats_perkara_masuk,
    perkaraPutus: (int) $site->stats_perkara_putus,
    sidangHariIni: (int) $site->stats_sidang_hari_ini,
    kunjunganWebsite: (int) $site->stats_kunjungan,
  },
  awards: Award::query()->orderBy('sort_order')->orderBy('id')->get([...mapped]),
  innovations: ...,
  integrityZones: ...,
  latestPosts: existing,
  announcements: query PostTranslation where type slug pengumuman limit 5 — empty [] if CT missing,
  panggilanSidang: same for panggilan-sidang,
  ```
  Map posts with id, title, url, excerpt?, published_at?, featured? when cheap.
  Parallelization: Wave 1 | Blocked by: 3, 5, 6, 7 | Blocks: 14
  References: `app/Http/Controllers/Public/HomeController.php:1-82`
  Acceptance criteria:
    - Inertia `/` has all keys; missing CT → [].
    - Test covers missing CT path.
  QA scenarios: happy = seeded non-empty; failure = missing CT still 200. Evidence `.omo/evidence/homepage-pengadilan-agama-penajam/task-09-props.txt`
  Commit: Y | feat(home): pass homepage section props from controller

- [x] 10. Extend public Hero + PublicRegion types (single owner of hero.tsx)
  What to do / Must NOT do:
  Update `PublicRegion['hero']` and `Hero` props:
  `enabled, mediaType?: 'image'|'video', image?: string, heading?, subheading?, ctaText?, ctaLink?`
  Render: if mediaType===video && image → `<video src muted playsInline autoPlay loop className=...>` else if image → img. Overlay gradient always. Badge text "Berpredikat Informatif". Single CTA button. Social icons: read from layout `props.footer.social_links` inside PublicLayout next to Hero OR pass social into Hero from layout — **prefer layout wraps Hero and passes social_links**. Empty media → solid gradient, no broken media. `motion-reduce:animate-none` on decorative motion. **Do not** create `home/hero-banner.tsx`. **Do not** render second hero in home.tsx.
  Parallelization: Wave 2 | Blocked by: 1, 5 | Blocks: 14
  References: `resources/js/components/public/hero.tsx:1-52`; `resources/js/layouts/public-layout.tsx:56-64,156`
  Acceptance criteria:
    - types:check OK; DOM one `[aria-label=Hero]` on `/`.
    - video settings render video element.
  QA scenarios: happy = image+video modes; failure = null path no crash. Evidence `.omo/evidence/homepage-pengadilan-agama-penajam/task-10-hero.png`
  Commit: Y | feat(home): extend Hero for video mediaType and badge

- [x] 11. QuickAccess bento + ServiceMarquee
  What to do / Must NOT do:
  `resources/js/components/public/home/quick-access.tsx` — 6 items (Jadwal Sidang, Info Perkara, E-Court, Pengaduan, Biaya Perkara, Validasi Akta Cerai) with lucide icons; links configurable constants file `resources/js/components/public/home/quick-access-items.ts` (external https get noopener). Use magicui BentoGrid/BentoCard if fits, else CSS grid matching bento look with accent colors.
  `resources/js/components/public/home/service-marquee.tsx` — Marquee pauseOnHover with service labels; `motion-reduce:animate-none` / disable animation under reduced motion.
  Parallelization: Wave 2 | Blocked by: 1, 2 | Blocks: 14
  References: magicui marquee/bento after task 2
  Acceptance criteria:
    - 6 quick cards; marquee pause on hover (computed style or class group-hover pause).
  QA scenarios: browser hover marquee. Evidence `.omo/evidence/homepage-pengadilan-agama-penajam/task-11-quick-marquee.png`
  Commit: Y | feat(home): quick access and service marquee sections

- [x] 12. AwardsShowcase + IntegrityZones + Innovations sections
  What to do / Must NOT do:
  Components under `resources/js/components/public/home/`:
  - `awards-showcase.tsx`
  - `integrity-zones.tsx` (grid + Dialog preview keyboard-accessible)
  - `innovations.tsx` (map icon string → lucide icon with fallback `Sparkles`)
  Empty arrays → muted empty-state text, no crash. External links relnoopener.
  Parallelization: Wave 2 | Blocked by: 1, 7 | Blocks: 14
  References: `resources/js/components/ui/card.tsx`; `resources/js/components/ui/dialog.tsx`
  Acceptance criteria:
    - Renders seeded items; dialog open/close Escape works.
  QA scenarios: keyboard dialog. Evidence `.omo/evidence/homepage-pengadilan-agama-penajam/task-12-showcase.png`
  Commit: Y | feat(home): awards integrity zones innovations sections

- [x] 13. NewsSection tabs + StatsCounter + Tabs primitive
  What to do / Must NOT do:
  If missing: `npx shadcn@latest add tabs --yes` (adds `@radix-ui/react-tabs`) → `resources/js/components/ui/tabs.tsx`.
  `news-section.tsx`: **always show 3 tabs** Berita | Pengumuman | Panggilan Sidang; empty tab shows empty-state message (do NOT hide tabs). Cards reuse post-archive visual patterns.
  `stats-counter.tsx`: 4 NumberTicker values from stats props; labels ID; reduced-motion shows static number.
  Parallelization: Wave 2 | Blocked by: 1, 2 | Blocks: 14
  References: `resources/js/pages/public/post-archive.tsx:100-169`
  Acceptance criteria:
    - Tab switch updates panel; empty message visible when [].
    - Stats show integers.
  QA scenarios: click tab Pengumuman. Evidence `.omo/evidence/homepage-pengadilan-agama-penajam/task-13-news-stats.png`
  Commit: Y | feat(home): news tabs and stats counter

- [x] 14. Integrate public/home.tsx (no double hero)
  What to do / Must NOT do:
  Replace skeleton with ordered sections inside PublicLayout children:
  QuickAccess → ServiceMarquee → AwardsShowcase → NewsSection → StatsCounter → IntegrityZones → Innovations.
  Hero only via layout region. Update HomeProps types. Remove plain latestPosts list OR fold latestPosts into News Berita tab data (prefer: Berita tab uses latestPosts if type berita, else latestPosts as berita source — **lock:** `latestPosts` feeds Berita tab; announcements/panggilanSidang feed other tabs).
  Parallelization: Wave 2 | Blocked by: 9–13 | Blocks: 15
  References: `resources/js/pages/public/home.tsx:1-33`
  Acceptance criteria:
    - types:check + build OK.
    - Document query: exactly one hero; seven body sections present.
  QA scenarios: screenshot full page. Evidence `.omo/evidence/homepage-pengadilan-agama-penajam/task-14-integrate.png`
  Commit: Y | feat(home): compose homepage sections

- [x] 15. Browser QA agent + a11y behavior evidence
  What to do / Must NOT do:
  Agent browser on `/`:
  1. Screenshot desktop + mobile
  2. Click tab Pengumuman
  3. Hover marquee → animation-play-state paused (or equivalent)
  4. Open integrity dialog via keyboard, close Escape
  5. Emulate prefers-reduced-motion → counters/marquee not free-running
  6. Confirm skip link + single h1 strategy (hero heading is h1 if enabled)
  Store evidence under `.omo/evidence/homepage-pengadilan-agama-penajam/final/`.
  Run `php artisan test --compact` full or Home/Admin filters + pint dirty.
  Parallelization: Wave 2 | Blocked by: 14 | Blocks: —
  References: Task 13–14 outputs; PublicLayout skip link
  Acceptance criteria:
    - Evidence files exist; full relevant tests green; pint clean.
  QA scenarios: full checklist above. Evidence `.omo/evidence/homepage-pengadilan-agama-penajam/task-15-final-qa.txt`
  Commit: Y | test(home): browser qa and a11y evidence for homepage

## Final verification wave

> Parallel after ALL todos. ALL must APPROVE. Wait for user okay before complete.
- [x] F1. Plan compliance audit
- [x] F2. Code quality review
- [x] F3. Agent browser QA (not human-only) + evidence paths
- [x] F4. Scope fidelity (no IKM/PPID creep; no double hero; no new permissions)

## Commit strategy

1. Conventional commits per task (`feat`, `chore`, `test`).
2. Backend: RED commit optional / GREEN commit required after tests pass.
3. Before push: `vendor/bin/pint --dirty --format agent`, `npm run types:check`, `php artisan test --compact` (filtered then broader).
4. Worktree/branch isolation via project worktree skill when executing.

## Success criteria

- [ ] `/` shows 8 sections total (1 hero + 7 body) with theme accents.
- [ ] Hero image/video + fields editable in `/admin/settings` with safe URL/path validation.
- [ ] Homepage hero does not appear on post/archive pages.
- [ ] Awards/Innovations/Integrity Zones CRUD under `admin.access-appearance`.
- [ ] MagicUI marquee/bento/ticker work; reduced-motion respected.
- [ ] Pest + types + build green; browser evidence saved.
