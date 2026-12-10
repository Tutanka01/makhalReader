---
name: editorial-ui
description: >-
  Minimalist, anti-AI-slop UI design craft for MakhalReader. Enforce calm
  editorial restraint, Linear/Reeder/Things typography-first hierarchy, clean
  borders, single-column focus for onboarding, and strict design-token cohesion.
  Load before creating or refining any frontend view, modal, or onboarding flow.
---

# Editorial UI Craft — Anti-AI-Slop Ruleset

This skill defines the visual and interaction craft standard for MakhalReader,
synthesizing principles from calm software benchmarks (Linear, Reeder, Things,
Readwise Reader), Paul Bakaus's *Impeccable* anti-slop discipline (`quieter`,
`distill`, `onboard`), Anthony Hobday's visual restraint rules, and Emil
Kowalski's motion engineering.

## 1. Visual Identity & Tokens (MakhalReader)

MakhalReader is a **quiet reading instrument**, not a marketing SaaS dashboard.
Chrome must disappear so typography and content lead.

- **Surfaces**: Low-glare tinted neutrals (`bg-bg-base`, `bg-bg-surface`,
  `bg-bg-elevated`, `bg-bg-hover`). Never use pure `#000000` or `#FFFFFF`.
- **Typography**:
  - `font-serif` (`Lora`) for editorial display headings and article reading.
  - `font-sans` (`Inter`) for crisp UI controls, labels, and compact metadata.
  - `font-mono` (`JetBrains Mono`) strictly for real technical metadata:
    shortcuts, keyword rules, step counters, and tabular scores (`tabular-nums`).
  - Use `text-balance` on headings; never jump abruptly from `font-light` to `font-extrabold`.
  - **Never change `font-weight` on hover** (causes layout shift); shift color or surface instead.
- **Color Restraint (Monochrome + Single Accent)**:
  - Keep chrome strictly monochrome (`text-primary`, `text-secondary`, `text-muted`).
  - Use `bg-text-primary text-bg-base` for primary high-contrast monochrome CTAs
    in calm setup/modal flows, or `accent-blue` sparingly for active selection indicators.
  - Reserve semantic tones (`accent-green`, `accent-yellow`, `accent-red`) strictly
    for meaningful status/signal feedback — never as decorative card chrome.

## 2. Hard Anti-Slop Bans (Zero Tolerance)

Never ship any of these generic LLM UI tells:

1. **No ambient radial gradient blobs** or glowing backgrounds behind pages/heroes.
2. **No decorative graph-paper / dot-matrix CSS grids** behind layouts.
3. **No pulsing/bouncing animations** (e.g., pulsing radar rings, bounce easing).
4. **No marketing eyebrow pill badges** (`✨ 100% personnalisé · Zéro profil imposé`) above headings.
5. **No icon-in-colored-square-tile spam** on every card or list item. Icons are
   14–16px inline monochrome glyphs (`text-text-muted`), or omitted completely when text is clearer.
6. **No double-divides (Hobday's Rule)**: Never stack a distinct background fill +
   heavy border + drop shadow + inner card borders all at once. Prefer a single
   `rounded-lg border border-border-subtle bg-bg-surface` container with clean
   hairline dividers (`divide-y divide-border-subtle`).
7. **No gratuitous sidebars or fake live-preview widgets** competing with a focused task.
8. **No wall-of-forms modals**: Group settings into 2–3 crisp tabs or progressive disclosures.

## 3. Minimalist Onboarding Principles

When designing or refining setup flows, wizards, or empty states:

- **Single Centered Column**: Constrain to `max-w-[520px]`–`max-w-[560px]` with
  generous vertical breathing room on pure `bg-bg-base`.
- **Whisper-Quiet Chrome**: Top bar has only a subtle wordmark and minimal exit/theme
  controls — no sticky glass bar, no giant step-pill navbar, no rainbow progress gradient.
- **Hairline Progress**: A subtle segmented 2px progress bar (`bg-text-primary` over
  `bg-border-subtle`) and quiet tabular step count (`1 / 4`).
- **One Decision Per Screen**: Each step answers one clear question with a short
  editorial heading (3–6 words) and at most one concise sentence of context.
- **Scannable, Compact Controls**:
  - Prefer unified hairline-divided lists or compact matte toggles over bloated 2-column card grids.
  - Progressive disclosure: tuck power-user options (custom rules, boost/mute keywords,
    freeform instructions) behind a clean collapsible disclosure or subtle secondary block.
- **Effortless Skip & Keyboard Flow**: Always provide an immediate low-friction skip/close
  path, auto-focus the first input when appropriate, and keep transitions fast
  (`160–200ms`, `cubic-bezier(0.16, 1, 0.3, 1)`, respecting `prefers-reduced-motion`).

## 4. Pre-Ship Craft Checklist

Before finishing any UI change, verify:
- [ ] Every element earns its pixels — could anything be removed without losing function?
- [ ] Works seamlessly in both **dark** and **light** themes (`html[data-theme='light']`).
- [ ] Zero double-divides, zero glowing gradients, zero decorative icon boxes.
- [ ] Crisp alignment, `tabular-nums` on numbers, proper French typography (typographic apostrophe `’`, narrow non-breaking spaces before `:` / `?` where natural, calm human copy).
- [ ] Touch-friendly hit targets on mobile/tablet and clean keyboard focus rings (`focus-visible`).
