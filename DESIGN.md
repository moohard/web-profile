---
name: Pengadilan Agama Penajam
description: Modern Indonesian judicial public portal and court services design system
colors:
  primary: "#1c5d3a"
  primary-foreground: "#fbfcfb"
  secondary: "#f2f7f3"
  secondary-foreground: "#17482d"
  accent-green: "#1c5d3a"
  accent-green-foreground: "#fbfcfb"
  accent-gold: "#d4a017"
  accent-gold-foreground: "#2c2002"
  accent-orange: "#e67324"
  accent-orange-foreground: "#331300"
  brand-forest: "#194a2f"
  brand-forest-deep: "#11301e"
  brand-forest-ink: "#0a1f14"
  neutral-bg: "#fafbf9"
  neutral-fg: "#202823"
  card-bg: "#ffffff"
  muted-bg: "#f3f5f3"
  muted-fg: "#657268"
  border-subtle: "#e2e6e3"
  destructive: "#dc2626"
typography:
  display:
    fontFamily: "Newsreader, Iowan Old Style, Georgia, serif"
    fontSize: "clamp(2rem, 5vw, 3.25rem)"
    fontWeight: 600
    lineHeight: 1.15
    letterSpacing: "-0.01em"
  headline:
    fontFamily: "Newsreader, Iowan Old Style, Georgia, serif"
    fontSize: "clamp(1.5rem, 3.5vw, 2.25rem)"
    fontWeight: 600
    lineHeight: 1.2
    letterSpacing: "-0.01em"
  title:
    fontFamily: "Plus Jakarta Sans, Instrument Sans, system-ui, sans-serif"
    fontSize: "1.25rem"
    fontWeight: 600
    lineHeight: 1.35
    letterSpacing: "-0.005em"
  body:
    fontFamily: "Plus Jakarta Sans, Instrument Sans, system-ui, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.6
    letterSpacing: "normal"
  label:
    fontFamily: "Plus Jakarta Sans, Instrument Sans, system-ui, sans-serif"
    fontSize: "0.75rem"
    fontWeight: 600
    lineHeight: 1.4
    letterSpacing: "0.05em"
rounded:
  sm: "6px"
  md: "8px"
  lg: "10px"
  xl: "12px"
  full: "9999px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "16px"
  lg: "24px"
  xl: "32px"
  2xl: "48px"
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.primary-foreground}"
    rounded: "{rounded.md}"
    padding: "8px 16px"
  button-primary-hover:
    backgroundColor: "{colors.brand-forest}"
  button-outline:
    backgroundColor: "transparent"
    textColor: "{colors.neutral-fg}"
    rounded: "{rounded.md}"
    padding: "8px 16px"
  button-secondary:
    backgroundColor: "{colors.secondary}"
    textColor: "{colors.secondary-foreground}"
    rounded: "{rounded.md}"
    padding: "8px 16px"
  card:
    backgroundColor: "{colors.card-bg}"
    textColor: "{colors.neutral-fg}"
    rounded: "{rounded.xl}"
    padding: "24px"
---

# Design System: Pengadilan Agama Penajam

## Overview

**Creative North Star: "The Dignified Chamber" (Balai Keadilan Bermartabat & Terbuka)**

The Pengadilan Agama Penajam visual system balances solemn judicial authority with modern public accessibility and digital transparency. Grounded in Mahkamah Agung's institutional green and gold heritage, the system exudes trust, procedural clarity, and civic dignity while maintaining swift usability for everyday citizens seeking justice and public legal services.

Typography combines an authoritative serif display face (`Newsreader`) for official headings and courtroom-grade notices with a crisp, geometric sans-serif (`Plus Jakarta Sans`) for interfaces, forms, and service cards. Interfaces are crisp, high-contrast, and light-flooded by default, featuring rich deep-forest accents, hairline structure, and subtle warm gold highlights.

**Key Characteristics:**
- **Judicial Green & Regal Gold:** Institutional presence anchored by deep Islamic/Judicial emerald greens (`--color-primary`, `--brand-forest`) accented with warm brass/gold (`--accent-gold`).
- **Editorial Elegance meets Civic Utility:** Dignified serif headings grounded with gold underline bars, complemented by scannable, human-centered UI cards.
- **Accessibility by Mandate:** High-contrast ratios (WCAG AA/AAA compliant), dedicated High Contrast (`html.hc`) tokens, and scalable type.

## Colors

The palette draws upon official Indonesian judicial heraldry: deep institutional greens, crisp warm paper tones, and refined gold and orange signals for status and highlights.

### Primary
- **Judicial Forest Green** (`#1c5d3a` / `oklch(0.38 0.12 142)`): Official institutional identity color for main CTAs, active states, key banners, and core navigation landmarks.
- **Deep Forest & Ink** (`#194a2f`, `#11301e` / `oklch(0.32 0.09 148)`): Used on dark institutional bands, headers, and solemn hero surfaces.

### Secondary
- **Soft Jade Neutral** (`#f2f7f3` / `oklch(0.96 0.015 145)`): Soft tinted backgrounds for cards, quick access buttons, and secondary badges.

### Tertiary
- **Mahkamah Gold** (`#d4a017` / `oklch(0.82 0.12 82)`): Decorative accent bars under major headings, award badges, and active civic indicators.
- **Public Alert Orange** (`#e67324` / `oklch(0.72 0.15 50)`): Summons alerts (*panggilan ghaib*), critical notices, and queue highlights.

### Neutral
- **Off-White Paper** (`#fafbf9` / `oklch(0.985 0.005 145)`): Gentle, non-fatiguing backdrop for public reading.
- **Pure Card Surface** (`#ffffff` / `oklch(1 0 0)`): Card and modal backgrounds.
- **Administrative Slate/Ink** (`#202823` / `oklch(0.2 0.02 145)`): Primary high-legibility body text.
- **Muted Sage Grey** (`#657268` / `oklch(0.45 0.02 145)`): Secondary metadata, dates, and subtle borders.

### Named Rules
**The Gold Accent Restraint Rule.** Gold (`--accent-gold`) is strictly reserved for decorative heading underlines, badges, rating stars, and verified honors. It must never replace primary action buttons.

## Typography

**Display Font:** Newsreader (with Iowan Old Style, Georgia, serif fallback)
**Body Font:** Plus Jakarta Sans (with Instrument Sans, system-ui fallback)
**Label/Mono Font:** Plus Jakarta Sans / ui-monospace

**Character:** A deliberate synthesis of judicial solemnity (editorial serif display) and contemporary digital civic clarity (clean sans-serif).

### Hierarchy
- **Display** (SemiBold / 600, `clamp(2rem, 5vw, 3.25rem)`, 1.15 line-height): Hero titles, landmark page banners.
- **Headline** (SemiBold / 600, `clamp(1.5rem, 3.5vw, 2.25rem)`, 1.2 line-height): Section titles (`h2`) with signature gold underline accent.
- **Title** (SemiBold / 600, `1.25rem` / 20px, 1.35 line-height): Card headers, service items, dialog titles.
- **Body** (Regular / 400, `1rem` / 16px, 1.6 line-height): Public reading passages, legal summaries, general content (optimal reading width 65–75ch).
- **Label** (SemiBold / 600, `0.75rem` / 12px, 0.05em letter-spacing, uppercase): Eyebrows, category tags, table column headers.

### Named Rules
**The Editorial Title Rule.** All primary section titles (`h1`, `h2`) use serif display typography (`--font-display`). Subordinate UI elements (buttons, tables, inputs, chips) strictly use sans-serif.

## Layout

- **Container Max-Width:** 1280px (`max-w-7xl`) for standard public page shells, with responsive gutters of 16px (`px-4`) on mobile, 24px (`sm:px-6`), and 32px (`lg:px-8`) on desktop.
- **Grid Strategy:** 12-column responsive layout with 16px/24px gutters for portals, case stat counters, news grids, and service cards.
- **Density:** Spacious, breathing rhythm in public information sections; disciplined, compact density in admin tables and case tracking modules.

## Elevation & Depth

Surfaces rely on subtle tonal layering, hairline borders, and soft diffuse shadows. Elevated components rise subtly on interaction.

### Shadow Vocabulary
- **Subtle Surface** (`box-shadow: 0 1px 2px 0 rgb(0 0 0 / 0.05)` / `shadow-xs`): Default state for buttons and clean inputs.
- **Card Rest** (`box-shadow: 0 1px 3px 0 rgb(0 0 0 / 0.1), 0 1px 2px -1px rgb(0 0 0 / 0.1)` / `shadow-sm`): Content containers and feature panels.
- **Interactive Lift** (`box-shadow: 0 10px 15px -3px rgb(0 0 0 / 0.1), 0 4px 6px -4px rgb(0 0 0 / 0.1)` / `shadow-md`): Hover state on service cards and action tiles.

### Named Rules
**The Crisp Boundary Rule.** Shadow is never used without a supporting hairline border (`border border-border/80` or `border-subtle`).

## Shapes

- **Radius Scale:** Base radius is 10px (`--radius: 0.625rem`). Small elements (badges, buttons, inputs) use 6–8px (`rounded-md`); cards and containers use 12px (`rounded-xl` / `rounded-2xl`).
- **Signature Geometry:** Rounded rectangles with crisp hairlines; heading underlines use pill/capsule bars (`rounded-full`).

## Components

### Buttons
- **Shape:** Medium rounded corners (`rounded-md` / 8px).
- **Primary:** Forest green background (`bg-primary`), crisp white text, 8px 16px padding, subtle elevation. Hover transitions to deeper green with focus ring glow.
- **Secondary / Ghost:** Soft jade background or transparent outline with subtle borders.

### Cards / Containers
- **Corner Style:** Rounded-xl (12px).
- **Background:** Crisp pure white (`bg-card`), framed with subtle neutral border (`border-border`).
- **Internal Padding:** 24px (`p-6`).

### Inputs / Fields
- **Style:** Height 36px (`h-9`), rounded-md (8px), subtle border (`border-input`), light background.
- **Focus:** 3px ring in primary institutional green (`ring-ring/50`) with immediate border color sync.

### Navigation
- **Style:** Sticky site header with top bar announcements, prominent institutional logo & crest, bilingual switcher (`ID / EN`), accessibility controls, and clear hierarchical dropdown menus.

## Do's and Don'ts

### Do:
- **Do** maintain high text contrast against green/dark surfaces (minimum 4.5:1 for body copy).
- **Do** preserve the gold accent bar under primary section headings.
- **Do** ensure every interactive legal service tile includes clear focus indicators for keyboard navigation.
- **Do** support both Indonesian and English content cleanly without layout distortion.

### Don't:
- **Don't** use overly decorative or illegible script fonts in official court notices or schedules.
- **Don't** create stark pure black (`#000000`) surfaces in place of tinted judicial forest/ink tones.
- **Don't** remove accessibility features (text resizers, high-contrast mode, screen reader labels).
