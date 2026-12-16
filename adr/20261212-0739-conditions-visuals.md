# A rule's conditions are a `conditions` visual, drawn in HTML with plain-CSS seat grids

Status: accepted (2026-12-12, PR #425)

## Context
Some findings are rules with conditions: what spending the Education Stability Fund's principal needs (three-fifths of the
members serving in each chamber, plus one of three economic triggers or a governor's emergency). The reserves page explained it
in one long paragraph. `bars` compares amounts and `flow` routes arrows between boxes; this rule has no arrows, only which
conditions are all required and which are alternatives. Every figure must still come from a row
([20261125-0411-visuals-as-derived-entities.md](20261125-0411-visuals-as-derived-entities.md)).

## Decision
A new kind, `conditions`: `groups` of cards, each `all` or `any`, cards optionally holding a flat `items` list, a cited `note` and a `seats` pair
of row refs, and an optional `result`. It is HTML that wraps on phones; "and", "or", "One of:" and the group headings are real
text. A seat grid is one `<span>` per seat styled by CSS (10 columns, same size in every chamber, filled for the votes needed,
outlined for the rest, in Muted), with one generated label on the grid. Seat counts are data rows
(`analysis/data/legislature.csv`); the votes needed is a derive row (`ceil(3/5 x members)`). Labels type no digits. Borders are solid;
dashed is reserved for `open`. A card may carry an `icon` from the site's set, beside its label. The maintainer chose
(Dec 12, 2026, on PR #425) three new icons for this diagram: `capitol` (an act or vote of the Legislature; the Oregon State
Capitol's drum and the Oregon Pioneer), `signed` (an official's signed declaration or order) and `trigger` (an economic
trigger: a trend falling through a dashed threshold, kept apart from the calculator's `down`, which means less). `trigger`
recurs on fewer than three pages; the maintainer accepted that exception to
[20261210-1924-one-icon-per-meaning.md](20261210-1924-one-icon-per-meaning.md). A conditions visual has no notes (none would render); the rule's context goes in the page text.

## Options weighed
- **Own `conditions` kind** (chosen): fits the rule's shape and reflows; about 70 lines of JS and 20 of CSS.
- **`all`/`any` groups inside `flow`**: one template, but `flow` is an SVG with estimated label widths and arrows that mean money,
  and text would shrink on phones.
- **An SVG `<use>` seat grid**: 90 `<use>` elements per visual; CSS spans do the same with less markup.
- **No icons on cards** (first draft): followed the three-pages rule, but the cards read as a wall of text; the maintainer
  chose icons.
- **Dashed border for "any" groups**: separates the groups by line style alone; rejected because dashed means `open` and the
  heading words carry the difference.
- **Blue seats**: reads as a party colour on a page about votes; slate chosen.

## Revisit when
A rule needs more than one level of `items` (split it into two visuals), the designer's icon set arrives (swap `capitol`, `signed` and
`trigger` under the same names), or seat grids are needed for something other than a threshold.
