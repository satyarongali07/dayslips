# Dayslip — Design System & Figma Integration Rules

This document defines the design tokens, component architecture, asset pipeline, styling rules, and folder structure of **Dayslip** (`C:\Users\satya\Desktop\projects\dayslips`) for consistent UI engineering and Figma MCP integration.

---

## 1. Token Definitions

All visual tokens live in two canonical locations:

- **CSS Custom Properties (`:root` & `@theme inline`)**: `src/app/globals.css`
- **Typed JS/TS Palette, Themes & Font Registry**: `src/lib/palette.ts`

### Core Surface, Ink & Stationery Tokens (`src/app/globals.css`)

```css
:root {
  /* Warm Analog Linen Desk Mat & Ink */
  --desk-mat: #F5EFE6;
  --desk-dot: #DFD5C5;
  --ink: #231F20;
  --ink-secondary: #6E655E;
  --primary: #A64420;
  --terracotta: #C85A32;
  --surface-container: #FFFDF8;
  --surface-container-low: #EFE7DA;
  --outline: #C9BFAE;
  --outline-variant: #DFD5C5;
  --error: #B3261E;

  /* Pastel Sticky Notes & Adhesive Strips */
  --note-butter: #FFF3B0;       --note-butter-strip: #F6E284;
  --note-rose: #FBDCE2;         --note-rose-strip: #F5C3CE;
  --note-matcha: #D8EFE0;       --note-matcha-strip: #BAE1C8;
  --note-sky: #D8EAF8;          --note-sky-strip: #B9D9F2;
  --note-apricot: #FCE2CE;      --note-apricot-strip: #F6CAA9;

  /* Risograph Pixel Ink Swatches */
  --riso-terracotta: #E05A47;
  --riso-matcha: #2E9E6B;
  --riso-marigold: #F2B830;
  --riso-cerulean: #3A6EA5;
  --riso-plum: #8C4A7E;
  --riso-charcoal: #2D2A2E;

  /* Motion Curves */
  --ease-out: cubic-bezier(0.23, 1, 0.32, 1);
  --ease-in-out: cubic-bezier(0.77, 0, 0.175, 1);
  --ease-stamp: cubic-bezier(0.2, 0, 0, 1);
}
```

### Runtime Handwriting Font Switching (`src/app/globals.css` + `src/app/journals/layout.tsx`)

The authenticated shell sets `data-hand-font="<id>"` (`amatic_pompiere` | `pompiere` | `calligraffitti` | `caveat`), overriding `--font-hand-heading` and `--font-hand-body` without re-rendering styles.

### Widget & Receipt Themes (`src/lib/palette.ts`)

`WIDGET_THEMES` defines 8 themes shared by both browser previews (`ReceiptCard.tsx`) and server-side PNG generation (`src/lib/og-renderer.tsx`): `sticky_yellow`, `sticky_pink`, `sticky_mint`, `sticky_sky`, `library_card`, `pastel_pixels`, `midnight`, and `thermal_bw`.

---

## 2. Component Library

UI components live in `src/components/` using React 19 functional components (Client Components marked `"use client"`, Server Components by default in `src/app/`):

| Component | Responsibility |
| :--- | :--- |
| `src/components/MotionPrimitives.tsx` | `DeskMotionProvider` (`<MotionConfig reducedMotion="user">`), `PaperReveal`, `ReceiptFeed` (`AnimatePresence`), `PageTransition`, and `DayslipMark` logo. |
| `src/components/LandingInteractive.tsx` | Animated 12×31 hero flat-lay grid, interactive 4-step walkthrough, and 7-day streak/receipt preview. |
| `src/components/AuthForm.tsx` | Server-Action email/password login & signup sticky note with live 5-rule password checklist (`maxLength={72}`). |
| `src/components/JournalsNav.tsx` | Baseline-attached pastel sticky index tabs (`lg:+`) and 4-column mobile/tablet tab bar (`< lg`). |
| `src/components/JournalsDashboard.tsx` | 8/4 asymmetric Desk workspace: Butter Yellow Streak note, Rose Quick Check-In note, Ruled Year-in-Squares board, live right-rail Thermal Receipt, and accessible `role="dialog"` modals. |
| `src/components/ReceiptCard.tsx` | `DailySlipCard`, `PeriodReceiptCard`, and `BarcodeStrip` shared across Receipt Studio and Public Share. |
| `src/components/ReceiptsStudio.tsx` | Daily vs. Summary Receipt studio, 8-theme picker, inline journal saving, digital/384px PNG export, and `MorningSlips\inbox` push. |
| `src/components/WidgetsStudio.tsx` | Widget CRUD, accessible selector buttons, Card/Windows/Phone preview frames, and platform setup snippets. |
| `src/components/SettingsForm.tsx` | Live `[data-hand-font]` preview picker, profile/city/slip-title/sound preferences. |

---

## 3. Frameworks & Libraries

- **Framework & Bundler**: Next.js `16.5.2` (App Router + Turbopack), React `19.3.1`, TypeScript `5`.
- **Styling**: Tailwind CSS `4.3.3` (`@tailwindcss/turbopack`).
- **Animation**: `motion` (`motion/react` v15) + CSS `@keyframes` for lightweight micro-interactions.
- **Database & Auth**: Node 24 built-in `node:sqlite` (`DatabaseSync`, WAL mode) abstracted in `src/lib/db.ts` (all rows normalized via `toPlain()` for RSC serialization), `bcryptjs`, `jose`, `zod`.
- **Image / Thermal Rendering**: `next/og` (`ImageResponse`) + pure-JS `pngjs` 1-bit monochrome thresholding (`< 150` luminance → `#000000`, else `#FFFFFF`, `384 px` width).
- **Testing**: Vitest `3.2.4` (`npm test`) and ESLint (`npm run lint`).

---

## 4. Asset Management

- **Google Fonts (`src/app/layout.tsx`)**: Loaded via `next/font/google` (`Fraunces`, `DM_Sans`, `Amatic_SC`, `Pompiere`, `Calligraffitti`, `Caveat`) with CSS variable injection on `<html>`.
- **Self-Hosted Typewriter Fonts (`public/fonts/`)**: `SpecialElite.woff`, `CourierPrime-Regular.woff`, `CourierPrime-Bold.woff` (plus Apache 2.0 / SIL OFL 1.1 license files). Referenced both via `@font-face` in `globals.css` and `fs.readFileSync()` inside `src/lib/og-renderer.tsx`.
- **App Icon & PWA**: `src/app/icon.svg` and `src/app/manifest.ts`.
- **Dynamic Widget Images**: Generated on demand at `/w/[token].png` (`export const runtime = "nodejs"`, `Cache-Control: no-store`).

---

## 5. Icon System

- **Library**: `lucide-react` exclusively for UI chrome (zero raw emoji in nav/buttons/controls).
- **Conventions**:
  - Always include `aria-hidden="true"` on decorative icons inside labelled buttons/links.
  - Standard sizes: `w-3.5 h-3.5` (compact buttons/badges), `w-4 h-4` (nav tabs/actions), `w-5 h-5` (card headers).

---

## 6. Styling Approach

- **Tailwind CSS v4 Layers (`src/app/globals.css`)**:
  - `@import "tailwindcss";`
  - Custom component classes (`.sticky-note-card`, `.desk-btn-primary`, `.desk-btn-secondary`, `.index-tab`, `.stamp-press`, `.pixel-cell-btn`) live inside `@layer components` so Tailwind v4 utility classes (such as `rounded-[6px]`) always win when overriding defaults.
- **Tactile Paper Primitives**:
  - `.ruled-lines`: faint `28px` horizontal notebook rules.
  - `.washi-tape-strip` / `.washi-tape-sage`: translucent masking-tape pins.
  - `.receipt-edge-bottom`: serrated thermal paper zig-zag edge.
- **Accessibility & Motion**:
  - Composite-only transforms/opacity (`transform`, `opacity`).
  - `@media (prefers-reduced-motion: reduce)` neutralizes tilts, float loops, and transitions; `<MotionConfig reducedMotion="user">` guards all `motion/react` components.
- **Responsive Breakpoints**: Mobile `375px` (single column, flat tilts), Tablet `768px` (4-column sticky tab bar), Desktop `1024px+` (`lg:` baseline-attached index tabs & 8/4 split desk).

---

## 7. Project Structure

```text
dayslip/
├── public/fonts/                 # SpecialElite.woff, CourierPrime-*.woff + licenses
├── desktop-widget/               # Pure Windows .NET WPF floating widget (.ps1) + startup installer
├── thermal-kit/windows/          # Optional 57mm Bluetooth catprinter watcher (watch.py, install.ps1)
├── src/
│   ├── app/
│   │   ├── (auth)/               # /login, /signup, Server Actions (actions.ts)
│   │   ├── api/                  # /api/receipt/render, /api/widget-script/[token]
│   │   ├── journals/             # Protected workspace: /journals, /receipts, /widgets, /settings + actions.ts
│   │   ├── share/[slug]/         # Read-only public grid & yearly receipt view
│   │   ├── w/[token]/            # Live Widget Render API (.png, ?thermal=1, .json)
│   │   ├── globals.css           # Design tokens, @layer components, paper textures
│   │   ├── layout.tsx            # Fonts + DeskMotionProvider
│   │   └── page.tsx              # Analog Desk Flat-Lay Landing Page
│   ├── components/               # Reusable interactive client components
│   ├── lib/                      # db.ts, auth.ts, palette.ts, gamification.ts, receipt.ts, og-renderer.tsx, thermal.ts, quotes.ts, weather.ts, sound.ts
│   │   └── __tests__/            # Vitest unit & DB/auth integration tests
│   └── types/                    # node-sqlite.d.ts ambient types
└── CLAUDE.md                     # This design system reference
```
