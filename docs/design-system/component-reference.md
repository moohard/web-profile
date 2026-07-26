# Design System Reference — Papenajam CMS

Referensi komponen untuk `MARKUP_CONFORM` (AI menyesuaikan HTML admin ke design system ini). Ditambah saat komponen baru dibuat.

Tema: institusional hijau/gold/orange. Judul selalu `font-display` (Newsreader/serif); body `font-sans` (Plus Jakarta Sans). Jangan pakai warna generik (slate/gray/blue) — pakai token brand di bawah.

## Token inti

- Latar netral: `bg-[var(--paper)]` (krem pucat) atau `bg-[var(--secondary)]` (putih ber-tint hijau) untuk section terang; `bg-[var(--brand-forest-deep)]` / `bg-[var(--brand-forest-ink)]` untuk section gelap.
- Aksen: `var(--color-accent-gold)` (sorotan, CTA, angka), `var(--color-accent-orange)` (aksen sekunder).
- Garis pemisah lembut: kelas `.rule-gold` (gradient tipis, bukan border kaku), `.underline-gold` (sorot kata dalam judul).
- Motif ornamen: `.motif-geometric` (putih, untuk latar gelap) / `.motif-geometric-gold` (untuk latar terang), selalu `opacity-[0.05]` – `opacity-[0.12]` dan `aria-hidden`.
- Hairline: `border-[var(--hairline)]`.
- Radius kartu: `rounded-[1.25rem]` (kartu besar) atau `rounded-2xl` (kartu kecil/empty state).

## Hero

```html
<section class="relative isolate overflow-hidden bg-[var(--brand-forest-ink)] text-white">
    <div aria-hidden class="motif-geometric pointer-events-none absolute inset-0 -z-10 opacity-[0.06]"></div>
    <div class="mx-auto w-full max-w-7xl px-5 py-11 sm:px-8 lg:px-10">
        <span aria-hidden class="rule-gold block h-px w-10 rounded-full"></span>
        <h1 class="mt-4 font-display text-3xl font-semibold tracking-[-0.01em] text-balance sm:text-4xl">Judul Hero</h1>
        <p class="mt-3 max-w-2xl text-sm leading-relaxed text-white/70 md:text-base">Subjudul</p>
        <a href="#" class="mt-6 inline-flex min-h-12 items-center gap-2.5 rounded-full bg-[var(--color-accent-gold)] px-6 text-sm font-bold text-[var(--color-accent-gold-foreground)]">CTA</a>
    </div>
</section>
```

## Page header (halaman dalam)

Gunakan komponen `<PageHeader />` (`resources/js/components/public/page-header.tsx`) — jangan tulis ulang markup eyebrow/H1 secara manual. Setara HTML-nya:

```html
<header class="max-w-3xl">
    <p class="flex items-center gap-3 text-[0.7rem] font-bold tracking-[0.22em] text-[var(--color-accent-gold)] uppercase">
        <span aria-hidden class="rule-gold h-px w-8 shrink-0 rounded-full"></span>
        Eyebrow
    </p>
    <h1 class="mt-4 font-display text-4xl leading-[1.05] font-semibold tracking-[-0.02em] text-balance sm:text-5xl">Judul Halaman</h1>
    <p class="mt-3 text-sm text-muted-foreground">Subjudul opsional</p>
</header>
```

## Section (band homepage)

Gunakan komponen `<Section tone="paper|white|forest" space="sm|md|lg" motif />` (`resources/js/components/public/home/section.tsx`). Jangan pakai `bg-slate-*`/`bg-gray-*`. Setara HTML:

```html
<section class="relative isolate overflow-hidden bg-[var(--paper)] py-16 md:py-24">
    <div class="mx-auto w-full max-w-7xl px-5 sm:px-8 lg:px-10">
        <h2 class="font-display text-[1.75rem] font-semibold tracking-[-0.01em] md:text-[2.5rem]">Judul Section</h2>
        <!-- content -->
    </div>
</section>
```

## Card

```html
<article class="rounded-[1.25rem] border border-[var(--hairline)] bg-card p-6 transition-all duration-500 hover:-translate-y-1 hover:border-[var(--brand-forest)]/30 hover:shadow-[0_26px_54px_-34px_rgba(16,40,24,0.4)]">
    <h3 class="font-display text-lg font-semibold text-foreground">Judul Card</h3>
    <p class="mt-2 text-sm text-muted-foreground">Deskripsi</p>
</article>
```

## Button

```html
<!-- Primer (gold) -->
<a href="#" class="inline-flex min-h-12 items-center gap-2 rounded-full bg-[var(--color-accent-gold)] px-6 text-sm font-bold text-[var(--color-accent-gold-foreground)] transition-all duration-300 hover:-translate-y-0.5">Label</a>

<!-- Sekunder (outline hijau) -->
<a href="#" class="inline-flex min-h-12 items-center gap-2 rounded-full border border-[var(--brand-forest)]/30 px-6 text-sm font-semibold text-[var(--brand-forest)] transition-colors hover:bg-[var(--brand-forest)]/8">Label</a>
```

## Grid (3 kolom)

```html
<div class="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
    <article>...</article>
    <article>...</article>
    <article>...</article>
</div>
```

## Empty state

Gunakan komponen `<EmptyState icon={...} title="…" description="…" tone="light|dark" />` (`resources/js/components/public/empty-state.tsx`) untuk semua kondisi data kosong — jangan pakai teks abu-abu polos tanpa bingkai.

## Animasi masuk

Bungkus konten yang muncul saat scroll dengan `<Reveal direction="up|left|right|scale" delay={0..0.3} />` (`resources/js/components/public/reveal.tsx`). Variasikan `direction` antar section yang berdampingan agar ritme scroll tidak monoton; hormati `prefers-reduced-motion` (sudah ditangani otomatis oleh komponen).
