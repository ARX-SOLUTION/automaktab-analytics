# DS00 — Design System Overview

Version: `automaktab-dark-2.0`. Status: implemented token/design specification pending exact-candidate visual, accessibility and review evidence. Authority: latest user direction, 27 December 2026 — warm charcoal dark interface with coral primary actions, sky-blue links/chart and DM Sans, inspired by DataFast's visual clarity without copying its assets, branding or code. Supersedes the 5 October 2026 slate/tech-blue direction and the earlier light direction, while retaining domain, financial and accessibility requirements.

## Document map

| File | Owns |
| --- | --- |
| [DS01](DS01-color.md) | Primitive palettes, semantic roles and contrast pairs |
| [DS02](DS02-typography-writing.md) | Type hierarchy, formatting and product writing |
| [DS03](DS03-spacing-radius-shadows.md) | Spacing, layout, radii, borders, elevation and motion |
| [DS04](DS04-component-anatomy-behavior.md) | Anatomy, interactions, focus, data/financial state contracts |
| [DS05](DS05-controls-states.md) | Buttons, TextFields, Badges and Navigation state inventory |

Read with [product/architecture spec](../specs/2026-10-05-analytics-design.md) and [mandatory UX criteria](../ui-ux-requirements.md). DS describes a developer handoff, not a pixel clone of DataFast. No copied app screenshot, brand asset or visual PASS exists.

## Purpose and visual thesis

Operate-mode internal dashboard: users inspect reliable scope/freshness, drill into school structure, and deliberately review bookkeeping consequences. A warm charcoal canvas, slightly lighter rounded working panels, inset wells, restrained sky-blue links and chart series, and coral primary actions with dark labels support this work under a bold, tight DM Sans hierarchy. Dense information is acceptable; ambiguous status and financial shortcuts are not.

Original composition: 240-pixel navigation rail on wide screens with a three-bar brand mark, contextual page header, card-like filter band with a compact summary footer, primary working area and inline source-status context. Overview emphasizes a few actionable metrics; school pages prioritize school/branch/subject relationships; review pages prioritize consequences and blockers. At narrow widths use a named navigation drawer, stacked filters via container queries and readable tables/cards, not scaled-down desktop typography. These layout dimensions are implemented in the current candidate; exact-candidate visual/AT verification remains pending.

## System invariants

- Semantic tokens are the component API. Feature code uses `surface.panel`, `text.secondary`, `action.primary`, `state.danger`, not arbitrary palette hex values.
- One token/asset manifest version governs all screens. UX specifies; FE-01 is the sole implementation writer; changes require explicit version/handoff and affected review evidence.
- Dark is the only specified theme in this revision. System preference must not silently activate an unspecified light theme. Honor user font/contrast/forced-colors settings and reduced motion.
- Semantic text/icon labels accompany colors. Coral marks primary actions and the current navigation item; rose/red indicates an actual error or meaningfully overdue condition, not every unpaid balance; sky blue marks links, focus, selection and chart series. No color indicates trusted completeness.
- Sample data is persistently labeled. Unknown/partial/stale data never becomes zero or fresh because the screen refreshed.
- Native semantic controls, visible focus, readable financial units and progressive detail outrank decoration. No glass effects, neon glow or ornamental chrome; the trend chart's restrained two-stop alpha area fill is the only gradient and is a data graphic.

## Implementation manifest

FE-01 owns one versioned `apps/web/src/design/manifest.json` and the semantic custom properties in `apps/web/src/app/styles.css`. Manifest fields: design version, approval reference, DS source hashes, typography/assets with origin/license/hash, responsive/density/motion rules. DM Sans uses the self-hosted licensed variable file with a system fallback; icons are original inline SVG paths reviewed in this repository. Do not add another design-system document/token authority or ad hoc theme. `pnpm check:design-system` (and its unit test) enforces one product stylesheet, color literals only in `:root`, tokenized font sizes and spacing, no inline styles, DM Sans-only font assets, matching manifest/font/source hashes, `index.html` theme-color parity, and the same manifest version in all DS00–DS05 headers.

The package's earlier UX-02 paths are remapped to these DS docs and one manifest; do not introduce a second design-system document/token authority. Feature route registry changes stay FE-02-owned; shared read formats FE-03; financial adapters FE-16. Shared primitive ownership precedes feature parallelism.

## Acceptance and evidence

Map each implemented component/screen/state to UX-B01–08, A11Y-01–10 and UX-R01 as applicable. Test 200% text resize, 320-pixel reflow and 360/768/1280/1440 widths; keyboard, focus, AT, long labels and large synthetic balances. Contrast calculations in DS01 are specification evidence only; verify actual computed colors, overlays and states in the real render.

Every evidence record names candidate/build, contract/design versions, screen/state/criterion, synthetic fixture, OS/browser/AT/input/viewport/zoom/motion, expected/observed result and capture digest. No mandatory untested state is PASS. Exact-candidate Tester PASS and both current independent implementation reviews are required before product delivery. Participant tasks remain a separate launch gate.

## Open decisions

Product UI locale is Uzbek Latin (`uz-Latn`, manifest `locale`); the supported browser/AT matrix requires confirmation. Financial policies and principal grants remain the owning business/security decisions, not design defaults. Approval of earlier written DS revisions authorized the existing runtime; this 2.0 revision records the implemented candidate and does not itself certify delivery. Participant tasks remain a separate launch gate.
