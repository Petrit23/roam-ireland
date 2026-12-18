---
name: "Roam Ireland — Outdoor Explorer"
description: "A daylight-legible, warm-cream and deep-forest-green design system for Roam Ireland, turning the island of Ireland into a playable 32-county exploration game."
---

## Overview

Roam Ireland is an iOS-first location-based exploration game that turns real-world places across all 32 counties into bite-sized adventures, passport stamps, and friendly challenges. The visual language is **modern, Irish, and outdoors-oriented**—built for bright daylight legibility with crisp contrast, generous tap targets, tactile stamp-and-card surfaces, and zero souvenir-shop clichés. Finn, a simple flat 2D Irish hare mascot, appears sparingly for welcome moments, challenge hints, and stamp celebrations.

## Colors

The palette pairs a deep Irish forest green primary (`#012D1D` / `#1B4332`) with a warm cream canvas (`#FCF9F2`) for effortless outdoor readability. Warm amber (`#904D00` / `#FE932C`) highlights XP rewards, active streaks, and stamp milestones, while coastal Atlantic blue (`#002842` / `#003F63`) anchors water, coastal challenges, and secondary map actions.

```yaml
colors:
  accent-amber: "#D97707"
  accent-coastal: "#1D6FA5"
  success: "#1B4332"
  on-success: "#FFFFFF"
  light:
    primary: "#012D1D"
    on-primary: "#FFFFFF"
    primary-container: "#1B4332"
    on-primary-container: "#86AF99"
    secondary: "#904D00"
    on-secondary: "#FFFFFF"
    secondary-container: "#FE932C"
    on-secondary-container: "#663500"
    tertiary: "#002842"
    on-tertiary: "#FFFFFF"
    tertiary-container: "#003F63"
    on-tertiary-container: "#67ACE6"
    error: "#BA1A1A"
    on-error: "#FFFFFF"
    error-container: "#FFDAD6"
    on-error-container: "#93000A"
    background: "#FCF9F2"
    on-background: "#1C1C18"
    surface: "#FCF9F2"
    surface-dim: "#DCDAD3"
    surface-bright: "#FCF9F2"
    surface-container-lowest: "#FFFFFF"
    surface-container-low: "#F6F3EC"
    surface-container: "#F0EEE7"
    surface-container-high: "#EBE8E1"
    surface-container-highest: "#E5E2DB"
    on-surface: "#1C1C18"
    surface-variant: "#DDE4DE"
    on-surface-variant: "#414844"
    outline: "#717973"
    outline-variant: "#C1C8C2"
    inverse-surface: "#31312C"
    inverse-on-surface: "#F3F0EA"
    inverse-primary: "#A5D0B9"
  dark:
    primary: "#A5D0B9"
    on-primary: "#0E3727"
    primary-container: "#1B4332"
    on-primary-container: "#86AF99"
    secondary: "#FFB77D"
    on-secondary: "#4D2600"
    secondary-container: "#D97707"
    on-secondary-container: "#3C1C00"
    tertiary: "#94CCFF"
    on-tertiary: "#003352"
    tertiary-container: "#003F63"
    on-tertiary-container: "#67ACE6"
    error: "#FFB4AB"
    on-error: "#690005"
    error-container: "#93000A"
    on-error-container: "#FFDAD6"
    background: "#131410"
    on-background: "#E5E2DB"
    surface: "#131410"
    surface-dim: "#131410"
    surface-bright: "#3A3935"
    surface-container-lowest: "#0E0E0B"
    surface-container-low: "#1C1C18"
    surface-container: "#20201C"
    surface-container-high: "#2A2A26"
    surface-container-highest: "#353530"
    on-surface: "#E5E2DB"
    surface-variant: "#414844"
    on-surface-variant: "#C1C8C2"
    outline: "#8B938D"
    outline-variant: "#414844"
    inverse-surface: "#E5E2DB"
    inverse-on-surface: "#31312C"
    inverse-primary: "#3F6653"
```

## Typography

**Red Hat Text** provides geometric warmth and strong character for screen titles, county names, and challenge headers. **Instrument Sans** handles body copy, access notes, and filter labels with open counters that stay legible in bright sunlight. **Red Hat Mono** formats XP counters, distances, and 32-county progress ratios with `tabular-nums`.

```yaml
typography:
  display-lg:
    fontFamily: "Red Hat Text"
    fontSize: 40px
    fontWeight: 700
    lineHeight: 46px
    letterSpacing: -0.5px
  display-lg-mobile:
    fontFamily: "Red Hat Text"
    fontSize: 30px
    fontWeight: 700
    lineHeight: 36px
    letterSpacing: -0.4px
  headline-lg:
    fontFamily: "Red Hat Text"
    fontSize: 28px
    fontWeight: 700
    lineHeight: 34px
    letterSpacing: -0.3px
  headline-md:
    fontFamily: "Red Hat Text"
    fontSize: 22px
    fontWeight: 700
    lineHeight: 28px
    letterSpacing: -0.2px
  title-lg:
    fontFamily: "Red Hat Text"
    fontSize: 18px
    fontWeight: 600
    lineHeight: 24px
    letterSpacing: -0.1px
  title-md:
    fontFamily: "Red Hat Text"
    fontSize: 16px
    fontWeight: 600
    lineHeight: 22px
    letterSpacing: 0px
  body-lg:
    fontFamily: "Instrument Sans"
    fontSize: 16px
    fontWeight: 400
    lineHeight: 24px
    letterSpacing: 0px
  body-md:
    fontFamily: "Instrument Sans"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 20px
    letterSpacing: 0px
  label-lg:
    fontFamily: "Instrument Sans"
    fontSize: 14px
    fontWeight: 600
    lineHeight: 20px
    letterSpacing: 0.1px
  label-md:
    fontFamily: "Instrument Sans"
    fontSize: 12px
    fontWeight: 600
    lineHeight: 16px
    letterSpacing: 0.2px
  label-sm:
    fontFamily: "Instrument Sans"
    fontSize: 12px
    fontWeight: 600
    lineHeight: 14px
    letterSpacing: 0.3px
  mono-md:
    fontFamily: "Red Hat Mono"
    fontSize: 13px
    fontWeight: 600
    lineHeight: 18px
    letterSpacing: 0px
```

## Layout & Spacing

Mobile screens use a **fluid single-column grid** at 390px width with 16px horizontal page margins and a strict 4px/8px spacing rhythm. Interactive tap targets maintain at least 44px height for effortless one-handed use outdoors.

```yaml
spacing:
  gutter-xs: 4px
  gutter-sm: 8px
  gutter-md: 12px
  gutter-lg: 16px
  gutter-xl: 24px
  section: 32px
  page-margin: 16px
```

## Elevation & Depth

Hierarchy relies on **tonal surface layering** (`surface` → `surface-container-low` → `surface-container-lowest`) paired with crisp `1px` `outline-variant` borders on interactive cards and pills. Avoid heavy drop shadows; reserve subtle elevation only for floating map controls and the persistent bottom tab bar.

## Shapes

Cards and containers use generous, friendly corner radii (`16px`–`24px`) balanced with pill-shaped (`9999px`) filter chips, action buttons, and XP badges.

```yaml
rounded:
  sm: 8px
  DEFAULT: 12px
  md: 16px
  lg: 20px
  xl: 24px
  full: 9999px
```

## Motion & Micro-interaction

Motion is crisp and grounded—fast state feedback on tap (`100ms`) and smooth, decelerated transitions (`240ms`) when opening challenge sheets or stamping a county in the passport.

```yaml
motion:
  state-change:
    duration: 100ms
    delay: 0ms
    timingFunction: ease-out
  surface-enter:
    duration: 240ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  stamp-press:
    duration: 300ms
    delay: 0ms
    timingFunction: cubic-bezier(0.22, 1, 0.36, 1)
```

## Voice & Content Strategy

- **Tone of voice:** Encouraging, grounded, and outdoorsy—never tourist-brochure cliché. Short, active invitations (*"Spot the lighthouse from the cliff path"*) rather than marketing fluff.
- **Capitalisation:** Sentence case for headings, buttons, and challenge titles; Title Case only for proper place names and Irish counties.
- **Action labels:** Clear verb-first phrases (*"Start challenge"*, *"Check in here"*, *"View 32 counties"*).
- **Numbers & units:** Metric distances (`1.8 km`, `450 m`) and `tabular-nums` for XP (`+100 XP`) and county counts (`7 / 32`).

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Button** → `@components/button.html` — `button-primary`, `button-icon`, `button-with-icon`
- **Card** → `@components/card.html` — `card-elevated`, `card-action`, `card-interactive`, `card-interactive-2`
- **Chip** → `@components/chip.html` — `chip-action`, `chip-input`, `chip-with-icon`
- **Tabs** → `@components/tabs.html` — `tabs-horizontal`, `tabs-with-icon`
- **Typography** → `@components/typography.html` — `typography-display`, `typography-body`, `typography-label`
