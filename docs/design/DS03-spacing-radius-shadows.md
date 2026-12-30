# DS03 — Spacing, Geometry and Elevation

Version: `automaktab-dark-2.0`; implemented specification pending exact-candidate visual/AT evidence. [DS00](DS00-overview.md), [colors](DS01-color.md) and [type](DS02-typography-writing.md) are authoritative together. Implementation owner: FE-01, with FE-02 owning app layout wiring.

## Spacing scale

Use a 4px-equivalent base with rem units; do not set a fixed root font size.

| Token | rem | 16px-root equivalent | Intent |
| --- | --- | --- | --- |
| `space.1` | .25 | 4px | Icon/text micro-gap |
| `space.2` | .5 | 8px | Related control gap |
| `space.3` | .75 | 12px | Compact cell/control padding |
| `space.4` | 1 | 16px | Card and mobile gutter |
| `space.5` | 1.25 | 20px | Related content group |
| `space.6` | 1.5 | 24px | Card/desktop group padding |
| `space.8` | 2 | 32px | Section separation |
| `space.10` | 2.5 | 40px | Major transition |
| `space.12` | 3 | 48px | Spacious section boundary |

Dense-data and off-grid adjustments use the remaining spacing tokens so no component hard-codes spacing: `space.1px` .0625rem, `space.2px` .125rem, `space.3px` .1875rem, `space.5px` .3125rem, `space.6px` .375rem, `space.7px` .4375rem, `space.10px` .625rem, `space.13px` .8125rem, `space.14px` .875rem, `space.15px` .9375rem, `space.18px` 1.125rem, `space.22px` 1.375rem, and `space.neg1px` -.0625rem (visually-hidden 1px inset). All `padding`, `margin`, `gap`, `inset`, `top/right/bottom/left` literals outside `:root` are replaced by these tokens; `0` and `auto` remain literals.

## Layout and density

Wide rail: 15rem (240px equivalent); mobile navigation is a named native drawer, not an icon-only permanent rail. Workspace is centred with max-width 100rem; page padding 1.5rem 2rem wide, 1.25rem 1rem ≤768px. The filter band is a panel card: five-column grid wide (date ×2, school ×2.2 min 19rem, branch ×1.1, surface ×0.9), switching by inline-size container query to two columns ≤1000px (school spans the row) and one column ≤600px; the summary footer wraps at narrow container widths. Narrative/financial explanation has readable max-width. Tables can remain dense, while receipt review totals get clear group separation.

At 1280/1440px show rail and expanded filter group; at 768px allow collapsed navigation and wrapping filter rows; at 360px stack controls and keep active filter count/reset visible. The 320px reflow test remains mandatory. Use content-driven breakpoints where real long-label testing proves necessary; these widths are evidence targets, not permission to clip between them.

Control heights: standard 2.5rem (40px), compact filter controls 2.25rem, `.small` table/nav actions 2rem (32px) only with sufficient hit area/spacing, prominent login/touch actions 2.75rem (44px) via coarse-pointer media query. A11Y-03 AA minimum is 24×24 CSS pixels or a documented allowed exception; 44px is a project preference. Controls may grow with text, errors and zoom; never hard-clip their content to the nominal height. Table rows start at 2.75rem and grow for wrapped labels. One layout handles minimum, typical and very large synthetic records.

## Radius, borders and shadows

| Role | Specification |
| --- | --- |
| `radius.control` | .625rem (10px equivalent) on buttons, inputs, selects, notices, data status |
| `radius.panel` | 1rem (16px) on panels, metrics band, filter band, login panel, drawer |
| `radius.compact` | .5rem (8px) on nav links, compact filter controls, small buttons, pagination inside filters |
| `radius.review` | .875rem (14px) on inline financial review surfaces; `.notice` uses .75rem |
| `radius.badge` | 999px pill on status badges and the environment tag |
| Divider | 1px `border.decorative`, not required identification |
| Control boundary | 1px `border.control`; semantic error boundary uses danger text color |
| Focus | 2px `focus.ring` (`#8DCDFF`), 2px opaque surrounding-surface offset (inputs and global controls) |
| Popover elevation | Opaque raised surface plus border; no `box-shadow` (no popover component is implemented and there is no shadow token) |
| Dialog elevation | Opaque raised surface plus border; no `box-shadow`; drawer backdrop uses `--backdrop-dialog` rgba(0,0,0,.7) |

Elevation on cards is surface contrast plus boundary, not black shadow on a dark canvas. Shadows are decorative and cannot be the only cue to a control or modal. The backdrop may dim context but modal text stays on an opaque measured surface. Measure composite colors when translucency is used.

## Layers and motion

Named layers: base 0, sticky page/filter 10, popover 20, modal backdrop 30, modal 40, transient status 50. Use a portal/native popover/dialog where needed to escape overflow containers; numbers alone cannot resolve stacking contexts. Sticky headers, banners and drawers must not obscure keyboard focus. Toasts must not hide financial review actions or be the only persistent result evidence.

State transitions: 150ms default, 200ms drawer/dialog maximum target; no orchestrated page-load choreography. Reduced motion removes nonessential animation while preserving status, focus and timing. Live pulse is optional and never the sole indicator. Avoid scrolling/fade transitions that displace financial controls during confirmation.

## Narrow data and validation

Tables retain true row/column relationships. On narrow screens choose a synchronized detail/card representation or clearly bounded table scroll for essential two-dimensional content. Essential-table exceptions do not permit unrelated page text/filter clipping. Show column headers/units and keep totals accessible. Avoid CSS reordering that contradicts reading/focus order.

Verify actual bounds and zoom at UX-R01 widths plus 320px, long labels, multiline helpers, error summaries, banners, modal combinations, touch and keyboard. Inspect focus outline clipping and open overlays. Required IDs: A11Y-03–07/09/10, UX-B08. No current layout measurements or visual captures exist.
