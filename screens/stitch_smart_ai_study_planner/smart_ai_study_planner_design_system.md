---
name: "Smart AI Study Planner"
description: "Editorial, structured academic SaaS design system built on Primary Navy, Academic Teal, Warm Paper surfaces, and Manrope + Inter typography."
---

## Overview

Smart AI Study Planner is a commercial-grade academic planning and productivity platform for university students. The interface is calm, structured, and editorial—designed to help students organize subjects, manage deadlines, generate AI-assisted weekly study plans, and track study sessions without visual noise.

The aesthetic rejects generic AI dashboard tropes: no purple-to-blue gradients, no glassmorphism, no neon accents, no decorative floating blobs, no fake AI chatbot avatars, and no excessive rounded corners or heavy drop shadows. Instead, hierarchy comes from crisp Manrope headings, legible Inter body and tabular figures, warm paper backgrounds (`#F7F8F5`), pure white content surfaces (`#FFFFFF`), and restrained `1px` borders (`#E2E8F0`).

## Colors

The palette pairs **Primary Navy** (`#14243A`) for brand identity, navigation chrome, and primary typography with **Academic Teal** (`#0F766E`) for primary actions and active states. **Warm Background** (`#F7F8F5`) provides an easy-on-the-eyes reading canvas behind **White Surface** (`#FFFFFF`) panels. Semantic status hues—Success (`#15803D`), Warning (`#D97706`), and Error (`#DC2626`)—are reserved strictly for meaningful academic and operational states, paired with soft tinted containers (`#E0F2F1`, `#FEF3C7`, `#FEE2E2`).

```yaml
colors:
  primary: "#0F766E"
  on-primary: "#FFFFFF"
  primary-navy: "#14243A"
  on-primary-navy: "#FFFFFF"
  academic-teal: "#0F766E"
  on-academic-teal: "#FFFFFF"
  background: "#F7F8F5"
  on-background: "#14243A"
  surface: "#FFFFFF"
  on-surface: "#14243A"
  surface-subtle: "#F1F5F9"
  on-surface-subtle: "#334155"
  text-secondary: "#334155"
  text-muted: "#64748B"
  border: "#E2E8F0"
  success: "#15803D"
  on-success: "#FFFFFF"
  warning: "#D97706"
  on-warning: "#14243A"
  error: "#DC2626"
  on-error: "#FFFFFF"
  soft-teal: "#E0F2F1"
  on-soft-teal: "#0F766E"
  soft-amber: "#FEF3C7"
  on-soft-amber: "#14243A"
  soft-red: "#FEE2E2"
  on-soft-red: "#14243A"
  soft-green: "#DCFCE7"
  on-soft-green: "#15803D"
```

## Typography

Headings use **Manrope** with tight tracking for editorial clarity. Body copy, form controls, tables, and numerical metrics use **Inter** with `tabular-nums` on all dates, durations, grades, and percentages. Every display or headline level above `32px` includes a `-mobile` counterpart.

```yaml
typography:
  display-lg:
    fontFamily: "Manrope"
    fontSize: 40px
    fontWeight: 700
    lineHeight: 48px
    letterSpacing: -0.5px
  display-lg-mobile:
    fontFamily: "Manrope"
    fontSize: 30px
    fontWeight: 700
    lineHeight: 36px
    letterSpacing: -0.25px
  headline-lg:
    fontFamily: "Manrope"
    fontSize: 28px
    fontWeight: 700
    lineHeight: 34px
    letterSpacing: -0.3px
  headline-md:
    fontFamily: "Manrope"
    fontSize: 22px
    fontWeight: 700
    lineHeight: 28px
    letterSpacing: -0.2px
  headline-sm:
    fontFamily: "Manrope"
    fontSize: 18px
    fontWeight: 600
    lineHeight: 24px
    letterSpacing: -0.1px
  title-md:
    fontFamily: "Manrope"
    fontSize: 16px
    fontWeight: 600
    lineHeight: 22px
  title-sm:
    fontFamily: "Inter"
    fontSize: 14px
    fontWeight: 600
    lineHeight: 20px
  body-lg:
    fontFamily: "Inter"
    fontSize: 16px
    fontWeight: 400
    lineHeight: 24px
  body-md:
    fontFamily: "Inter"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 20px
  body-sm:
    fontFamily: "Inter"
    fontSize: 13px
    fontWeight: 400
    lineHeight: 18px
  label-lg:
    fontFamily: "Inter"
    fontSize: 14px
    fontWeight: 500
    lineHeight: 20px
  label-md:
    fontFamily: "Inter"
    fontSize: 12px
    fontWeight: 500
    lineHeight: 16px
  label-sm:
    fontFamily: "Inter"
    fontSize: 11px
    fontWeight: 600
    lineHeight: 14px
    letterSpacing: 0.3px
```

## Layout & Spacing

The workspace uses a persistent `240px` left sidebar and compact `56px` top bar on desktop (`1440px`), collapsing into a drawer-triggered header on mobile (`360px`–`767px`). Content is organized on a 12-column CSS Grid with an `8px` base spacing scale (`4px` half-step for micro-alignments). Page padding is `24px`–`32px` on desktop and `16px` on mobile.

```yaml
spacing:
  gutter-xs: 4px
  gutter-sm: 8px
  gutter-md: 16px
  gutter-lg: 24px
  gutter-xl: 32px
  section: 48px
  page-margin: 24px
```

## Elevation & Depth

Depth is communicated through tonal surface contrast (`#F7F8F5` background vs. `#FFFFFF` cards) and crisp `1px` borders (`#E2E8F0`) rather than heavy drop shadows. Subtle elevation (`0 1px 2px rgba(20, 36, 58, 0.05)`) is permitted on primary cards, and a restrained medium shadow is reserved strictly for modals, dropdown menus, and toast notifications. Glassmorphism and backdrop-blur are not used.

## Shapes

Corner radii are disciplined and structural—never pill-shaped on cards or containers. Interactive controls (buttons, inputs, tabs) use `6px` (`DEFAULT`), cards and panels use `8px` (`md`), modals use `12px` (`lg`), and status pills or avatars use `full`.

```yaml
rounded:
  sm: 4px
  DEFAULT: 6px
  md: 8px
  lg: 12px
  full: 9999px
```

## Motion & Micro-interaction

Motion is crisp and functional. Interactive hover and focus transitions resolve in `100ms`, while drawers and modals enter in `200ms` with a decelerating curve. Nothing loops or animates purely for decoration, and `prefers-reduced-motion` is respected.

```yaml
motion:
  state-change:
    duration: 100ms
    delay: 0ms
    timingFunction: ease-out
  surface-enter:
    duration: 200ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  surface-exit:
    duration: 150ms
    delay: 0ms
    timingFunction: cubic-bezier(0.3, 0, 1, 1)
```

## Voice & Content Strategy

Copy is clear, academic, and direct—written in sentence case for headings, navigation items, and button labels. Actions use concrete verbs (`Generate study plan`, `Log study session`, `Add assignment`). Numbers, study hours, and due dates use `tabular-nums` and consistent short formats (`Nov 28`, `1h 45m`, `78%`). Empty and error states state what is missing and provide one clear next action.

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Badge** → `@components/badge.html` — `badge-numeric`, `badge-dot`
- **Button** → `@components/button.html` — `button-primary`, `button-icon`, `button-with-icon`
- **Card** → `@components/card.html` — `card-elevated`, `card-action`, `card-interactive`, `card-interactive-2`
- **Table** → `@components/table.html` — `table-standard`, `table-interactive`, `table-selectable`
