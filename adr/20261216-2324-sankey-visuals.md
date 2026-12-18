# Money between budget accounts is a sankey (cash flow) diagram drawn with our own SVG

Status: accepted (2026-12-16, PR #463) Its table scrolls in a focusable region: [20261217-1818-line-chart-table-columns.md](20261217-1818-line-chart-table-columns.md).

## Context
#416 asked how much state money moves along each path to schools. A first build put amounts on the
`dollar-to-school` flow diagram's fixed-width arrows; the maintainer chose a cash flow diagram instead, where band
widths show the sizes. The 2025-27 figures span four orders of magnitude (General Fund $9.9 billion, timber revenue
$0.8 million), and a node only balances if every figure comes from the same budget stage: mixing the adopted budget
with a later forecast leaves the Fund for Student Success $20 million off.

## Decision
A new visual kind, `sankey`: nodes in columns and links that are each a data or derived row. The site draws it as one
SVG at build time (no chart library): one scale for all bands, a hairline minimum, node labels with rounded amounts, and a
table of every link as the text version. Bands can be coloured by stream (up to five, named in a key) so money from
different sources stays apart where it meets. The checker requires a node that money passes through to take in what it
sends out, within rounding. The first one, `school-money-2025-27`, uses the adopted 2025-27 budget, local revenue included (LFO's
formula revenue table and the SB 5703 Fund for Student Success cash flow summary) and ODE's split of the State School
Fund. The `dollar-to-school` diagram keeps fixed arrows and no amounts: it is the map of every path, local and federal
included, which have no matching two-year figures.

## Options weighed
- **Sankey with our own SVG (chosen)**: sizes at a glance; about 100 lines, no dependency.
- **Amounts on the flow diagram's arrows**: built first; the maintainer preferred widths that show size.
- **A chart library (d3-sankey)**: better layout for large graphs; a new dependency for one chart of a dozen links.
- **Widths scaled on the flow diagram itself**: the local and federal paths have no two-year figures to scale.

## Revisit when
A sankey needs more than about a dozen nodes per column or crossing bands, where the simple stacking layout tangles.
