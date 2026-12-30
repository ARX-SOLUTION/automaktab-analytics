# DS02 — Typography and Product Writing

Version: `automaktab-dark-2.0`. Implemented developer specification; [DS00](DS00-overview.md) defines authority and approval. Retain DM Sans with `system-ui, sans-serif` fallback. Font origin: [Google Fonts specimen](https://fonts.google.com/specimen/DM+Sans); self-hosted file, release, license and content hash are recorded in `apps/web/src/design/manifest.json`.

## Type roles

Use rem units against the user's default root font size; pixels below are 16px-root equivalents, not a fixed root override. The page title uses a bounded `clamp(1.75rem, 1.45rem + 1vw, 2.125rem)` between a readable narrow minimum and a tight extrabold wide maximum; all other roles use fixed rem sizes. A narrow layout changes structure, not readability.

| Role | Size / line-height | Weight | Use |
| --- | --- | --- | --- |
| `type.pageTitle` | clamp 1.75rem–2.125rem / 1.15 | 800, tracking -.035em | One page heading; balanced wrap |
| `type.sectionTitle` | 1.0625rem / 1.4 (`h2`); .9375rem / 1.4 (`h3`) | 700, tracking -.015em | Panel and section hierarchy |
| `type.metric` | 2.125rem / 1.1 (1.75rem ≤600px) | 800, tracking -.03em | Principal value with visible unit |
| `type.body` | .9375rem / 1.5 | 400 | Explanations and financial review |
| `type.control` | .8125rem / 1.25 | 600 (700 primary) | Buttons, nav, field labels (labels 600 secondary text) |
| `type.table` | .8125rem / 1.45 (headers .75rem / 600) | 400 | Dense but readable rows |
| `type.meta` | .8125rem / 1.45; small .75rem | 400–500 | Metadata, badges, footnotes |
| `type.code` | .8125rem monospace (`--type-code`) | 400 | Opaque IDs, safe request IDs only |
| `type.chartLabel` | .625rem wide / .75rem narrow ≤768px | 500 | SVG axis tick labels; never below .625rem |

Implementation tokens (`styles.css` `:root`): `--type-page-title`, `--type-section-title`, `--type-subsection-title`, `--type-metric`, `--type-metric-narrow`, `--type-body`, `--type-control`, `--type-input`, `--type-table`, `--type-table-head`, `--type-meta`, `--type-small`, `--type-micro`, `--type-overline`, `--type-brand`, `--type-login-title`, `--type-code`, `--type-chart-label`, `--type-chart-label-narrow`. Every `font-size` declaration uses one of these tokens.

Heading/body prose measures stay near 65–75 characters where practical (`.prose` max-width 72ch). Monetary review and errors use body/control roles, not tiny metadata. Essential units, status or blockers must not be visually demoted or clipped. Use tabular numbers for dates, money and aligned metrics; right-align numeric table columns, left-align labels. Monospace fallback for safe opaque IDs only, not all data.

## Formatting

Format with an explicit approved locale and display timezone; contracts retain their business timezone. Product UI language is Uzbek Latin (manifest `locale: uz-Latn`), with externalized copy; this document uses English example copy, not the shipped translations. Avoid concatenating translated sentence fragments; define plural/date/number messages as complete units.

Read money from decimal minor strings and server-confirmed currency scale. No lossy Number conversion or guessed scale. Keep currency visible in cells, totals and review summaries. Do not sum currencies. Show counts, percentages and durations with their explicit units and metric definitions; compare only compatible periods. Unknown is “Unavailable” with a reason, not `0` or `0%`. Long values wrap or expose a labeled table/detail view; truncation never hides reviewed financial consequences.

## Writing rules and example copy

Use short action verbs and consistent domain terms: platform invoice, receipt, allocation, available credit, outstanding, source coverage. Explain what the user can do and what has been confirmed. Do not call recording a receipt “Pay now,” a reversal “Refund,” or acknowledgment “Paid.” Student tuition remains a separate domain.

| Situation | Example copy / behavior |
| --- | --- |
| Sample | “Sample data” persists in the header and relevant exports |
| Unknown count | “Student count unavailable — source coverage is incomplete.” |
| Stale data | “Data through [time]. Refreshing this screen does not update the source.” |
| Partial | “Some source records are missing. This total covers [scope].” |
| Blocked close | “Cannot close this period: [safe source/policy blocker].” |
| Receipt entry | “Record money already received. This action does not transfer money.” |
| Unknown save outcome | “Receipt outcome unknown. Reconcile the original submission before recording another.” |
| Changed review | “Inputs changed. Review the updated consequences before confirming.” |
| Reversal | “Reverse receipt record. No cash refund is performed.” |
| Overdue | “Overdue: [n] days” plus due date, currency and outstanding amount |
| No permission | “You do not have access to this view.” No school name or protected details |
| Error | Safe explanation + recovery; request ID where useful, no SQL/stack/secret |

Button labels are specific: “Review invoice,” “Close reviewed period,” “Record receipt,” “Confirm reversal.” A status message states server-confirmed success only. Avoid generic “Something went wrong” when a safe actionable reason exists, and avoid declaring failure when commit outcome is unknown.

## Validation and evidence

Every input has a persistent label; placeholder is an example, never the label. Required status is text/semantic, not an unexplained asterisk. Associate errors/helpers with the field; preserve valid input after rejection. Announce dynamic status politely and once; do not announce every live row update. Render meaningful heading order and names/roles/states in the agreed browser/AT matrix.

Verify 200% text resizing, user text-spacing overrides, long translated labels, large synthetic amounts, wrapping, no lost controls, and 320px reflow. Test actual DM Sans loading/fallback layout before claiming stability. Use A11Y-04/05/08/10 and UX-R01; a token table is not rendered accessibility evidence.
