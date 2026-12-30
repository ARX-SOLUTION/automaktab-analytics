# DS01 — Color Primitives and Semantic Roles

Version: `automaktab-dark-2.0`; status: implemented token specification pending exact-candidate visual/AT evidence. Owner: UX; implementation owner: FE-01. [DS00](DS00-overview.md) governs use. Palettes are original token selections for the 27 December 2026 warm charcoal direction (inspired by DataFast's visual clarity), not proprietary DataFast assets, colors or source copied from its stylesheet.

## Primitive families

Lower steps are lighter within each family; only the steps below exist in `apps/web/src/app/styles.css`. Each step is the kebab-case custom property (`charcoal.50` → `--charcoal-50`); supporting neutrals and warm tints are `--neutral-*` and `--warm-*`. No product color literal exists outside `:root` in that stylesheet. A family is a source set, not permission to use every step directly. Components consume the semantic mappings below.

| Family | Defined steps (hex) |
| --- | --- |
| Charcoal (warm-neutral) | `charcoal.50 #F4F1EE`, `.200 #B3AFAA`, `.300 #9C9893`, `.350 #9A9691`, `.400 #737373`, `.500 #303030`, `.600 #2C2C2C`, `.700 #222222`, `.750 #1E1E1E`, `.800 #1C1C1C`, `.900 #1A1A1A`, `.950 #161616` |
| Coral (action/navigation) | `coral.300 #FF9C7C`, `.350 #FFC7B2`, `.400 #EF7B56`, `.500 #E16540`, `.600 #CD5836`, `.900 #33231E`, `.950 #1B0D07` |
| Sky (link/focus/series) | `sky.200 #A9DCFF`, `.300 #8DCDFF`, `.900 #22303A` |
| Mint (success) | `mint.200 #7AF0D3`, `.300 #5FE3BD`, `.900 #1E3532` |
| Amber (warning) | `amber.200 #F9D48A`, `.300 #F6C56A`, `.900 #383022` |
| Rose (danger) | `rose.200 #FFB3B3`, `.300 #FF8F8F`, `.900 #3D2525` |

Supporting primitives: black `#000000` (dialog backdrop at 70% alpha only, `--backdrop-dialog`); transparent; `rgba(141,205,255,.14)` (`--sky-bar-tint`, proportional ranking bar fill). Additional neutral interaction steps used by controls and borders: `#262626` disabled fill / row hover / nav hover, `#272727` rail divider, `#2A2A2A` pressed secondary fill / footer divider, `#333333` drawer border, `#363636` secondary hover, `#3A3A3A` strong divider / chart grid, `#3C3C3C` / `#3F3F3F` disabled control borders, `#4A4A4A` scrollbar, `#9C9C9C` / `#A3A3A3` hover control borders, `#96928D` disabled label. Warm tint surfaces: `#2F221E` (environment tag fill), `#4A352D` (environment tag border), `#4A2A1F` / `#FFE9DF` (text selection), `#211A1A` / `#4D3535` (error notice tint/border), `#231F18` / `#463B26` (blocker notice tint/border). Chart secondary series may use warning/success families, but each series label is distinct from product status meaning.

## Semantic mappings

| Role | Value | Usage |
| --- | --- | --- |
| `surface.canvas` | charcoal.900 `#1A1A1A` | Page ground |
| `surface.rail` | charcoal.950 `#161616` | Navigation rail and drawer ground |
| `surface.panel` | charcoal.700 `#222222` | Cards, panels, metric band, table body |
| `surface.inset` | charcoal.800 `#1C1C1C` | Table headers, notice wells, review panels, panel status strips |
| `surface.input` | charcoal.750 `#1E1E1E` | Inputs, selects, text areas |
| `surface.raised` | charcoal.600 `#2C2C2C` | Secondary buttons, total rows, table footers, pills, skeletons |
| `surface.hover` | `#363636` / `#262626` | Secondary-control hover / table-row hover / nav hover |
| `surface.active` | `#2A2A2A` | Pressed secondary control |
| `text.primary` | charcoal.50 `#F4F1EE` | Headings, values and body |
| `text.secondary` | charcoal.200 `#B3AFAA` | Helper, metadata, nav labels, field labels |
| `text.muted` | charcoal.300 `#9C9893` | Rail group labels, footnotes |
| `text.placeholder` | `#9A9691` | Placeholder only; never the label |
| `text.disabled` | `#96928D` | Readable inactive-control label on `#262626` |
| `text.onPrimary` | coral.950 `#1B0D07` | Label on coral primary fill |
| `border.decorative` | charcoal.500 `#303030` | Panel/card borders and row dividers; not required identification |
| `border.strong` | `#3A3A3A` | Inset control/notice/review boundary and chart grid |
| `border.control` | charcoal.400 `#737373` | Input/button boundary required for identification |
| `focus.ring` | sky.300 `#8DCDFF` | 2px ring with 2px offset; never clipped |
| `action.primary` / hover / active | coral.500 / .400 / .600 | Filled primary action, dark label; active `#CD5836` keeps 4.56:1 |
| `action.secondary` | raised fill, control border, primary text | Secondary controls; hover `#363636` / `#9C9C9C` |
| `action.link` | sky.300 `#8DCDFF` | Underlined inline links |
| `selection.background` / text | `#4A2A1F` / `#FFE9DF` | Text selection |
| `nav.current.background` / text / icon | coral.900 `#33231E` / `#FFE1D6` / `#FF9C7C` | Current navigation item + `aria-current=page` |
| `environment.tag.background` / border / text | `#2F221E` / `#4A352D` / `#FFC7B2` | Persistent environment/sample tag |
| `chart.series` / grid / crosshair / barFill | sky.300 `#8DCDFF` / `#3A3A3A` / `border.control` / `rgba(141,205,255,.14)` | Trend line, points, area fill (28% → 0% alpha gradient of series color), dashed Y-axis grid, hover crosshair, proportional ranking bars (hidden in forced-colors) |
| `state.success.text` / badge | mint.300 `#5FE3BD` / mint.200 on mint.900 | Confirmed/recorded/fresh paired with label/icon |
| `state.warning.text` / badge | amber.300 `#F6C56A` / amber.200 on amber.900 | Partial/stale/source limitation paired with explanation |
| `state.danger.text` / badge | rose.300 `#FF8F8F` / rose.200 on rose.900 | Actual error/overdue label; invalid input boundary uses rose.300 |
| `state.info.text` / badge | sky.200 `#A9DCFF` / sky.200 on sky.900 | Informational status; never a completeness guarantee |
| `action.disabled` | fill `#262626`, border `#3C3C3C`/`#3F3F3F`, label `#96928D` | Native disabled; no whole-control opacity |
| `notice.neutral` | inset fill, strong border | Non-alert informational notice |
| `notice.error` | `#211A1A` fill, `#4D3535` border | Error alert notice (`role=alert` or row error text) |
| `notice.blockers` | `#231F18` fill, `#463B26` border | Blocker list notice |

Danger badges use a tinted background with rose.200 text plus an icon/label; do not assume red text alone communicates overdue. Do not tint arbitrary transparent fills beneath text without measuring the resulting composite color. Required error input boundaries use rose.300 `#FF8F8F`, not a low-contrast dark-red border.

## Calculated specification pairs

WCAG sRGB relative-luminance calculation from the implemented token values, 27 December 2026; approximate ratios shown for handoff, acceptance uses the unrounded computed ratio. These opaque pairs were calculated; they do not certify rendered screens.

| Foreground / background | Ratio | Intended target |
| --- | --- | --- |
| charcoal.50 / canvas `#1A1A1A` | 15.47:1 | Ordinary text ≥4.5:1 |
| charcoal.50 / panel `#222222` | 14.14:1 | Ordinary text ≥4.5:1 |
| charcoal.50 / raised `#2C2C2C` | 12.41:1 | Ordinary text ≥4.5:1 |
| charcoal.200 / panel | 7.30:1 | Helper/metadata ≥4.5:1 |
| charcoal.200 / raised | 6.40:1 | Metadata ≥4.5:1 |
| charcoal.300 / rail | 6.31:1 | Rail labels ≥4.5:1 |
| `#9A9691` / input `#1E1E1E` | 5.67:1 | Placeholder ≥4.5:1 |
| `#96928D` / disabled `#262626` | 4.90:1 | Disabled label ≥4.5:1 |
| charcoal.400 / panel `#222222` | 3.36:1 | Required control boundary ≥3:1 |
| charcoal.400 / input `#1E1E1E` | 3.52:1 | Input boundary ≥3:1 |
| sky.300 / panel | 9.33:1 | Link/focus/series contrast |
| sky.300 / canvas | 10.20:1 | Link/focus contrast |
| coral.950 / coral.500 | 5.54:1 | Default primary action label ≥4.5:1 |
| coral.950 / coral.400 | 6.90:1 | Hover primary action label ≥4.5:1 |
| coral.950 / coral.600 | 4.56:1 | Pressed primary action label ≥4.5:1 |
| `#FFE1D6` / `#33231E` | 12.14:1 | Current nav label ≥4.5:1 |
| `#FF9C7C` / `#33231E` | 7.36:1 | Current nav icon ≥3:1 |
| `#B3AFAA` / rail `#161616` | 8.30:1 | Default nav label ≥4.5:1 |
| `#FFC7B2` / `#2F221E` | 10.28:1 | Environment tag ≥4.5:1 |
| `#FFE9DF` / `#4A2A1F` | 10.94:1 | Selected text ≥4.5:1 |
| `#7AF0D3` / `#1E3532` | 9.46:1 | Success badge ≥4.5:1 |
| `#F9D48A` / `#383022` | 9.18:1 | Warning badge ≥4.5:1 |
| `#FFB3B3` / `#3D2525` | 8.29:1 | Danger badge ≥4.5:1 |
| `#A9DCFF` / `#22303A` | 9.26:1 | Info badge ≥4.5:1 |
| mint.300 / panel | 10.01:1 | Success label ≥4.5:1 |
| amber.300 / panel | 9.93:1 | Warning label ≥4.5:1 |
| rose.300 / panel | 7.26:1 | Error/overdue label ≥4.5:1 |
| rose.300 / `#211A1A` | 7.80:1 | Error notice text ≥4.5:1 |
| amber.300 / `#231F18` | 10.24:1 | Blocker notice text ≥4.5:1 |

Disabled controls retain readable copy as a project choice, even where WCAG inactive-control exceptions apply. Do not label a preferred standard as an AA requirement. The decorative border is intentionally not a valid required-control boundary. Forced-colors mode uses system colors and retained native outlines; the trend area fill is hidden there and only the line/points remain.

## Verification

Apply A11Y-01/02 to actual default/hover/focus/pressed/selected/error/loading/disabled states, chart graphics, tooltips and overlays. Normal text ≥4.5:1; qualifying large text ≥3:1; necessary control/graphic information ≥3:1 with documented permitted exceptions. Chart series use labels, markers or patterns and synchronized table/text alternatives. Test at least three simultaneous series; unknown data creates a labeled gap, not a line to zero. The chart's translucent area gradient is a data graphic, not decoration; no other decorative gradient is introduced.

References: [W3C text contrast](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html), [non-text contrast](https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast.html), [repository criteria](../ui-ux-requirements.md). Any palette/semantic change creates a new manifest version and affected verification.
