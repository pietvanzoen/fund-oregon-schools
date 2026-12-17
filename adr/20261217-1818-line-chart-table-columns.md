# A line chart may list values in its table that it doesn't draw (`table_columns`)

Status: accepted (2026-12-17, PR #479). Extends [20261205-1430-line-charts.md](20261205-1430-line-charts.md).

## Context
The Student Investment Account chart (#301) draws three categories and one line summing the other four, because rule 4
allows four lines. The maintainer asked (on PR #479) for the four summed categories' yearly values on the page too; until
then they appeared nowhere for years before 2024-25.

## Decision
A line visual may have `table_columns`: at most four, each shaped like a series (`label`, optional `column`, `points`,
a cited `gap` for a `null`, at least one point). They are added to the text version's table after the series, with a
note saying they aren't drawn, and don't set the scale. An optional `table_group` label heads them in a header row
(the maintainer found the table unclear about which line they make up). Line and Sankey tables sit in a focusable `section` that
scrolls sideways, so a keyboard can reach a wide table on a phone.

## Options weighed
- **Table-only columns** (chosen): every value is on the page and the plot stays at four lines. Costs: a table of up
  to nine columns scrolls on a phone.
- **Seven lines**: breaks the four-series limit; the four small categories sit within $10 million to $27 million of
  each other on a $0 to $200 million axis, and two nearly coincide.
- **A second chart of the small categories**: its own scale, but two charts of the same measure on different scales
  (visuals reviewer check 8) for categories that are 12% of spending.

## Revisit when
A chart needs more than four table columns, or readers on phones miss the columns that scroll out of view.
