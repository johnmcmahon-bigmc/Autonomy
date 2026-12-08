# Vee Design System (VDS Engine)

> The canonical reference for every visual decision in the Vee platform.
> Every colour, shadow, radius, typography spec, and component pattern is documented here.
> **When in doubt, this file is the source of truth.**

---

## Table of Contents

1. [Font & Typography Hierarchy](#1-font--typography-hierarchy)
2. [Colour Palettes](#2-colour-palettes)
3. [Design Tokens & Artifacts](#3-design-tokens--artifacts)
4. [Buttons & Toggles](#4-buttons--toggles)
5. [Menus & Segmented Controls](#5-menus--segmented-controls)
6. [Surfaces & Cards](#6-surfaces--cards)
7. [Alerts & Toasts](#7-alerts--toasts)
8. [Selection & Radio Cards](#8-selection--radio-cards)
9. [Modals & Overlays](#9-modals--overlays)
10. [Data Variables & Inputs](#10-data-variables--inputs)
11. [Agent Flow Nodes](#11-agent-flow-nodes)
12. [Chat Conversation Flow](#12-chat-conversation-flow)
13. [Global Styles & Utilities](#13-global-styles--utilities)
14. [Dark Mode Background](#14-dark-mode-background)
15. [Custom Icons](#15-custom-icons)
16. [App Shell & Page Header](#16-app-shell--page-header)
17. [Tables & Data Grids](#17-tables--data-grids)
18. [Empty States](#18-empty-states)
19. [Skeleton & Loading](#19-skeleton--loading)
20. [Stepper & Wizard](#20-stepper--wizard)
21. [Stat & Metric Cards](#21-stat--metric-cards)
22. [Filter Chips](#22-filter-chips)
23. [Charts & Data Visualisation](#23-charts--data-visualisation)
24. [Command Palette](#24-command-palette)
25. [Secondary Primitives](#25-secondary-primitives)
26. [Page Container (PageShell)](#26-page-container-pageshell)
27. [Motion & Animation](#27-motion--animation)

---

## 1. Font & Typography Hierarchy

**Primary Font:** `Plus Jakarta Sans` (Google Fonts import)
**Fallback:** system sans-serif

| Role | Tag / Element | Size | Weight | Line Height | Letter Spacing | Notes |
|---|---|---|---|---|---|---|
| **H1 (Hero)** | `<h1>` | 60px | 800 | 1.1 | `tracking-tight` | Landing heroes, major page titles |
| **H2 (Page Section)** | `<h2>` | 40px | 800 | 1.2 | `tracking-tight` | Section headers, pricing headings |
| **H3 (Card Title)** | `<h3>` | 22px | 600 | 1.3 | `tracking-tight` | Card titles, feature headings |
| **H4 (Sub Header)** | `<h4>` | 16px | 600 | 1.4 | normal | Sub-headers, dialog titles |
| **Body (p, span)** | `<p>`, `<span>` | 14px | 500 | 1.5 | normal | Paragraph text, descriptions. Colour: `#676597` (light) / `#C7C7DF` (dark) |
| **System Eyebrow** | `<span>` | 12px | 700 | normal | `tracking-[0.1em]` | Uppercase labels. Colour: `#594CE8`. Always `uppercase`. |

### Critical Rule: 12px Body-Text Floor

> **No body text below 12px. Ever.**
> The smallest legal size for paragraph copy, helper text, captions,
> truncated previews, slider end-labels, footer hints, code snippets,
> and any inline supporting text is **`12px`** (`text-xs` in Tailwind,
> `0.75rem`).
>
> Below 12px copy reads as a typographical mistake — it telegraphs
> "I am an afterthought" instead of "I am a piece of considered
> information." Anything you'd be tempted to render at 10–11px because
> "it's just metadata" should either:
> 1. **Be promoted to 12px** (the right answer for ~95% of cases), or
> 2. **Become an UPPERCASE eyebrow / badge** — the only category
>    permitted below 12px. See "Eyebrow / Category Label Pattern"
>    below: 9–11px is acceptable iff `uppercase` + `tracking-[0.1em]`+
>    `font-[700]` or higher. The tracking + uppercase makes the small
>    size read as a deliberate label, not as accidentally-small body
>    copy.
>
> Concretely:
>
> | What | OK | Not OK |
> |---|---|---|
> | Inline preview text | `text-xs` (12px) | `text-[10px]`, `text-[11px]` |
> | Helper / caption | `text-xs` | `text-[10px]` |
> | Footer / hint copy | `text-xs` | `text-[10px]` |
> | Slider end-labels | `text-xs` | `text-[9px]`, `text-[10px]` |
> | Code snippet (`<code>`) | `text-xs` (matches surrounding body) | `text-[9px]` |
> | UPPERCASE corner-tab badge | `text-[9px]` + `tracking-widest` + `font-[800]` | mixed-case at 9px |
> | UPPERCASE eyebrow | `text-[11px]` or `text-[12px]` + `tracking-[0.1em]` + `font-[700]` | mixed-case at 11px |
>
> ESLint §1a (future) will flag `text-[8px]` / `text-[9px]` / `text-[10px]` /
> `text-[11px]` outside an uppercase-tracking context.

### Critical Rule: No Pure White Text

> **Never use `text-white` (#FFFFFF) on dark backgrounds.**
> All text on dark surfaces (buttons, chat bubbles, dark cards, accent backgrounds) must use:
> - **`#F8F8FF`** (Violete White) — primary choice for body text on dark backgrounds
> - **`#F5F3FF`** (Violete White 2) — acceptable alternative for softer contrast
>
> This applies to: primary buttons (`bg-[#594CE8]`), chat user bubbles (`bg-[#323052]`),
> dark mode card titles, alert icon circles, badges, and any element where text sits on
> a dark or coloured surface.

### Section Header Pattern
Every design system section uses this header pattern:
- Title: 32px, weight 800, `tracking-tight`
- Description: 16px, weight 500, colour `#676597` / `#C7C7DF`
- Bottom border: `border-b border-[#E1DBFF] dark:border-[#323052]`
- Bottom padding: `pb-6`, bottom margin: `mb-8`

### Eyebrow / Category Label Pattern
Used throughout for small uppercase section labels:
- Size: 11px or 12px
- Weight: 700 or 800
- Transform: `uppercase`
- Letter spacing: `tracking-[0.1em]` or `tracking-[0.15em]`
- Colour: `#676597`
- Bottom margin: `mb-4` to `mb-6`

---

## 2. Colour Palettes

### 2.1 Primary Brand & Accents

| Name | Hex | CSS Variable | Tailwind Token | Usage |
|---|---|---|---|---|
| **Black** | `#10141A` | `--corp-black` | `corp-black` | Dark mode base background, primary text (light mode) |
| **Accent** | `#594CE8` | `--corp-accent` | `corp-accent` | Primary action colour, focus rings, active states, brand accent |
| **Violete** | `#E1DBFF` | `--corp-violet-light` | `corp-violet-light` | Light mode borders, tags, soft backgrounds |
| **Violete Black** | `#323052` | `--corp-violet-black` | `corp-violet-black` | Dark mode surface, dark borders, user message bubbles |
| **Violete Dark** | `#46446C` | `--corp-violet-dark` | `corp-violet-dark` | Secondary text (dark contexts), dark mode kbd borders |
| **Violete Dark3** | `#676597` | `--corp-violet-dark3` | `corp-violet-dark3` | Muted text, section labels, navigation inactive text |
| **Violete Gray** | `#C7C7DF` | `--corp-violet-gray` | `corp-violet-gray` | Light body text (dark mode), placeholder text, muted icons |
| **Violete Gray 2** | `#918EB1` | `--corp-violet-gray2` | `corp-violet-gray2` | Secondary muted text, keyboard shortcut hints, subtle labels |
| **Violete Light** | `#E1DBFF` | `--corp-violet-light` | `corp-violet-light` | Borders, scrollbar thumb (light mode), tag backgrounds |
| **Violete White 2** | `#F5F3FF` | `--corp-violet-white2` | `corp-violet-white2` | Hover backgrounds (light), selection card active bg, code bg |
| **Violete White** | `#F8F8FF` | `--corp-violet-white` | `corp-violet-white` | Light mode base surface, segmented control background |
| **Blu** | `#0D4BA8` | `--corp-blu` | `corp-blu` | Secondary accent (blue), info badges, DATA tags |
| **Light Blu** | `#ECF5FF` | `--corp-light-blu` | `corp-light-blu` | Blue info backgrounds, light blue badges |

### 2.2 Backgrounds & Surfaces

| Context | Light Mode | Dark Mode |
|---|---|---|
| **Page Base** | `#F8F8FF` (Violete White) | `#10141A` (Black) |
| **Card / Surface Level 1** | `#FFFFFF` (white) | `#14171E` |
| **Surface Level 1.5** | `#F5F3FF` (Violete White 2) | `#1A1835` |
| **Surface Level 2 (Modals/Popovers)** | `#FFFFFF` | `#1A1835` |
| **Sidebar Container** | `white/80` with `backdrop-blur-md` | `#14171E/80` with `backdrop-blur-md` |
| **Segmented Control Wrapper** | `#F8F8FF` | `#10141A` |
| **Active Segmented Item** | `white` with shadow | `#1A1835` |

### 2.3 Border Colours

| Context | Light Mode | Dark Mode |
|---|---|---|
| **Standard borders** | `#E1DBFF` | `#323052` |
| **Active / Focus border** | `#594CE8` | `#594CE8` |
| **Inner dividers** | `#F5F3FF` | `#323052/50` |
| **Sidebar border** | `#E1DBFF` | `#323052` |

### 2.4 Semantic Health Gradients (Score Ranges)

| Range | Gradient Direction | Stops | Hex Values |
|---|---|---|---|
| **Critical (0–25)** | left → right | 2 stops | `#C91E1C` → `#F4AA50` (text: `#F8F8FF`) |
| **Warning (25–50)** | left → right | 3 stops | `#F09C4B` → `#F2D86E` → `#8ADE63` |
| **Good (50–75)** | left → right | 3 stops | `#CEDC66` → `#9FDC66` → `#53C59D` |
| **Excellent (75–100)** | left → right | 2 stops | `#41E0A1` → `#73CE86` |

All gradient swatches: `h-14`, `rounded-[8px]`, `shadow-card`, text 14px weight 600.
- Critical/Excellent text: `text-[#F8F8FF]` (Violete White)
- Warning/Good text: `text-[#10141A]`

### 2.5 Semantic Status Colours

| Status | Hex | CSS Variable |
|---|---|---|
| **Success / Active** | `#53C59D` | `--health-high-1` |
| **Warning / At Risk** | `#F09C4B` | `--health-mid-3` |
| **Error / Critical** | `#C91E1C` | `--health-low-1` |
| **Info / Accent** | `#594CE8` | `--corp-accent` |

### 2.6 Badge & Tag Pattern

> **Badges always use solid background colours with Violete White (`#F8F8FF`) text.**
> Never use outlined/ghost badge styles.

| Semantic | Background | Text |
|---|---|---|
| **Brand / Default** | `bg-[#594CE8]` | `text-[#F8F8FF]` |
| **Success / Active** | `bg-[#53C59D]` | `text-[#F8F8FF]` |
| **Warning** | `bg-[#F09C4B]` | `text-[#F8F8FF]` |
| **Error / Critical** | `bg-[#C91E1C]` | `text-[#F8F8FF]` |
| **Info / Blue** | `bg-[#0D4BA8]` | `text-[#F8F8FF]` |

Badge sizing: `px-3 py-1 rounded-full text-[10px] font-[700] uppercase tracking-widest`
Small tag: `px-2 py-0.5 rounded-[4px] text-[10px] font-[700] uppercase`

### 2.7 Dark Mode Surface Colours (Additional)

| Surface | Hex | Usage |
|---|---|---|
| `#14171E` | Card backgrounds, node backgrounds |
| `#1A1835` | Active/selected surfaces, popover backgrounds, surface level 1.5 |
| `#24224A` | Info banner gradient start (dark) |
| `#3D2C1D` | Warning banner gradient start (dark) |
| `#3D1D1D` | Error banner gradient start (dark) |
| `#241B12` | Warning banner gradient end (dark) |
| `#241212` | Error banner gradient end (dark) |
| `#351A1A` | Delete hover bg (dark) |
| `#3A2A1A` | Orange selection card active bg (dark) |

### 2.8 Hover State Colours

| Element | Light Hover | Dark Hover |
|---|---|---|
| **Primary button** | `#4D41C9` | `#4D41C9` |
| **Ghost button / List item** | `#F5F3FF` | `#323052` |
| **Ghost button text** | `#594CE8` | `#E1DBFF` |
| **Nav sidebar item** | `white` | `#1A1835/50` |
| **Delete action** | `#FFF0F0` | `#351A1A` |

---

## 3. Design Tokens & Artifacts

### 3.1 Elevation & Shadows

| Token Name | Light Mode Value | Dark Mode Value | Application |
|---|---|---|---|
| `--card-shadow` | `0 1px 3px rgba(0,0,0,0.04), 0 1px 2px -1px rgba(0,0,0,0.04)` | `0 1px 3px rgba(0,0,0,0.4), 0 1px 2px -1px rgba(0,0,0,0.4)` | Standard cards, secondary buttons, floating inputs, unselected radio cards |
| `--card-shadow-lg` | `0 4px 6px -1px rgba(0,0,0,0.05), 0 2px 4px -2px rgba(0,0,0,0.05)` | `0 4px 6px -1px rgba(0,0,0,0.5), 0 2px 4px -2px rgba(0,0,0,0.5)` | Level 2 surfaces: Modals, popovers, context menus, floating toasts |

Additional shadow patterns:
- **Primary button glow:** `shadow-[#594CE8]/20` (20% opacity accent shadow)
- **Sidebar panel shadow:** `shadow-[12px_0_48px_rgba(0,0,0,0.1)]` (slide-out panels)
- **Chat input active:** `shadow-lg shadow-[#594CE8]/10`
- **Send button:** `shadow-md`
- **Toggle inner:** `shadow-inner` (on track), `shadow-sm` (on thumb)

### 3.2 Border Radii

| Value (Tailwind) | Pixels | Application |
|---|---|---|
| `rounded-full` | 9999px | Primary action buttons, omnibar chat input, notification badges, toggle tracks, avatar circles, connection port dots |
| `rounded-[40px]` | 40px | Global floating sidebar container |
| `rounded-[24px]` | 24px | Central prompt modals, large dialogs, logic flow nodes, chat bubbles, chat conversation container |
| `rounded-[20px]` | 20px | Chat message bubbles (with `rounded-tr-[4px]` or `rounded-tl-[4px]` for tail) |
| `rounded-[16px]` | 16px | Standard metrics cards, banners, radio selection cards, inner popovers, data panels, alert banners |
| `rounded-[12px]` | 12px | Floating toasts, grouped input containers, context menus, theme toggle button, action brief textarea, segmented control wrapper |
| `rounded-[10px]` | 10px | Routine node inner icon containers |
| `rounded-[8px]` | 8px | Inner dropdown items, small tags, variable injection pills, search inputs, node tag pills, segmented control items, gradient swatches |
| `rounded-[4px]` | 4px | Tiny badges (e.g. `DATA` tag), chat bubble tail corners |
| `rounded-xl` | 12px | Dropdown menu content |
| `rounded-lg` | 8px | Sidebar menu buttons, placeholder blocks |
| `rounded-md` | 6px | Collapse/expand button |

### 3.3 Interactive Behaviours

| State | CSS Property | Description |
|---|---|---|
| **Active Focus** | `ring-1 ring-[#594CE8]` | Strict 1px solid ring on active inputs and selection cards. Prevents layout shift. Do not use offset rings. |
| **Hover (Primary)** | `bg-[#4D41C9]` | Deepen primary accent button colour slightly. No scaling or bouncing animations. |
| **Hover (Ghost)** | `bg-[#F5F3FF]` / `bg-[#323052]` | Apply soft background fill to list items and ghost buttons to indicate interaction. |
| **Hover (Card)** | `hover:shadow-[var(--card-shadow-lg)] transition-shadow` | Cards elevate from `--card-shadow` to `--card-shadow-lg` on hover. No border changes. |
| **Hover (Delete)** | `bg-[#FFF0F0]` / `bg-[#351A1A]` | Red-tinted background for destructive actions. Text: `#C91E1C`. |
| **State Transitions** | `duration-300` / `duration-150` | 300ms for global theme shifts (light/dark). 150ms for swift button and input interactions. |
| **Toggle Animation** | `transition-transform duration-300` | Toggle thumb slides with 300ms easing. Track uses `transition-colors duration-300`. |
| **Focus Within** | `focus-within:border-[#594CE8] focus-within:ring-1 focus-within:ring-[#594CE8]` | Input containers gain accent border on child focus. |
| **Animated Pulse** | `animate-pulse` | Used for status indicator dots (e.g. error state on agent cards). |
| **Animated Ping** | `animate-[ping_2s_cubic-bezier(0,0,0.2,1)_infinite]` | Connection line flow indicator between nodes. |

### 3.4 Backdrop & Overlay

| Token | Value | Usage |
|---|---|---|
| **Modal backdrop** | `bg-[#10141A]/20 backdrop-blur-sm` | Semi-transparent dark overlay behind modals |
| **Sidebar glass** | `bg-white/80 backdrop-blur-md` / `bg-[#14171E]/80 backdrop-blur-md` | Frosted glass sidebar container |

### 3.5 Spacing & Layout Patterns

| Pattern | Value | Usage |
|---|---|---|
| **Sidebar width** | `w-64` (256px) | Fixed sidebar width |
| **Sidebar margin** | `m-6` | Floating sidebar spacing |
| **Sidebar height** | `h-[calc(100vh-3rem)]` | Full viewport minus margin |
| **Main content padding** | `p-8 md:p-12 lg:p-16 pb-32` | Responsive content padding |
| **Max content width** | `max-w-5xl` | Content area constraint |
| **Card grid gap** | `gap-6` | Standard card grid spacing |
| **Section spacing** | `space-y-12` | Between major content sections |
| **Inner section spacing** | `space-y-4` to `space-y-8` | Within sections |

---

## 4. Buttons & Toggles

### Critical Rule: Accent Contrast (Text + SVG Always White)

**Whenever a button — at rest *or* on hover — resolves to a background of
`#594CE8` (Accent / `--corp-accent` / `--primary` / `bg-primary` /
`bg-corp-accent`), every glyph inside it MUST be Violete White
`#F8F8FF`.** That includes the label text, every `<svg>` (via
`color: inherit` so `currentColor` lands), and any indicator dots.

This rule is non-negotiable because the accent purple is dark enough
that `--corp-violet-black` (#323052) labels — the default body colour —
fail WCAG AA on it. The only safe foreground is the off-white token.

The same rule applies to dark hover backgrounds in general: any
interactive surface whose hover state produces a fill darker than
~30% lightness MUST flip its text + SVG to `#F8F8FF`. Hover should
never reduce contrast.

Enforcement (do all four):

1. **At the primitive layer.** `src/components/ui/button.tsx`'s
   `default` variant uses `bg-primary text-primary-foreground` so the
   foreground token tracks the background automatically. Don't override
   one without the other.
2. **At the global CSS layer.** `src/index.css` has a base-layer rule
   that forces `color: hsl(var(--primary-foreground))` on every
   `button.bg-primary`, `button.bg-corp-accent`, and `button:hover` that
   resolves to those — including their `<svg>` children — so a
   one-off Tailwind class never undermines the contract.
3. **Inheritance.** All icons MUST use `stroke="currentColor"` /
   `fill="currentColor"` so they pick up the parent button's text
   colour. Hard-coded fills (or PNG-backed SVGs) break this — those
   should be hand-edited (see `// HAND-EDITED` markers in
   `src/components/icons/ds/`) before being shipped.
4. **At authoring time.** When you add a hover that flips the
   background to a dark fill (`hover:bg-primary`, `hover:bg-corp-black`,
   `hover:bg-corp-accent`), pair it with `hover:text-primary-foreground`
   (or `hover:text-[#F8F8FF]`) on the same element. ESLint §4a (future)
   will flag the unpaired form.

### 4.1 Primary Action Buttons

```
Classes: px-6 py-3 rounded-full bg-[#594CE8] text-[#F8F8FF] text-[14px] font-[600]
         hover:bg-[#4D41C9] transition-colors shadow-card
```

- Always `rounded-full` (pill shape)
- Always `shadow-card` for elevation
- Text colour: **`#F8F8FF`** (Violete White) — never pure white
- With icon: `flex items-center gap-2`, icon size 16px
- FAB (floating action): `w-12 h-12 rounded-full` with `shadow-card shadow-[#594CE8]/20`

### 4.2 Secondary (Outline) Buttons

```
Classes: px-6 py-3 rounded-full border border-[#E1DBFF] dark:border-[#323052]
         text-[#594CE8] dark:text-[#E1DBFF] text-[14px] font-[600]
         hover:bg-[#F5F3FF] dark:hover:bg-[#1A1835] transition-colors
```

### 4.3 Ghost Buttons

```
Classes: px-6 py-3 rounded-full text-[#676597] dark:text-[#C7C7DF] text-[14px] font-[600]
         hover:bg-[#F5F3FF] dark:hover:bg-[#1A1835]
         hover:text-[#594CE8] dark:hover:text-[#E1DBFF] transition-colors
```

Icon-only ghost: `w-10 h-10 rounded-full` with same hover pattern.

### 4.4 Toggle Switch

```
Track (active):   w-12 h-7 rounded-full bg-[#594CE8] shadow-inner
Track (inactive): w-12 h-7 rounded-full bg-[#C7C7DF] dark:bg-[#46446C] shadow-inner
Thumb:            w-5 h-5 bg-white rounded-full shadow-sm
                  absolute top-1 left-1
                  Active: translate-x-5
                  Inactive: translate-x-0
                  transition-transform duration-300
```

### 4.5 Theme Toggle Button (Sidebar Footer)

```
Classes: w-full flex items-center justify-center space-x-2 py-3 px-4
         rounded-[12px] bg-[#F5F3FF] dark:bg-[#1A1835]
         text-[#594CE8] dark:text-[#E1DBFF] font-[600] text-[14px]
         transition-colors shadow-card
```

---

## 5. Menus & Segmented Controls

### 5.1 Action Popover (Level 2)

```
Container: w-64 bg-white dark:bg-[#1A1835]
           border border-[#E1DBFF] dark:border-[#323052]
           rounded-[12px] p-2 shadow-card-lg
Inner items: w-full flex items-center space-x-3 px-3 py-3 rounded-[8px]
             text-[15px] font-[600]
             hover:bg-[#F5F3FF] dark:hover:bg-[#323052] transition-colors
Icon colour: text-[#594CE8]
```

### 5.2 Segmented Control

**Shape — full pill (999 px).** Both the track and the active-segment
chip are `rounded-full`. This is non-negotiable across the app: every
segmented control renders as a pill-on-pill, never square or partially
rounded. The reference is the Logical Action control in the System
Update node modal.

```
Track:   inline-flex h-10 items-center justify-center
         rounded-full bg-[#F5F3FF] p-1
         shadow-[inset_0_2px_4px_0_rgb(0_0_0_/_.05)]
Inactive segment: px-4 py-1.5 rounded-full text-[14px] font-[600]
                  text-[#676597] hover:text-[#10141A]
Active segment:   px-4 py-1.5 rounded-full text-[14px] font-[600]
                  bg-white text-foreground
                  shadow-[0_1px_2px_rgba(16,20,26,0.08)]
Label (above): text-[12px] font-[800] uppercase tracking-[0.1em]
               text-[#676597] ml-2 mb-2
```

**Rules.**

- Track uses the canonical inset shadow so the well reads as pressed-in
  behind the active chip.
- Active state = white fill + subtle elevation. Do **not** use accent
  fill on the active chip — the Logical Action reference is the canonical
  visual and accent fill is reserved for primary CTAs.
- Inactive labels use violete-dark3 (`#676597`); active labels use
  `foreground` (`#10141A`).
- The primitive lives at `src/components/ui/tabs.tsx` (variant
  `segmented`, the default). Hand-rolled segments must mirror the same
  class string (`rounded-full` on both track + triggers, same inset +
  chip shadows).

### 5.3 Node Context Menu

```
Container: w-56 bg-white dark:bg-[#1A1835]
           border border-[#E1DBFF] dark:border-[#323052]
           rounded-[12px] p-2 shadow-card-lg
Items: w-full flex items-center justify-between px-3 py-2 rounded-[8px]
       text-[13px] font-[500] hover:bg-[#F5F3FF] dark:hover:bg-[#323052]
Icon:  text-[#676597] dark:text-[#918EB1], size 14px
Shortcut text: text-[#918EB1] text-[11px] font-[600]
Divider: h-px bg-[#E1DBFF] dark:bg-[#323052] my-1 mx-2
Delete item: text-[#C91E1C] hover:bg-[#FFF0F0] dark:hover:bg-[#351A1A]
Delete shortcut: text-[#C91E1C]/60
```

---

## 6. Surfaces & Cards

### 6.1 Standard Card (Level 1)

> **Cards do not use decorative borders.** Elevation is defined entirely by shadows.
> On hover, cards transition from `--card-shadow` to `--card-shadow-lg`.

```
Classes: bg-white dark:bg-[#14171E]
         rounded-[16px] p-6
         shadow-[var(--card-shadow)]
         hover:shadow-[var(--card-shadow-lg)] transition-shadow
```

### 6.2 Analytic / Metric Card

Content pattern:
- Header: 14px font-600, colour `#676597` / `#C7C7DF`, with chevron action button
- Value: 36px font-800, colour `#10141A` / white
- Trend indicator: 12px font-600, colour `#53C59D` (positive), `TrendingUp` icon 14px
- Mini sparkline: `w-24 h-8` gradient strip with bottom border

### 6.3 Feature Card (Hoverable)

```
Container: relative overflow-hidden, standard card classes
           group hover:shadow-[var(--card-shadow-lg)] transition-shadow cursor-pointer
Background icon: absolute top-0 right-0 p-6 opacity-[0.03] dark:opacity-10
                 group-hover:opacity-20 transition-opacity
                 w-24 h-24 text-[#594CE8]
Tag (solid badge): inline-block px-3 py-1 bg-[#594CE8] text-[#F8F8FF]
     rounded-full text-[10px] font-[700] uppercase tracking-widest
```

### 6.4 Agent Library Card

Content pattern:
- Title: 16px font-600
- Status dot: `w-8 h-8 rounded-[8px]` container with `w-2 h-2 rounded-full animate-pulse` dot
  - Error: bg `#FFF0F0` / `#C91E1C/20`, dot `#C91E1C`
- Description: 14px font-500, `line-clamp-2`
- Footer: `border-t border-[#F5F3FF] dark:border-[#323052]/50`, toggle + detail link

---

## 7. Alerts & Toasts

### 7.1 Premium Banners (16px radius)

All banners share: `rounded-[16px] p-6 shadow-card flex items-center gap-5`

**Icon container pattern:**
```
Outer: w-16 h-16 rounded-full bg-white dark:bg-[#10141A] shadow-sm
Inner: w-12 h-12 rounded-full [semantic-colour] text-[#F8F8FF] shadow-md
```

| Type | Light Gradient | Dark Gradient | Border | Icon BG |
|---|---|---|---|---|
| **Info / Success** | `from-[#E6E2FF] to-[#F5F3FF]` | `from-[#24224A] to-[#1A1835]` | `border-[#E1DBFF] dark:border-[#323052]` | `bg-[#594CE8]` |
| **Warning** | `from-[#FFEBD6] to-[#FFF9F0]` | `from-[#3D2C1D] to-[#241B12]` | `border-[#F2D86E]/30 dark:border-[#F09C4B]/30` | `bg-[#F09C4B]` |
| **Error** | `from-[#FFD6D6] to-[#FFF0F0]` | `from-[#3D1D1D] to-[#241212]` | `border-[#C91E1C]/30` | `bg-[#C91E1C]` |

Banner text:
- Title: 20px font-700
- Description: 14px font-500, colour `#676597` / `#C7C7DF`

### 7.2 Floating Toasts (12px radius)

Toasts use the **exact same gradient mapping** as banners but with:
- `rounded-[12px] p-4 shadow-card-lg`
- `flex items-start gap-4`
- Icon: 18px, no outer circle — just the icon directly
- Title: 14px font-700
- Description: 13px font-500, `leading-snug`

---

## 8. Selection & Radio Cards

### 8.1 Standard Selection Card (Inactive)

```
Classes: relative bg-white dark:bg-[#14171E]
         rounded-[16px] p-6 cursor-pointer
         shadow-[var(--card-shadow)]
         hover:shadow-[var(--card-shadow-lg)] transition-shadow
Indicator: absolute top-4 right-4, Circle icon 20px
           text-[#C7C7DF] dark:text-[#46446C]
```

### 8.2 Standard Selection Card (Active — Accent)

```
Classes: relative bg-[#F5F3FF] dark:bg-[#1A1835]
         rounded-[16px] p-6 cursor-pointer
         shadow-[var(--card-shadow)] ring-1 ring-[#594CE8]
         transition-shadow
Indicator: absolute top-4 right-4, CheckCircle2 icon 20px
           text-[#594CE8] fill-[#E1DBFF] dark:fill-[#323052]
Icon colour: text-[#594CE8]
```

### 8.3 Alternative Selection Card (Active — Orange/Custom)

```
Classes: bg-[#FFF9F0] dark:bg-[#3A2A1A]
         rounded-[16px] p-5 cursor-pointer
         shadow-[var(--card-shadow)] ring-1 ring-[#F09C4B]
         transition-shadow
```

### 8.4 App Context Cards (Smaller)

```
Standard: rounded-[16px] p-5, icon w-6 h-6
Title: 15px font-700
Description: 13px font-500 text-[#676597]
```

### 8.5 Model Tier Cards

- Standard card pattern with `flex flex-col`
- Icon pill: `w-8 h-8 rounded-full` with semantic background
- Title: 16px font-700
- Description: 13px font-500
- Footer: `border-t` with pricing info
- Active badge: `absolute top-0 right-0 bg-[#594CE8] text-[#F8F8FF] text-[9px] font-[800] uppercase tracking-widest px-3 py-1 rounded-bl-[8px]`

---

## 9. Modals & Overlays

### 9.1 Backdrop Overlay

```
Classes: absolute inset-0 bg-[#10141A]/20 backdrop-blur-sm z-10
```

### 9.2 Central Modal (Prompt Prep Agent)

```
Container: absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2
           w-[500px] bg-white dark:bg-[#1A1835]
           border border-[#E1DBFF] dark:border-[#323052]
           rounded-[24px] shadow-card-lg p-8
           flex flex-col items-center text-center
Header: flex items-start justify-between w-full mb-8
        Icon container: w-8 h-8 bg-[#F5F3FF] dark:bg-[#323052] rounded-[8px]
        Title: 15px font-700
        Subtitle: 12px text-[#676597]
        Close button: text-[#676597] hover:text-[#10141A] dark:hover:text-[#F8F8FF]
```

### 9.3 Modal Input Field

```
Container: relative w-full flex items-center
           bg-white dark:bg-[#10141A]
           border border-[#E1DBFF] dark:border-[#594CE8]/50
           rounded-[12px] p-1.5 shadow-inner
           focus-within:border-[#594CE8] focus-within:ring-1 focus-within:ring-[#594CE8]
Input: flex-1 bg-transparent border-none outline-none
       text-[#10141A] dark:text-[#F8F8FF] placeholder-[#918EB1]
       py-2 px-3 text-[14px] font-[500]
Send button: w-8 h-8 rounded-[8px] bg-[#F5F3FF] dark:bg-[#323052]
             text-[#918EB1]
Hint text: text-[11px] font-[500] text-[#918EB1]
           "Enter to send · Shift+Enter for new line"
```

### 9.4 Slide-Out Sidebar Panel

```
Container: absolute top-0 left-0 h-full w-[280px]
           bg-white dark:bg-[#14171E]
           border-r border-[#E1DBFF] dark:border-[#323052]
           shadow-[12px_0_48px_rgba(0,0,0,0.1)]
           flex flex-col
Search input: bg-[#F8F8FF] dark:bg-[#10141A]
              border border-[#E1DBFF] dark:border-[#594CE8]
              rounded-[8px] p-2 ring-1 ring-[#594CE8]/20
```

### 9.5 Integration List Panel (Stacked with sidebar)

```
Container: absolute top-0 left-[280px] h-full w-[360px]
           bg-white dark:bg-[#1A1835]
           border-r border-[#E1DBFF] dark:border-[#323052]
           shadow-[12px_0_48px_rgba(0,0,0,0.1)]
Category tag: px-2 py-0.5 rounded-[4px] bg-[#ECF5FF] text-[#0D4BA8]
              text-[10px] font-[700] uppercase
Integration item: flex items-center gap-3 p-2 rounded-[8px]
                  hover:bg-[#F5F3FF] dark:hover:bg-[#323052]
Integration icon: w-8 h-8 p-1.5 bg-white dark:bg-[#10141A]
                  border border-[#E1DBFF] dark:border-[#323052] rounded-[8px]
```

---

## 10. Data Variables & Inputs

### 10.1 Action Brief (Variable-Aware Textarea)

```
Container: bg-white dark:bg-[#14171E]
           border border-[#594CE8] rounded-[12px]
           min-h-[140px] p-4
           shadow-[0_0_0_2px_rgba(89,76,232,0.1)]
Hint: text-[12px] font-[500] text-[#676597]
      Keyboard hints styled as <kbd> elements:
      px-1.5 py-0.5 bg-[#F5F3FF] dark:bg-[#323052]
      rounded border border-[#E1DBFF] dark:border-[#46446C] shadow-sm
```

### 10.2 Intent Contract Box

```
Container: bg-[#ECF5FF] dark:bg-[#0D4BA8]/10
           border border-[#0D4BA8]/20 rounded-[12px] p-4
           flex items-start gap-3
Label: text-[11px] font-[800] uppercase tracking-widest text-[#0D4BA8]
Body:  text-[13px] font-[500] text-[#0D4BA8] dark:text-[#ECF5FF]
```

### 10.3 Available Data Panel

```
Container: w-[280px] bg-[#F8F8FF] dark:bg-[#10141A]
           border border-[#E1DBFF] dark:border-[#323052]
           rounded-[16px] p-4 shadow-sm
Section header: text-[11px] font-[800] uppercase tracking-[0.15em] text-[#676597]
                with Database icon w-4 h-4
Data categories: colour-coded dots w-2 h-2 rounded-full
  - FLOW: bg-[#594CE8]
  - TRIGGER: bg-[#F09C4B]
  - THINK OUTPUTS: bg-[#53C59D]
Category text: text-[13px] font-[600]
Expanded item: text-[13px] font-[500] text-[#676597]
               hover text: text-[#10141A] dark:text-[#F8F8FF]
               Plus icon on hover: text-[#594CE8]
Active section: bg-white dark:bg-[#1A1835] shadow-sm
                border border-[#E1DBFF] dark:border-[#323052]
```

### 10.4 AI Data Request Textarea

```
Container: bg-white dark:bg-[#14171E]
           border border-[#E1DBFF] dark:border-[#323052]
           rounded-[16px] p-5 shadow-card
Header: Sparkles icon w-4 h-4 text-[#594CE8]
        Label text-[11px] font-[800] uppercase tracking-[0.15em] text-[#676597]
Textarea: w-full bg-transparent border-none outline-none
          text-[#10141A] dark:text-[#F8F8FF]
          placeholder-[#C7C7DF] dark:placeholder-[#676597]
          text-[15px] font-[500] min-h-[60px] resize-none
Hotkeys: text-[12px] font-[500] text-[#676597]
         <kbd> elements same style as action brief
```

---

## 11. Agent Flow Nodes

### 11.1 Canvas Background

```
Container: bg-[#F8F8FF] dark:bg-[#10141A]
           border border-[#E1DBFF] dark:border-[#323052]
           rounded-[16px] shadow-inner
Dot grid:  opacity-20 dark:opacity-10
           radial-gradient(#676597 1px, transparent 1px)
           background-size: 24px 24px
```

### 11.2 Trigger Node

```
Container: bg-white dark:bg-[#14171E]
           border border-[#E1DBFF] dark:border-[#323052]
           rounded-[24px] w-[220px] shadow-card-lg
Eyebrow: text-[11px] font-[800] uppercase tracking-[0.15em] text-[#594CE8]
Icon pill: w-6 h-6 rounded-full bg-[#594CE8] shadow-md
           Inner icon: 12px white, fill-white
Title: 16px font-600
Tags: px-3 py-1 rounded-full (solid backgrounds, white text)
  - Event tag: bg-[#594CE8] text-[#F8F8FF] text-[12px] font-[600]
  - START tag: bg-[#53C59D] text-[#F8F8FF] text-[12px] font-[700]
               with Play icon 10px fill-[#F8F8FF]
```

### 11.3 Routine Node

```
Container: bg-white dark:bg-[#14171E] rounded-[16px] w-[240px]
           shadow-card-lg ring-1 ring-[#E1DBFF] dark:ring-[#323052]
           overflow-hidden
Top bar: h-[6px] w-full bg-gradient-to-r from-[#594CE8] to-[#0D4BA8]
Content: p-4 flex items-center gap-3
Icon: w-10 h-10 rounded-[10px] bg-[#F5F3FF] dark:bg-[#323052]
      text-[#594CE8] dark:text-[#E1DBFF]
Title: 15px font-700
Subtitle: 12px font-500 text-[#918EB1]
Chevron: 16px text-[#C7C7DF] dark:text-[#676597]
Output label: text-[11px] font-[600] text-[#918EB1]
```

### 11.4 Connection Ports

```
Input port:  w-4 h-4 rounded-full bg-[#594CE8]
             border-4 border-white dark:border-[#14171E]
             Positioned: absolute top-1/2 -translate-x-1/2 -translate-y-1/2
Output port: w-3 h-3 rounded-full bg-[#918EB1]
             border-[3px] border-white dark:border-[#14171E]
```

### 11.5 Connection Lines

```
Dashed line: background-image: linear-gradient(to right, #594CE8 50%, transparent 50%)
             background-size: 12px 2px
             background-repeat: repeat-x
             height: 3px, opacity-60
Flow dot:    w-3 h-3 rounded-full bg-[#594CE8]
             shadow-[0_0_8px_#594CE8]
             animate-[ping_2s_cubic-bezier(0,0,0.2,1)_infinite]
```

### 11.6 Clone Button (Floating beneath node)

```
Classes: flex items-center gap-2 px-4 py-2
         bg-white dark:bg-[#14171E]
         border border-[#E1DBFF] dark:border-[#323052]
         rounded-[8px] shadow-card
         text-[#676597] dark:text-[#C7C7DF] text-[13px] font-[600]
         hover:text-[#10141A] dark:hover:text-[#F8F8FF] transition-colors
```

---

## 12. Chat Conversation Flow

### 12.1 Prompt Input (Active State)

```
Container: relative flex items-center
           bg-white dark:bg-[#1A1835]
           border border-[#594CE8] rounded-[24px] p-2
           shadow-lg shadow-[#594CE8]/10
           ring-1 ring-[#594CE8]
Attachment icon: w-5 h-5 text-[#676597] ml-3 mr-3
Input: flex-1 bg-transparent border-none outline-none
       text-[#10141A] dark:text-[#F8F8FF]
       placeholder-[#676597] dark:placeholder-[#918EB1]
       py-3 px-2 text-[15px] font-[500]
Send button: w-10 h-10 rounded-full
             bg-[#10141A] dark:bg-white
             text-[#F8F8FF] dark:text-[#10141A]
             hover:bg-[#323052] dark:hover:bg-[#E1DBFF]
             shadow-md
```

### 12.2 Sub-options Row

```
Container: flex items-center gap-6 mt-4 px-6 text-[13px] font-[500] text-[#676597]
AI Model: Sparkles icon text-[#594CE8] + "Smart" + ChevronDown
Apps: Database icon + "16 apps connected"
Hover: hover:text-[#10141A] dark:hover:text-[#F8F8FF]
```

### 12.3 Conversation Container

```
Classes: bg-[#F8F8FF] dark:bg-[#10141A]
         border border-[#E1DBFF] dark:border-[#323052]
         rounded-[24px] p-8 space-y-8 shadow-inner
```

### 12.4 User Message Bubble

```
Alignment: flex gap-4 items-end justify-end
Bubble: bg-[#323052] text-[#F8F8FF] p-5
        rounded-[20px] rounded-tr-[4px]  ← sharp top-right corner (tail)
        max-w-[80%] shadow-card
Text: text-[15px] leading-relaxed font-[500] text-[#F8F8FF] (Violete White — never pure white)
Avatar: w-8 h-8 rounded-full overflow-hidden shadow-sm
        border border-[#E1DBFF] dark:border-[#14171E]
```

### 12.5 System / AI Message Bubble

```
Alignment: flex gap-4 items-start
Bot icon: w-8 h-8 mt-1, Vee triangle symbol
          text-[12px] font-black text-[#53C59D] tracking-widest
Bubble: bg-white dark:bg-[#14171E]
        border border-[#E1DBFF] dark:border-[#323052]
        text-[#10141A] dark:text-[#F8F8FF] p-5
        rounded-[20px] rounded-tl-[4px]  ← sharp top-left corner (tail)
        max-w-[80%] shadow-card
Text: text-[15px] leading-relaxed font-[500]
```

---

## 13. Global Styles & Utilities

### 13.1 Custom Scrollbar

```css
.asset-scrollbar::-webkit-scrollbar {
  width: 6px;
}
.asset-scrollbar::-webkit-scrollbar-track {
  background: transparent;
}
.asset-scrollbar::-webkit-scrollbar-thumb {
  background: #E1DBFF;
  border-radius: 8px;
}
.dark .asset-scrollbar::-webkit-scrollbar-thumb {
  background: #323052;
}
```

### 13.2 Dashed Connection Line

```css
.dashed-line {
  background-image: linear-gradient(to right, #594CE8 50%, transparent 50%);
  background-size: 12px 2px;
  background-repeat: repeat-x;
}
```

### 13.3 CSS Shadow Variables

```css
:root {
  --card-shadow: 0 1px 3px rgba(0,0,0,0.04), 0 1px 2px -1px rgba(0,0,0,0.04);
  --card-shadow-lg: 0 4px 6px -1px rgba(0,0,0,0.05), 0 2px 4px -2px rgba(0,0,0,0.05);
}

.dark {
  --card-shadow: 0 1px 3px rgba(0,0,0,0.4), 0 1px 2px -1px rgba(0,0,0,0.4);
  --card-shadow-lg: 0 4px 6px -1px rgba(0,0,0,0.5), 0 2px 4px -2px rgba(0,0,0,0.5);
}
```

### 13.4 Sidebar Navigation Item

```
Active:   bg-[#F5F3FF] dark:bg-[#1A1835] text-[#594CE8] dark:text-[#E1DBFF]
          Icon strokeWidth: 2.5
Inactive: text-[#676597] dark:text-[#918EB1]
          Icon strokeWidth: 2
Hover:    bg-white dark:bg-[#1A1835]/50
          text-[#10141A] dark:text-[#F8F8FF]
All:      w-full flex items-center space-x-3 px-4 py-3 rounded-[12px]
          transition-colors text-[14px] font-[600]
```

#### Critical Rule: Two-Tone Sidebar Icons

> **The side menu has exactly two icon colours. Every glyph in every
> nav row must be one of:**
> - **Inactive:** `#676597` (`--corp-violet-dark3` /
>   `text-corp-violet-dark3`) — the same value as the row's text
>   colour, so glyph + label read as a single unit.
> - **Active:** `#594CE8` (`--corp-accent` / `text-corp-accent`)
>   paired with `#F5F3FF` (`--corp-violet-white2`) row background.
>
> Anything else in the sidebar — `text-muted-foreground` defaults from
> shadcn (`#676597` is close but theme drift can push it), `#C7C7DF`
> from the older `--corp-violet-gray` constant (reads as disabled),
> or per-icon hardcoded hex — is a violation. Two enforcement
> points:
>
> 1. `src/components/layout/VeeIcons.tsx` exports `ICON_ACTIVE` /
>    `ICON_INACTIVE` constants resolving to the canonical CSS vars.
>    Sidebar nav entries that pass a `color` prop to icons MUST
>    consume these constants (not the hex literal).
> 2. `src/index.css` has a base-layer rule that forces
>    `[data-sidebar=menu-button] svg { color: hsl(var(--corp-violet-dark3)); }`
>    and the active variant to `--corp-accent`. This catches
>    third-party icons (lucide-react, brand SVGs) that default to
>    `currentColor` so the rule lands without per-icon overrides.

### 13.5 Section Category Labels

```
Classes: px-3 py-2 text-[11px] font-[800] uppercase tracking-[0.1em] text-[#676597]
Spacing: mb-2, between groups: mt-6
```

---

## 14. Dark Mode Background

The dark mode uses an inline SVG background with purple/violet gradient blobs:

- Base: `#10141A` fill with `rx="25"` rounded rect
- **Gradient blobs** using `feGaussianBlur` with `stdDeviation="116.406"`:
  - Purple blob (`#A855F7`) — top region
  - Deep violet blobs (`#8B22EE`, `#8B38F8`) — mid region with `mix-blend-mode: color`
  - Magenta blob (`#D946EF`) — center
  - Deep purple blob (`#7513DE`) — lower left
- **Accent glow**: `#594CE8` rectangle `707×233` with `rx="100"`, opacity 0.4, blurred with `stdDeviation="50"`
- All blobs use `colorInterpolationFilters="sRGB"` for correct colour blending

Light mode uses an external SVG background image loaded from `/bg-gradient.svg`.

Both backgrounds are:
- `fixed inset-0 w-full h-full object-cover`
- `pointer-events-none select-none z-[-1]`
- `min-height: 100vh, min-width: 100vw`

---

## 15. Custom Icons

### 15.1 Brand icon set (canonical)

Every icon in the branded set lives under `src/components/icons/ds/`. These are **opinionated brand marks, not tintable glyphs** — the designer's colour choices (accent `#594CE8`, violete-gray `#918EB1`, health greens `#60BE54`, error reds `#C81C1B`) are baked into the SVG so the glyph and the colour read as one design decision.

**Import path:**

```tsx
import { Plus, Users, X, Target, Search } from "@/components/icons/ds";
```

**Sizing:** pass `className="h-4 w-4"` as you would with a Lucide icon. The generated components forward all SVG props, so `className`, `aria-hidden`, `role`, `onClick`, etc. all work.

**What's in the set:** 80 icons covering the app's most-used glyphs — navigation (`ArrowLeft`, `ArrowRight`, `ChevronDown` / `ChevronUp` / `ChevronLeft` / `ChevronRight`), actions (`Plus`, `X`, `Check`, `Edit`, `Trash2`, `Copy`, `Send`), content (`FileText`, `Image`, `Video`, `Link`, `Paperclip`), people (`User`, `Users`), status (`AlertCircle`, `AlertTriangle`, `Info`, `XCircle`), objects (`Building`, `Building2`, `Package`, `Briefcase`, `Globe`, `Mail`, `Phone`, `Calendar`, `Clock`), and so on. The authoritative list is whatever `src/components/icons/ds/index.ts` exports.

**Rule: do NOT import these 80 names from `lucide-react`.** The ESLint rule in `eslint.config.js` (`§23a`) blocks it — any such import fails CI. This protects the branded glyphs from being silently replaced by the generic Lucide version in a new PR.

**Adding a new icon:**

1. Append the SVG to `/Users/theprestigeceo/Desktop/Icon replacements.txt` in the `Name<TAB><svg>...</svg>` format (or the quoted multi-line format — the parser accepts both).
2. Run `node scripts/generate-ds-icons.mjs`. A new file appears under `src/components/icons/ds/`, the barrel `index.ts` is regenerated, and the ESLint rule picks up the new name on next lint.
3. Swap any existing `lucide-react` imports for that name with `node scripts/swap-lucide-imports.mjs`.

**Icons NOT in the set** are still allowed from `lucide-react` — the set is a living list, not an exhaustive catalogue. Common names still on Lucide today: `Loader2` (the spinner is deliberately unbranded), `Heart`, `ShieldCheck`, `UserPlus`, etc.

### 15.2 Custom Send Icon

Custom SVG send icon (arrow pointing right with horizontal line):
```
viewBox="0 0 24 24", fill="currentColor"
Path: M18.07 8.50989L9.51002 4.22989C3.76002 1.34989...
```

### 15.3 Vee Logo Mark

Triangle-based logo with four segments:
```
Full triangle: path "M20 35L5 10H35L20 35Z"
Left half: fill #C7C7DF
Bottom-left: fill #594CE8
Bottom-right: fill #323052
Foreground adapts: fill white (dark) / #10141A (light)
```

---

## 16. App Shell & Page Header

The app shell is the persistent chrome that wraps every authenticated page: left sidebar (§13.4), an optional top bar, and the page content area. This section standardises the page-level scaffolding *inside* the content area so every screen announces itself the same way.

### 16.1 Page header pattern

Every top-level page opens with a four-slot header that sits at the top of the content area, directly below any breadcrumb:

```
┌───────────────────────────────────────────────────────────────┐
│  EYEBROW                                         [Action btn] │  ← optional
│  Page title (H2)                                 [⋯ menu]     │
│  One-line supporting description.                             │  ← optional
│                                                               │
│  <tab strip or filter row>                                    │  ← optional
└───────────────────────────────────────────────────────────────┘
```

**Classes:**

- Container: `flex flex-col gap-3 pb-6 border-b border-[#E1DBFF]`
- Eyebrow (optional): `text-[12px] font-[700] uppercase tracking-[0.1em] text-[#676597]`
- Title: `text-[40px] font-[800] text-[#10141A] leading-[1.1]` (H2 from §1)
- Description (optional): `text-[14px] font-[500] text-[#676597] max-w-[640px]`
- Actions row: `flex items-center gap-2` — primary CTA (§4.1), secondary (§4.2), overflow `⋯` menu (§5.1)

**Rule:** no page uses `<h1 text-3xl>` or similar. Page titles are always H2-sized (40/800). The app reserves H1 (60/800) for marketing and hero surfaces only.

### 16.2 Breadcrumbs

For nested pages (e.g. `Settings › Teams › Engineering`):

- Container: `flex items-center gap-2 text-[12px] font-[500] text-[#676597] mb-3`
- Separator: `ChevronRight` from lucide-react, `h-3 w-3 text-[#918EB1]`
- Last crumb (current page): `text-[#10141A] font-[600]` — not a link
- Previous crumbs: `hover:text-[#594CE8] transition-colors` links

### 16.3 Top bar (optional)

For pages with workspace-level switchers (team picker, environment toggle, search):

- Container: `flex items-center justify-between h-14 px-6 border-b border-[#E1DBFF] bg-[#F8F8FF]`
- Left: breadcrumb or back button (§4.3 ghost)
- Right: search (`rounded-[12px]`), notifications, user avatar

---

## 17. Tables & Data Grids

Tables are used for member lists, audit logs, API keys, observability rows, and any other dense tabular data. This spec replaces every ad-hoc `<table>` in the codebase.

### 17.1 Structure

```
┌─────────────────────────────────────────────────────────┐
│ COLUMN A       │ COLUMN B     │ COLUMN C       │     ⋯ │  ← header row
├─────────────────────────────────────────────────────────┤
│ Value          │ Value        │ Value          │   menu │  ← data row
│ Value          │ Value        │ Value          │   menu │
└─────────────────────────────────────────────────────────┘
```

### 17.2 Classes

- Table wrapper: `rounded-[16px] border border-[#E1DBFF] bg-[#F8F8FF] shadow-[var(--card-shadow)] overflow-hidden`
- `<thead>`: `bg-[#F5F3FF] sticky top-0 z-10`
- Header cells: `text-[12px] font-[600] uppercase tracking-[0.1em] text-[#676597] px-4 py-3 text-left`
- Row: `border-b border-[#E1DBFF] last:border-b-0 hover:bg-[#F5F3FF] transition-colors`
- Data cells: `text-[14px] font-[500] text-[#10141A] px-4 py-4 align-middle`
- Subtle secondary text in cells: `text-[13px] font-[500] text-[#676597]`
- Row height: min `56px` (avatar rows); `48px` compact.
- `⋯` menu column: right-aligned, fixed `w-[48px]`, button is §5.3 ghost icon button.

### 17.3 Row selection

When selection is supported:

- Checkbox column leftmost, `w-[40px]`, checkbox from §25.
- Selected row: `bg-[#E1DBFF]/30`, checkbox accent-filled.
- Bulk action bar appears above the table on any selection: `rounded-[12px] bg-[#10141A] text-[#F8F8FF] px-4 py-3 flex items-center gap-3`.

### 17.4 Empty & loading states

- Empty table: render §18 empty state inside the table wrapper with the same radius; do not leave a headers-only table.
- Loading: render §19 `table-row` skeletons at row height for 3–5 rows.

### 17.5 Sortable columns

- Sort affordance: label + `ArrowUpDown` (unsorted) / `ArrowUp` / `ArrowDown` (active) icon at `h-3 w-3` inline, `text-[#918EB1]` unsorted, `text-[#594CE8]` active.
- Whole header cell is the click target.

---

## 18. Empty States

Every list, table, filter result, and zero-data surface uses this pattern. No more "No items found." strings floating in the middle of a page.

### 18.1 Structure

```
       [ illustration or icon ]
       Title (H3)
       One or two lines of muted body copy explaining why
       it's empty and what the user can do.
       [ primary CTA ]   [ secondary, optional ]
```

### 18.2 Classes

- Container: `flex flex-col items-center justify-center gap-4 text-center max-w-[420px] mx-auto py-16 px-6`
- Icon/illustration wrapper: `w-16 h-16 rounded-full bg-[#F5F3FF] flex items-center justify-center` with an icon at `h-7 w-7 text-[#594CE8]`
- Title: `text-[22px] font-[600] text-[#10141A]` (H3)
- Body: `text-[14px] font-[500] text-[#676597] leading-[1.5]`
- Action row: `flex items-center gap-2 mt-2` — primary (§4.1), optional secondary (§4.2)

### 18.3 Variants

- **Zero-data** (brand-new workspace with nothing yet): illustration, encouraging copy ("Let's get started"), single prominent CTA.
- **Filtered-empty** (user's filters cleared the list): `Search` icon, neutral copy ("No matches for *foo*"), secondary "Clear filters" action.
- **Error-empty** (fetch failed): `AlertTriangle` icon, red gradient background on the icon wrapper (`bg-gradient-to-br from-[#FFD6D6] to-[#FFF0F0]`), copy + retry button.

Never mix zero-data and filtered-empty copy — the two states exist for different reasons and users need to know which they're in.

---

## 19. Skeleton & Loading

Skeletons replace "Loading…" spinners for any view where the layout is known ahead of data arrival. Use the spinner (§25.10 Progress) only for indeterminate backend work where no layout can be predicted.

### 19.1 Base

- Base class: `bg-[#F5F3FF] animate-pulse rounded-[8px]`
- Dark mode: `bg-[#1A1835]` on top of dark surface.

### 19.2 Variants

| Variant | Dimensions | Usage |
|---|---|---|
| `line` | `h-4 w-full rounded-[4px]` | text placeholder |
| `line-sm` | `h-3 w-[60%] rounded-[4px]` | subtitle/caption |
| `avatar` | `h-10 w-10 rounded-full` | user avatar |
| `avatar-sm` | `h-8 w-8 rounded-full` | inline avatars |
| `card` | `h-32 w-full rounded-[16px]` | card placeholder |
| `stat` | `h-24 w-full rounded-[16px]` | stat card placeholder |
| `table-row` | `h-14 w-full rounded-[8px]` | table row placeholder |
| `thumbnail` | `h-20 w-20 rounded-[12px]` | media thumbnail |

### 19.3 Rules

- Never crossfade skeleton → content. Hide skeleton when data arrives; React's reconciler handles the paint.
- Minimum display time: 200ms. If data arrives faster, the skeleton flashes; debounce the query state.
- Maximum display time: 3s before falling back to §18 error-empty.

---

## 20. Stepper & Wizard

Used by `StarFormDialog`, Onboarding, ICP builder, Setup, and any multi-step flow.

### 20.1 Structure

```
  ●───────────○───────────○───────────○
  Step name   Step name   Step name   Step name
  (active)    (pending)   (pending)   (pending)
```

### 20.2 Circle states

- **Active** (current step): `h-7 w-7 rounded-full bg-[#594CE8] text-[#F8F8FF] text-[12px] font-[700] flex items-center justify-center ring-4 ring-[#E1DBFF]`
- **Complete**: `h-7 w-7 rounded-full bg-[#594CE8] text-[#F8F8FF] flex items-center justify-center` with `Check` icon at `h-4 w-4`
- **Pending**: `h-7 w-7 rounded-full bg-[#F8F8FF] text-[#918EB1] text-[12px] font-[600] flex items-center justify-center border border-dashed border-[#E1DBFF]`

### 20.3 Connector line

- Between circles: `flex-1 h-px bg-[#E1DBFF]` (pending) or `bg-[#594CE8]` (complete).
- Dashed variant (for optional steps): `border-t border-dashed border-[#E1DBFF]`.

### 20.4 Step label

- Below each circle, centered: `text-[12px] font-[600] text-[#10141A]` (active/complete) or `text-[#918EB1]` (pending).
- Active step gets the step name *also* displayed in the modal title (see §9.2), so the user has two cues.

### 20.5 Navigation

- "Back" uses §4.2 secondary button, leftmost in footer.
- "Next" / "Finish" uses §4.1 primary, rightmost.
- Disabled "Next" when current step is invalid — no silent no-op.

---

## 21. Stat & Metric Cards

Used for Star Registry metrics bar, Analytics dashboards, Observability headline numbers.

### 21.1 Structure

```
┌──────────────────────────┐
│ EYEBROW                  │
│                          │
│  1,247                   │  ← value, 40/800
│  ▲ 12.3% vs last 7d      │  ← delta row
└──────────────────────────┘
```

### 21.2 Classes

- Container: `rounded-[16px] p-6 bg-[#F8F8FF] border border-[#E1DBFF] shadow-[var(--card-shadow)] flex flex-col gap-3`
- Eyebrow: `text-[12px] font-[700] uppercase tracking-[0.1em] text-[#676597]`
- Value: `text-[40px] font-[800] text-[#10141A] leading-[1]`
- Delta row: `flex items-center gap-1.5 text-[13px] font-[600]`
- Delta up (good): `text-[#53C59D]` + `TrendingUp` icon `h-3.5 w-3.5`
- Delta down (bad): `text-[#C91E1C]` + `TrendingDown` icon
- Delta neutral: `text-[#676597]` + `Minus` icon

### 21.3 Variants

- **Ghost stat**: no border, no background — used when the card sits inside another card (e.g. modal).
- **Sparkline stat**: add an inline 48px-high sparkline below the delta row using §23 chart tokens.

### 21.4 Rules

- Never put more than 4 stat cards in a horizontal row at desktop widths. Beyond 4, wrap to a new row.
- The eyebrow is **mandatory** — a bare number with no label is forbidden.

---

## 22. Filter Chips

Segmented filter controls used above lists, tables, and galleries (Discover, Observability, Integrations, Star Registry).

### 22.1 Classes

- Container: `flex flex-wrap items-center gap-2`
- Chip (unselected): `rounded-full px-3 py-1.5 text-[12px] font-[600] bg-[#F5F3FF] text-[#323052] border border-[#E1DBFF] hover:bg-[#E1DBFF] transition-colors`
- Chip (selected): `rounded-full px-3 py-1.5 text-[12px] font-[600] bg-[#594CE8] text-[#F8F8FF] border border-transparent`
- Removable chip (applied filter): adds `gap-1.5` + `X` icon at `h-3 w-3` on the right; the X is its own clickable target (`hover:bg-[#4D41C9] rounded-full`).

### 22.2 Count badge on a chip

- `ml-1 rounded-full bg-[#10141A]/20 px-1.5 text-[11px] font-[700]` — used for "Tag (12)" affordances.

### 22.3 "Clear all" affordance

- When any filter is active, render a §4.3 ghost button at the end of the chip row labelled "Clear all" with an `X` icon.

### 22.4 Rules

- Chips are mutually exclusive **within a group** by default. For multi-select groups, show the selected chips with a checkmark icon prefix.
- Never use a §8 selection card for a filter — selection cards are for high-stakes one-of-N decisions (a plan tier, a persona). Filters are always chips.

---

## 23. Charts & Data Visualisation

For ECharts wrappers in `analytics/`, `competitors/`, `dna/`, and the observability dashboards.

### 23.1 Theme tokens

Pass these into the ECharts theme or equivalent chart library config:

```ts
{
  axis: { lineStyle: { color: '#918EB1' }, axisLabel: { color: '#676597', fontSize: 12 } },
  splitLine: { lineStyle: { color: '#E1DBFF', type: 'dashed' } },
  textStyle: { fontFamily: 'Plus Jakarta Sans', color: '#10141A' },
  tooltip: {
    backgroundColor: '#F8F8FF',
    borderColor: '#E1DBFF',
    borderRadius: 12,
    textStyle: { color: '#10141A', fontSize: 13, fontWeight: 500 },
    extraCssText: 'box-shadow: var(--card-shadow);'
  }
}
```

### 23.2 Series palette

Ordered palette for multi-series charts — use in this order so cross-chart consistency holds:

1. `#594CE8` (Accent)
2. `#53C59D` (Health Good End)
3. `#F09C4B` (Health Warning Start)
4. `#0D4BA8` (Blu)
5. `#A855F7` (Blob Purple)
6. `#C91E1C` (Health Critical Start) — reserve for negative series only
7. `#918EB1` (Violete Gray 2) — reserve for "other/benchmark" series

### 23.3 Chart container

- Wrapper: `rounded-[16px] p-6 bg-[#F8F8FF] border border-[#E1DBFF] shadow-[var(--card-shadow)]`
- Title: H3 pattern, `mb-1`
- Subtitle: `text-[13px] font-[500] text-[#676597] mb-4`
- Legend: below chart, `flex flex-wrap gap-3 text-[12px] font-[500] text-[#323052]`

### 23.4 Health-gradient usage

For gauges, single-value KPIs, and progress bars, use the §2.4 health gradients directly. Do not invent new colour scales for "good/bad" — the programme's colour semantics live in one place.

---

## 24. Command Palette

`Cmd+K` global search used across the app.

### 24.1 Container

- Modal wrapper: `rounded-[16px] bg-[#F8F8FF] shadow-[var(--card-shadow-lg)] w-[640px] max-h-[480px] overflow-hidden`
- Overlay: §9.1 modal overlay.

### 24.2 Search input

- `flex items-center gap-3 px-4 py-3 border-b border-[#E1DBFF]`
- Icon: `Search` at `h-4 w-4 text-[#918EB1]`
- Input: `flex-1 bg-transparent text-[14px] font-[500] text-[#10141A] placeholder:text-[#918EB1] outline-none`
- Keyboard shortcut hint on the right: `rounded-[4px] bg-[#F5F3FF] px-1.5 py-0.5 text-[11px] font-[600] text-[#676597] font-mono`

### 24.3 Result list

- List container: `max-h-[400px] overflow-y-auto p-2`
- Group heading: `text-[11px] font-[700] uppercase tracking-[0.1em] text-[#918EB1] px-2 py-2`
- Result item: `rounded-[8px] px-3 py-2 flex items-center gap-3 cursor-pointer`
- Active item (hover / keyboard-focus): `bg-[#F5F3FF]`
- Item icon: `h-4 w-4 text-[#594CE8]`
- Item title: `text-[14px] font-[500] text-[#10141A]`
- Item subtitle: `text-[12px] font-[500] text-[#676597]`
- Item shortcut hint (right-aligned): same pill style as the search-input shortcut hint.

### 24.4 Empty

- Use §18 empty state pattern scoped inside the palette — smaller (py-8 instead of py-16).

---

## 25. Secondary Primitives

Short canonical specs for the remaining shadcn primitives. Each includes a class string so the primitive can be implemented or fixed without interpretation.

### 25.1 Tooltip

- Content: `rounded-[8px] bg-[#10141A] text-[#F8F8FF] text-[12px] font-[500] px-2.5 py-1.5 shadow-[var(--card-shadow)] max-w-[240px]`
- Arrow: 6px, same `#10141A` fill
- Delay: 200ms open, 0ms close

### 25.2 Popover

- Content: `rounded-[12px] bg-[#F8F8FF] border border-[#E1DBFF] shadow-[var(--card-shadow-lg)] p-4 w-auto`
- Used for rich overlays (filters, pickers). Simple label hints use Tooltip.

### 25.3 Sheet (side panel)

- Content: `bg-[#F8F8FF] shadow-[var(--card-shadow-lg)]` with side-aware radius:
  - `side="right"` or `"left"`: `rounded-none` on the flush edge, `rounded-l-[16px]` / `rounded-r-[16px]` on the inside edge.
  - `side="top"` or `"bottom"`: equivalent for vertical edges.
- Header: same pattern as §9 modal header.

### 25.4 Accordion

- Item: `border-b border-[#E1DBFF] last:border-b-0`
- Trigger: `flex items-center justify-between py-4 text-[14px] font-[600] text-[#10141A] hover:text-[#594CE8] transition-colors`
- Chevron: `h-4 w-4 text-[#918EB1] transition-transform` rotates 180° on open
- Content: `pb-4 text-[14px] font-[500] text-[#676597] leading-[1.5]`

### 25.5 Checkbox

- Box: `h-4 w-4 rounded-[4px] border border-[#E1DBFF] bg-[#F8F8FF] data-[state=checked]:bg-[#594CE8] data-[state=checked]:border-[#594CE8] transition-colors`
- Check icon: `h-3 w-3 text-[#F8F8FF]`
- Label (sibling): `text-[14px] font-[500] text-[#10141A]`
- Disabled: `opacity-50 cursor-not-allowed`

### 25.6 Radio

- Outer: `h-4 w-4 rounded-full border border-[#E1DBFF] data-[state=checked]:border-[#594CE8] bg-[#F8F8FF]`
- Inner dot: `h-2 w-2 rounded-full bg-[#594CE8]` rendered only when checked.
- Use §8 selection cards instead of bare radios for high-stakes one-of-N decisions.

### 25.7 Switch

- Track: `h-[22px] w-[40px] rounded-full bg-[#E1DBFF] data-[state=checked]:bg-[#594CE8] transition-colors`
- Thumb: `h-[18px] w-[18px] rounded-full bg-[#F8F8FF] shadow-[var(--card-shadow)] translate-x-[2px] data-[state=checked]:translate-x-[20px] transition-transform`

### 25.8 Avatar

- Root: `rounded-full flex items-center justify-center overflow-hidden bg-[#F5F3FF] text-[#323052] font-[600]`
- Sizes: `h-6 w-6 text-[11px]` (xs) / `h-8 w-8 text-[12px]` (sm) / `h-10 w-10 text-[14px]` (md, default) / `h-12 w-12 text-[16px]` (lg) / `h-16 w-16 text-[20px]` (xl)
- Fallback: first letters of display name, uppercase.

### 25.9 Separator

- Horizontal: `h-px w-full bg-[#E1DBFF]`
- Vertical: `w-px h-full bg-[#E1DBFF]`
- Dashed variant: replace `bg-*` with `border-t border-dashed border-[#E1DBFF]` (horizontal).

### 25.10 Progress

**Two variants.**

**A. Inline progress (`<Progress>`).** Thin bar used inline in tables,
card headers, and lists.

- Track: `h-2 w-full rounded-full bg-[#E1DBFF] overflow-hidden`
- Fill: `h-full rounded-full bg-[#594CE8] transition-[width] duration-300`
- For health gauges, use the §2.4 health gradient as the fill background instead of flat accent.

**B. Glass progress (`<GlassProgress>`).** Hero-level progress moments
(onboarding, launch overall, mission summary). Anatomy:

```
Shell:        relative h-[50px] w-full rounded-full
              bg-white/10 backdrop-blur-sm  (liquid-glass substrate)
Inner track:  absolute inset-y-[15px] inset-x-[14px] rounded-full
              overflow-hidden  (floats the fill inside the shell)
Fill gradient: linear-gradient(90deg,
                 #C92322 0%,
                 #F0A04D 34.13%,
                 #80C87D 66.83%,
                 #54BE8E 100%)
Chip:         absolute top-1/2 -translate-y-1/2 -translate-x-1/2
              h-10 px-4 rounded-full
              bg-white/60 backdrop-blur-[7.5px]
              border border-white/50
              shadow-[0_4px_8.6px_rgba(216,216,216,0.25)]
Chip icon:    Check, 16 px, stroke-[1.5], colour #60BE54
Chip label:   text-[13px] font-[600] text-[#141417]  ({pct}%)
```

**Rules.**

- Chip tracks the fill edge via `left: ${pct}%`. It's centred on that
  point so it straddles the boundary between "fill" and "empty", which
  matches the SVG reference.
- Fill transition is `transform: translateX(...)` (500 ms ease-out),
  not `width`, so the indicator animation stays GPU-accelerated.
- Use only one GlassProgress per surface — this is a hero pattern, not
  a list affordance.
- The primitive lives at `src/components/ui/glass-progress.tsx`.

### 25.11 ScrollArea

- Scrollbar track: `bg-transparent`
- Scrollbar thumb: `rounded-full bg-[#E1DBFF] hover:bg-[#918EB1] transition-colors`
- Scrollbar width: `w-1.5` (vertical) / `h-1.5` (horizontal). Shown on hover over the scroll container, fades out on idle.

### 25.12 Slider

- Track: `h-1 w-full rounded-full bg-[#E1DBFF]`
- Range (filled portion): `h-1 rounded-full bg-[#594CE8]`
- Thumb: `h-4 w-4 rounded-full bg-[#F8F8FF] border-2 border-[#594CE8] shadow-[var(--card-shadow)] focus-visible:ring-4 focus-visible:ring-[#E1DBFF]`

---

## 26. Page Container (PageShell)

The canonical wrapper for every authenticated page. Replaces the current 60+ ad-hoc `max-w-* mx-auto` patterns with one shared primitive.

### 26.1 Shell classes

- Outer: `min-h-screen bg-[#F8F8FF]`
- Inner: `max-w-[1440px] mx-auto px-6 md:px-10 lg:px-16 py-10 flex flex-col gap-8`

### 26.2 Slot structure

```tsx
<PageShell>
  <PageShell.Breadcrumb>...</PageShell.Breadcrumb>    {/* optional, §16.2 */}
  <PageShell.Header
    eyebrow="Settings"
    title="Teams"
    description="Sub-groups inside your workspace."
    actions={<Button>New team</Button>}
  />
  <PageShell.Tabs>...</PageShell.Tabs>                {/* optional, §5.2 */}
  <PageShell.Body>
    {/* page content */}
  </PageShell.Body>
</PageShell>
```

### 26.3 Width variants

- Default: `max-w-[1440px]`
- Narrow (prose pages like Settings sub-pages, Profile): `max-w-[960px]`
- Wide (canvases, observability grids): `max-w-none` — fills the viewport minus sidebar.

### 26.4 Vertical rhythm

- Gap between header → tabs → body: `gap-8`
- Gap between sections *inside* body: `gap-6`
- Gap between items *inside* a section: `gap-3` or `gap-4`

### 26.5 Rules

- Every authenticated page renders through `<PageShell>` — no bespoke top-level container on a page. Marketing pages are the single exception (they use §14 / marketing-shell patterns).
- `PageShell.Header` is mandatory. A page without a title is a design bug, not a style choice.

---

## 27. Motion & Animation

Motion in Vee is not decoration — it communicates **causation** (what triggered what), **hierarchy** (what is primary vs. secondary), and **continuity** (where a thing came from, where it went). Use motion to make the app feel tactile and alive; never to show off.

The stack is deliberate: **tailwindcss-animate** drives Radix-primitive state transitions (Dialog, Sheet, Tooltip, DropdownMenu, Accordion); **framer-motion** drives orchestration (route transitions, stagger, shared-layout indicators, exit animations). Don't mix both on the same element.

### 27.1 Duration scale

A five-rung ladder. Every `transition-duration` and every `motion.div` `duration` prop must pick one of these — no bespoke millisecond values.

| Token | ms | CSS var | Tailwind | Use for |
|---|---|---|---|---|
| `instant` | `0` | `--motion-duration-instant` | `duration-ds-0` | Reduced-motion fallback; nothing else. |
| `xs` | `120` | `--motion-duration-xs` | `duration-ds-xs` | Button press, focus ring, tooltip open. |
| `sm` | `180` | `--motion-duration-sm` | `duration-ds-sm` | **Default.** Hover, dropdown, tab crossfade, route transition, toast slide. |
| `md` | `240` | `--motion-duration-md` | `duration-ds-md` | Accordion, dialog entrance, sheet open. |
| `lg` | `320` | `--motion-duration-lg` | `duration-ds-lg` | Page-level stagger, first-paint orchestration. |
| `xl` | `480` | `--motion-duration-xl` | `duration-ds-xl` | Hero reveals, onboarding celebrations. Use sparingly. |

**Rule of thumb:** if the user triggered it, use `xs`–`sm`. If the system is asserting itself (route change, modal), use `md`. Anything longer is editorial.

### 27.2 Easing

Four named curves. Everything on the app uses one of these. No ad-hoc `cubic-bezier(0.1, 0.2, 0.3, 0.4)` in className strings.

| Token | `cubic-bezier(…)` | CSS var | Tailwind | Use for |
|---|---|---|---|---|
| `standard` | `0.2, 0.8, 0.2, 1` | `--motion-ease-standard` | `ease-ds-standard` | **Default.** Most in+out transitions. Snappy start, soft land. |
| `enter` | `0, 0, 0.2, 1` | `--motion-ease-enter` | `ease-ds-enter` | Things entering the view — dialog open, tab content mount. |
| `exit` | `0.4, 0, 1, 1` | `--motion-ease-exit` | `ease-ds-exit` | Things leaving — dialog close, toast dismiss. |
| `emphasize` | `0.2, 0, 0, 1` | `--motion-ease-emphasize` | `ease-ds-emphasize` | Celebratory / primary-action flourishes. Rare. |

**Spring (framer-motion only):** for physics-driven motion on draggable/interactive elements, use `{ type: 'spring', stiffness: 300, damping: 28 }` as the house preset. Don't invent new spring values without a written reason.

### 27.3 Reduced motion

Every animation must have a static fallback. The app respects `@media (prefers-reduced-motion: reduce)` globally — all duration tokens collapse to `0ms` under the query, and the `<MotionConfig reducedMotion="user">` wrapper at the app root tells framer-motion to honour the OS preference.

**Component-level rule:** if you write a custom animation (not via the tokens), wrap it in:

```tsx
const reduceMotion = useReducedMotion();
<motion.div animate={{ opacity: 1 }} transition={{ duration: reduceMotion ? 0 : 0.24 }} />
```

**Never** animate opacity from `0` → `1` if the reduced-motion fallback leaves the element invisible. Either animate `y` only, or make the static state the fully-visible state.

### 27.4 Orchestration & stagger

When multiple siblings animate together (lists, cards, metric tiles), stagger their entrance. The house values:

- **Stagger delay** — `60ms` between siblings (`delayChildren: 0.06`).
- **Max stagger** — cap at 8 siblings (after that, drop to `30ms` to avoid a >500ms total).
- **Direction** — first-painted element starts first. For horizontally-scrolled rows, stagger left-to-right; for grids, row-major.

```tsx
<motion.ul
  variants={{ show: { transition: { staggerChildren: 0.06 } } }}
  initial="hidden"
  animate="show"
>
  {items.map(item => <motion.li key={item.id} variants={itemVariants} />)}
</motion.ul>
```

### 27.5 Route transitions

Every authenticated page fades + lifts `8px` on mount (`duration-ds-sm`, `ease-ds-enter`). Exit is immediate — React Router unmounts the previous route, so there's nothing visible to animate out. Public/marketing routes may opt out by rendering outside `<PageTransition>` if editorial motion is already doing the work.

### 27.6 Interactive micro-motion

- **Buttons** — `active:scale-[0.97] transition-transform duration-ds-xs ease-ds-standard`. Press feedback, no hover scale (hover changes colour, not size).
- **Cards** — `hover:-translate-y-[2px] hover:shadow-card-lg transition-all duration-ds-sm ease-ds-standard`. Clickable cards lift; static surfaces don't.
- **Tabs** — content crossfades on switch (`duration-ds-sm`, `ease-ds-enter`). The active-indicator uses framer-motion's `layoutId` so it slides between triggers.
- **Accordion** — height animation (`duration-ds-md`, `ease-ds-standard`) handled by tailwindcss-animate via the `--radix-accordion-content-height` var. Content fades in alongside.
- **Toasts** — slide-in from the top-right (`y: -20 → 0`, `duration-ds-sm`, `ease-ds-enter`). Dismiss reverses with `ease-ds-exit`.
- **Dialog / Sheet** — scale-95 → 100 + fade (`duration-ds-md`, `ease-ds-enter`). Overlay fades alongside.
- **Dropdown / Tooltip / Popover** — fade + 4px directional slide (`duration-ds-xs`, `ease-ds-standard`).

### 27.7 Anti-patterns

- **No spinning logos, no bouncing CTAs.** `animate-bounce` is reserved for genuinely celebratory moments (first-ever star launched, onboarding completion); it is not a substitute for clear affordance.
- **No "scroll-triggered" marketing reveals in the authenticated app.** Users are here to work, not to be unveiled at.
- **No parallax.** One exception: the marketing-only Horizons page uses it editorially.
- **Never animate layout-shifting properties** (`width`, `height` on grid children, `margin`). If you need to animate size, use `transform: scale()` or animate a dedicated height var.
- **Don't animate more than three properties at once** on a single element. If you need more, you're probably animating the wrong primitive.

### 27.8 Rules

- Every duration and easing in a className or framer transition must resolve to a token in §27.1 / §27.2.
- Every custom animation must have a reduced-motion fallback.
- New primitives added to `src/components/ui/` must pick their motion from this section — no bespoke timings.
- ESLint §27a (future) will flag raw `duration-[420ms]`, `ease-[cubic-bezier(…)]` and `transition-duration: 0.23s` inline styles.

---

## Appendix: Quick Reference — Hex Colour Table

| Name | Hex | RGB |
|---|---|---|
| Black | `#10141A` | 16, 20, 26 |
| Accent | `#594CE8` | 89, 76, 232 |
| Accent Hover | `#4D41C9` | 77, 65, 201 |
| Violete | `#E1DBFF` | 225, 219, 255 |
| Violete Black | `#323052` | 50, 48, 82 |
| Violete Dark | `#46446C` | 70, 68, 108 |
| Violete Dark3 | `#676597` | 103, 101, 151 |
| Violete Gray | `#C7C7DF` | 199, 199, 223 |
| Violete Gray 2 | `#918EB1` | 145, 142, 177 |
| Violete Light | `#E1DBFF` | 225, 219, 255 |
| Violete White 2 | `#F5F3FF` | 245, 243, 255 |
| Violete White | `#F8F8FF` | 248, 248, 255 |
| Blu | `#0D4BA8` | 13, 75, 168 |
| Light Blu | `#ECF5FF` | 236, 245, 255 |
| Health: Critical Start | `#C91E1C` | 201, 30, 28 |
| Health: Critical End | `#F4AA50` | 244, 170, 80 |
| Health: Warning Start | `#F09C4B` | 240, 156, 75 |
| Health: Warning Mid | `#F2D86E` | 242, 216, 110 |
| Health: Warning End | `#8ADE63` | 138, 222, 99 |
| Health: Good Start | `#CEDC66` | 206, 220, 102 |
| Health: Good Mid | `#9FDC66` | 159, 220, 102 |
| Health: Good End | `#53C59D` | 83, 197, 157 |
| Health: Excellent Start | `#41E0A1` | 65, 224, 161 |
| Health: Excellent End | `#73CE86` | 115, 206, 134 |
| Dark Surface 1 | `#14171E` | 20, 23, 30 |
| Dark Surface 1.5 | `#1A1835` | 26, 24, 53 |
| Dark Info Gradient Start | `#24224A` | 36, 34, 74 |
| Dark Warning Gradient Start | `#3D2C1D` | 61, 44, 29 |
| Dark Warning Gradient End | `#241B12` | 36, 27, 18 |
| Dark Error Gradient Start | `#3D1D1D` | 61, 29, 29 |
| Dark Error Gradient End | `#241212` | 36, 18, 18 |
| Light Info Gradient Start | `#E6E2FF` | 230, 226, 255 |
| Light Warning Gradient Start | `#FFEBD6` | 255, 235, 214 |
| Light Warning Gradient End | `#FFF9F0` | 255, 249, 240 |
| Light Error Gradient Start | `#FFD6D6` | 255, 214, 214 |
| Light Error Gradient End | `#FFF0F0` | 255, 240, 240 |
| Delete Hover Light | `#FFF0F0` | 255, 240, 240 |
| Delete Hover Dark | `#351A1A` | 53, 26, 26 |
| Orange Selection Active Dark | `#3A2A1A` | 58, 42, 26 |
| Orange Accent | `#F09C4B` | 240, 156, 75 |
| Success Green | `#53C59D` | 83, 197, 157 |
| Blob Purple | `#A855F7` | 168, 85, 247 |
| Blob Deep Violet | `#8B22EE` | 139, 34, 238 |
| Blob Magenta | `#D946EF` | 217, 70, 239 |
| Blob Deep Purple | `#7513DE` | 117, 19, 222 |
