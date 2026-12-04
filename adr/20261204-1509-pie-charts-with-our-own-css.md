# A share of a whole is a two-ring pie (`kind: pie`), drawn with our own CSS, with a labelled list as its key

Status: accepted (2026-12-04, PR #291). Amends [20261202-2144-simpler-bar-charts.md](20261202-2144-simpler-bar-charts.md):
that record's one-renderer, no-key rules still hold for bar charts.

## Context
Issue #281 asks for a chart of what 2025-27 formula revenue is made of: state and local, and the sources inside each.
The Legislative Fiscal Office draws it as a two-ring pie (Figure 6, adequacy report p.21), from the table on p.22.
A bar chart compares amounts; it doesn't show parts of one whole at a glance. 20261202-2144 ruled out Charts.css
and a second renderer for bars, and allows no key.

## Decision
- A fourth visual kind, `pie`: `groups` (one or two) form the inner ring, each group's `slices` (one to five) the
  outer ring, and an optional `total`. Every group, slice and total is a row ref, as bars are. The check fails if a
  group's slices don't add up to it, or the groups to the total, within rounding (the same test as a stacked bar's
  `parts`).
- Drawn with CSS `conic-gradient` from the rows' values at build time: no library, no script in the page. Each ring is
  scaled to its own sum, so a rounding gap in the source can't open a hole. Thin white gaps separate slices, narrower on a slice too thin to keep its colour otherwise.
- The picture is `aria-hidden`. Beside it (under it on phones) a list gives the total, each group with its value and
  each slice with its swatch and value. That list is the key and the text version at once, so a pie has a key where a
  bar chart has none: a slice has no room for a label at 360px, and leader lines don't fit either. State and local
  read from the list's headings and the inner ring's words, never from colour alone.
- The list is a table: name, amount, share, with the unit named once in its header and the total in its last row.
- Percentages in the list, not on the pie: a group or slice may take a `share`, a derived row (a share we work out is
  our figure, rule 4), and the list says the percentages are ours. The check fails if a share isn't its row's value
  over the `total`, within rounding. Under 0.1% shows as "<0.1%". Groups get blue and slate families, from the site's tokens plus lighter tints; no new colour meanings.
- Notes sit under the list, collapsed where the chart is embedded, as for bars.

## Options weighed
- **Our CSS with conic-gradient** (chosen): about 50 lines of JS and 7 of CSS, no dependency, works without script.
  Costs: a second chart renderer to keep (the thing 20261202-2144 avoided), and a key.
- **Charts.css pie**: the issue's first proposal. Brings back the dependency the site dropped, and its pie draws one
  ring, so the state/local ring would still be ours.
- **A stacked bar with `parts`**: no new code; the renderer draws it today. But one long bar with five segments,
  two of them a few pixels wide, hides the state/local split the LFO figure shows, and it doesn't read as a whole.
- **SVG arcs**: exact shapes and a place for labels, but more code (path maths, label placement) for the same picture.

## Revisit when
A pie needs more than two groups or five slices a group, or labels on the slices themselves; or readers miss slices
too thin to see (the 2025-27 chart has four under 0.3% of the whole, named only in the list), or find the list beside
the pie harder to read than a bar chart.
