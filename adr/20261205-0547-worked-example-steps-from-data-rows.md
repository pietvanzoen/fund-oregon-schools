# A worked example is a steps visual: HTML calculation tables whose figures come from data rows

Status: accepted (2026-12-05, PR #309)

## Context
The guide's formula diagram (#232) was redesigned with the maintainer as a worked example: the Legislative Revenue
Office's equations in four steps, each followed by one real district's figures (Molalla River SD 35, 2026-27) as a
calculation table, one labelled operation per row. The `flow` template draws boxes and arrows in an SVG and its boxes
can't show figures; a table of figures doesn't fit in SVG boxes, and SVG text shrinks on phones. Every figure must
still come from a cited row, so the visual holds no numbers of its own
([20261125-0411-visuals-as-derived-entities.md](20261125-0411-visuals-as-derived-entities.md)).

## Decision
A new visual kind, `steps`, drawn as plain HTML: numbered cards, each an equation in boxes, the example's calculation
table (rows of a label and cells, styled `result` or `final`, or `pending` with why a figure is missing), notes and an
optional two-part bar, and an optional reference `table` (rows and a citation, no equation) collapsed in a `<details>` under the steps. Figures are `{data/<file>/<id>[:<column>]|<spec>}` refs in the text, read in the row's own
`unit` column; the spec sets only the display: decimals (`|4`), dollars in millions (`|M2`) or no unit (`|#`). The
check fails a step whose equation, row labels or cells type a digit (apart from "step 2"), so a figure can't drift
from its row. Figures the source doesn't print get derive rows (`derive_formula.py`). The cards are their own text
version, so no separate one is generated; on the visual's own page each step lists its sources.

## Options weighed
- **New `steps` kind in HTML** (chosen): reflows at 360px, screen readers get real tables, and the approved mockup
  maps onto it directly. Cost: a third template to maintain, and about 60 lines of CSS.
- **Extend `flow` so boxes fill `{data/...}` refs**: keeps one diagram template, but a nine-line calculation doesn't
  fit a box, and box labels are estimated, not measured, so figures would overflow.
- **Typed figures in the guide's Markdown**: no code, but the numbers would be checked only by reviewers and could
  drift from the data file.
- **Formatting in the data file** (store $34.62 million): the data file would no longer hold the source's figures as
  printed.

## Revisit when
A second worked example needs a shape this doesn't draw (more than two bar parts, a chart inside a step), or a flow
diagram needs figures in its boxes.
