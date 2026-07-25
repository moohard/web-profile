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

## Yang sudah dikerjakan (2026-06-25)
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

## Backlog
- P1: Terapkan bahasa visual baru ke halaman dalam (berita, profil, kontak) agar konsisten dengan homepage.
- P1: Header/topbar/footer belum disentuh — masih gaya lama (ticker terpotong di kanan).
- P2: Section berita butuh minimal 6 konten agar layout editorial optimal; pertimbangkan gambar unggulan pada post.
- P2: Zona Integritas & penghargaan tanpa gambar → tampil placeholder motif; unggah gambar via admin.
- P2: Code-splitting bundle homepage (>500 kB).
