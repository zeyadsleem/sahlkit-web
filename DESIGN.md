---
name: "Mawid — موعد Design System"
description: "Warm, trustworthy Arabic-first RTL SaaS design system for Mawid (موعد) smart booking and AI CRM in Egypt & MENA."
---

## Overview

**Mawid — موعد** is an Arabic-first (`dir="rtl"`) smart booking, AI receptionist, and WhatsApp CRM platform built for clinics, salons, and local service businesses across Egypt and MENA. The design language balances **Warm Editorial Hospitality** with **Clinical & Operational Clarity**: generous warm ivory surfaces (`#FAF7F0`), authoritative deep teal-green (`#0B6B57` / `#07473A`), and selective gold-amber highlights (`#E3A008` / `#F2C14E`) paired with soft mint tints.

- **Brand Personality:** Trustworthy, warm, effortless, and locally grounded (Egyptian/MENA service culture).
- **Directionality:** RTL-first (`dir="rtl"` on `<html>`) with logical CSS properties (`ms-*`, `me-*`, `ps-*`, `pe-*`, `text-start`) so every layout mirrors cleanly to English LTR.
- **Iconography:** Material Symbols Outlined (`material-symbols-outlined`) at uniform 20px–24px weight, paired with a custom calendar-check brand mark.

## Colors

The palette anchors on a warm ivory canvas (`#FAF7F0`) instead of sterile clinical white, paired with deep teal-green (`#0B6B57` / `#07473A`) for primary actions and trust signals, soft mint tints (`#E8F3ED`) for calm grouping, and gold/amber (`#E3A008` / `#F2C14E`) strictly for high-value highlights, ratings, and conversion accents.

- **Brand Tokens (Mode-Agnostic):** `brand-ivory`, `brand-teal`, `brand-teal-deep`, `brand-gold`, `brand-gold-soft`, `brand-mint-soft`, `success`, `warning`, `info`.
- **Semantic Roles (`light:` and `dark:`):** Full contrast-compliant Material 3 surface hierarchy (`surface`, `surface-container-low`, `surface-container`, `surface-container-high`, `surface-container-lowest`) and `on-*` pairs.

```yaml
colors:
  brand-ivory: "#FAF7F0"
  brand-teal: "#0B6B57"
  brand-teal-deep: "#07473A"
  brand-gold: "#E3A008"
  brand-gold-soft: "#F2C14E"
  brand-mint-soft: "#E8F3ED"
  brand-mint-tint: "#D3EBE0"
  success: "#0F7B55"
  on-success: "#FFFFFF"
  success-container: "#D3F4E4"
  on-success-container: "#06402B"
  warning: "#B45309"
  on-warning: "#FFFFFF"
  warning-container: "#FEF3C7"
  on-warning-container: "#78350F"
  info: "#0E7490"
  on-info: "#FFFFFF"
  info-container: "#CFFAFE"
  on-info-container: "#164E63"
  whatsapp: "#15803D"
  on-whatsapp: "#FFFFFF"
  whatsapp-container: "#DCFCE7"
  on-whatsapp-container: "#14532D"
  light:
    primary: "#0B6B57"
    on-primary: "#FFFFFF"
    primary-hover: "#07473A"
    primary-container: "#D3EBE0"
    on-primary-container: "#002019"
    secondary: "#7E5700"
    on-secondary: "#FFFFFF"
    secondary-container: "#FFDF9D"
    on-secondary-container: "#281900"
    tertiary: "#733427"
    on-tertiary: "#FFFFFF"
    tertiary-container: "#FFDAD3"
    on-tertiary-container: "#3A0A03"
    error: "#BA1A1A"
    on-error: "#FFFFFF"
    error-container: "#FFDAD6"
    on-error-container: "#410002"
    background: "#FAF7F0"
    on-background: "#1C1C18"
    surface: "#FAF7F0"
    surface-dim: "#DCDAD3"
    surface-bright: "#FEFCF9"
    surface-container-lowest: "#FFFFFF"
    surface-container-low: "#F6F3EC"
    surface-container: "#F0EEE7"
    surface-container-high: "#EBE8E1"
    surface-container-highest: "#E5E2DB"
    on-surface: "#1C1C18"
    surface-variant: "#E8F3ED"
    on-surface-variant: "#3F4945"
    outline: "#6F7975"
    outline-variant: "#C9D4CE"
    inverse-surface: "#31312C"
    inverse-on-surface: "#F3F0EA"
    inverse-primary: "#85D6BD"
  dark:
    primary: "#4ADEBD"
    on-primary: "#04201A"
    primary-hover: "#73EAD0"
    primary-container: "#0E4D3F"
    on-primary-container: "#D3F4E4"
    secondary: "#F2C14E"
    on-secondary: "#281900"
    secondary-container: "#4A3500"
    on-secondary-container: "#FFDF9D"
    tertiary: "#FFB4A4"
    on-tertiary: "#561F13"
    tertiary-container: "#733427"
    on-tertiary-container: "#FFDAD3"
    error: "#FFB4AB"
    on-error: "#690005"
    error-container: "#6E1418"
    on-error-container: "#FFDAD6"
    whatsapp: "#22C55E"
    on-whatsapp: "#03210E"
    whatsapp-container: "#0E3F28"
    on-whatsapp-container: "#A7F3D0"
    background: "#06231D"
    on-background: "#FAF7F0"
    surface: "#06231D"
    surface-dim: "#041814"
    surface-bright: "#14483D"
    surface-container-lowest: "#0A2E26"
    surface-container-low: "#0E382F"
    surface-container: "#124238"
    surface-container-high: "#174E42"
    surface-container-highest: "#1D5B4E"
    on-surface: "#FAF7F0"
    surface-variant: "#0F3D33"
    on-surface-variant: "#B8D0C6"
    outline: "#6E9487"
    outline-variant: "#1D4B40"
    inverse-surface: "#FAF7F0"
    inverse-on-surface: "#06231D"
    inverse-primary: "#0B6B57"
```

## Typography

**Cairo** leads Arabic and bilingual headlines and UI copy with crisp geometric proportions and balanced ascenders/descenders in RTL. **Instrument Sans** serves as the clean English sans companion for LTR views and embedded Latin labels, while **Source Code Pro** handles booking references, URLs, and monospace identifiers.

- **Numbers:** Apply `tabular-nums` on all prices (EGP / ج.م), appointment times, KPI counts, and table columns.
- **Line Height:** Arabic script requires slightly more vertical breathing room than Latin; body levels use `1.6`–`1.65` line-height ratios, and display headings use `1.2`–`1.25`.

```yaml
typography:
  display-lg:
    fontFamily: "Cairo"
    fontSize: 48px
    fontWeight: 800
    lineHeight: 60px
    letterSpacing: -0.5px
  display-lg-mobile:
    fontFamily: "Cairo"
    fontSize: 32px
    fontWeight: 800
    lineHeight: 42px
    letterSpacing: -0.25px
  display-md:
    fontFamily: "Cairo"
    fontSize: 36px
    fontWeight: 700
    lineHeight: 46px
    letterSpacing: -0.25px
  display-md-mobile:
    fontFamily: "Cairo"
    fontSize: 28px
    fontWeight: 700
    lineHeight: 36px
    letterSpacing: 0px
  headline-lg:
    fontFamily: "Cairo"
    fontSize: 34px
    fontWeight: 700
    lineHeight: 44px
    letterSpacing: 0px
  headline-lg-mobile:
    fontFamily: "Cairo"
    fontSize: 24px
    fontWeight: 700
    lineHeight: 32px
    letterSpacing: 0px
  headline-md:
    fontFamily: "Cairo"
    fontSize: 24px
    fontWeight: 700
    lineHeight: 34px
    letterSpacing: 0px
  headline-sm:
    fontFamily: "Cairo"
    fontSize: 20px
    fontWeight: 700
    lineHeight: 28px
    letterSpacing: 0px
  title-lg:
    fontFamily: "Cairo"
    fontSize: 18px
    fontWeight: 700
    lineHeight: 26px
    letterSpacing: 0px
  title-md:
    fontFamily: "Cairo"
    fontSize: 16px
    fontWeight: 600
    lineHeight: 24px
    letterSpacing: 0px
  body-lg:
    fontFamily: "Cairo"
    fontSize: 16px
    fontWeight: 400
    lineHeight: 26px
    letterSpacing: 0px
  body-md:
    fontFamily: "Cairo"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 22px
    letterSpacing: 0px
  body-sm:
    fontFamily: "Cairo"
    fontSize: 12px
    fontWeight: 400
    lineHeight: 18px
    letterSpacing: 0px
  label-lg:
    fontFamily: "Cairo"
    fontSize: 14px
    fontWeight: 600
    lineHeight: 20px
    letterSpacing: 0px
  label-md:
    fontFamily: "Cairo"
    fontSize: 12px
    fontWeight: 600
    lineHeight: 16px
    letterSpacing: 0px
  label-sm:
    fontFamily: "Cairo"
    fontSize: 12px
    fontWeight: 600
    lineHeight: 14px
    letterSpacing: 0px
  english-md:
    fontFamily: "Instrument Sans"
    fontSize: 14px
    fontWeight: 500
    lineHeight: 20px
    letterSpacing: 0px
  mono-md:
    fontFamily: "Source Code Pro"
    fontSize: 13px
    fontWeight: 500
    lineHeight: 18px
    letterSpacing: 0px
```

## Layout & Spacing

Desktop marketing and booking pages use a centered **Max-Width Grid** (`1200px` max container for marketing/booking, `1440px` fluid workspace with a `260px` persistent RTL right-side navigation rail for the clinic dashboard). A strict `4px`/`8px` spatial rhythm separates internal component padding from section-level breathing room.

```yaml
spacing:
  gutter-xs: 4px
  gutter-sm: 8px
  gutter-md: 16px
  gutter-lg: 24px
  gutter-xl: 32px
  section-sm: 48px
  section-lg: 72px
  page-margin: 24px
```

## Elevation & Depth

Depth relies on **tonal surface layering** first (`surface` `#FAF7F0` → `surface-container-low` `#F6F3EC` → `surface-container-lowest` `#FFFFFF`), reinforced by crisp `1px` `outline-variant` (`#C9D4CE`) borders and soft, warm-tinted ambient shadows (`0 8px 24px -4px rgba(7, 71, 58, 0.06)`). Avoid heavy drop shadows or glassmorphism blurs.

## Shapes

Cards and containers use generous, approachable `16px`–`24px` corner radii (`rounded-lg` for standard cards and booking slots, `rounded-xl` for hero showcases, modals, and pricing cards). Interactive controls (`button`, `input-field`) use `12px` (`rounded-md`), while status pills and filter chips use `rounded-full`.

```yaml
rounded:
  sm: 6px
  DEFAULT: 10px
  md: 12px
  lg: 16px
  xl: 24px
  full: 9999px
```

## Motion & Micro-interaction

Interactions feel crisp, calm, and immediate. Hover and focus transitions settle within `120ms`, while drawers, modals, and step transitions enter smoothly over `240ms` using an ease-out deceleration curve. Honor `prefers-reduced-motion` and animate only `transform`, `opacity`, and color properties.

```yaml
motion:
  state-change:
    duration: 120ms
    delay: 0ms
    timingFunction: ease-out
  surface-enter:
    duration: 240ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  surface-exit:
    duration: 160ms
    delay: 0ms
    timingFunction: cubic-bezier(0.3, 0, 1, 1)
```

## Voice & Content Strategy

- **Tone of Voice:** Warm, direct, practical, and confident — speaking to clinic owners and beauty/service founders in natural, modern Egyptian/MENA Arabic (e.g., «عملاؤك يحجزون في أي وقت… ركّز على شغلك»، «بدون اشتراكات شهرية»). Avoid stiff corporate jargon or buzzwords.
- **Terminology:** Use «حجز» (Booking), «موعد» (Appointment), «عميل / مريض» (Client/Patient), «تأكيد واتساب» (WhatsApp Confirmation), «المساعد الذكي» (AI Receptionist).
- **Action Labels:** Always use outcome-oriented verbs («احجز موعدك الآن»، «جرّب الديمو»، «تأكيد الحجز»، «إضافة موعد جديد»).
- **Numbers & Currency:** Use `tabular-nums` everywhere. Format prices in EGP (`٤٠٠ ج.م` or `400 ج.م` consistently per screen context; use `ج.م` after the figure).
- **Focus & Accessibility:** Every interactive element must show a visible `2px` focus ring (`ring-2 ring-light-primary ring-offset-2 ring-offset-light-surface`) and meet WCAG AA 4.5:1 contrast.

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Button** → `@components/button.html` — `button-primary`, `button-icon`, `button-with-icon`
- **Card** → `@components/card.html` — `card-elevated`, `card-action`, `card-interactive`, `card-interactive-2`
- **Chip** → `@components/chip.html` — `chip-action`, `chip-input`, `chip-with-icon`
- **Input Field** → `@components/input-field.html` — `input-field-text`, `input-field-icon`
- **Table** → `@components/table.html` — `table-standard`, `table-interactive`, `table-selectable`

## Do's and Don'ts

- **Do** set `dir="rtl"` and `lang="ar"` on `<html>` for all Arabic screens, and use logical spacing (`ms-*`, `me-*`, `ps-*`, `pe-*`) so LTR mirroring works cleanly.
- **Do** pair every surface with its matching `on-*` color token (`bg-light-primary text-light-on-primary`, `bg-light-surface-container-lowest text-light-on-surface`).
- **Do** use realistic Egyptian names, Nasr City Cairo clinic details, and authentic WhatsApp booking flows.
- **Don't** use generic Tailwind palette colors (`bg-emerald-600`, `text-gray-500`) or arbitrary hex/pixel values (`bg-[#FAF7F0]`, `rounded-[18px]`).
- **Don't** use `backdrop-blur` glassmorphism or heavy dark shadows on light ivory cards.
- **Don't** use `Lorem ipsum`, `John Doe`, or placeholder stock-looking filler.
