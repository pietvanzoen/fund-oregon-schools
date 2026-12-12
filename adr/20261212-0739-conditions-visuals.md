# A rule's conditions are a `conditions` visual, drawn in HTML with plain-CSS seat grids and no icons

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
dashed is reserved for `open`. There is no `icon` field: the icon rule
([20261210-1924-one-icon-per-meaning.md](20261210-1924-one-icon-per-meaning.md)) adds an icon only for a meaning on three or more
pages, and a falling-trend or signature icon would recur on none yet. A conditions visual has no notes (none would render); the rule's context goes in the page text.

## Options weighed
- **Own `conditions` kind** (chosen): fits the rule's shape and reflows; about 70 lines of JS and 20 of CSS.
- **`all`/`any` groups inside `flow`**: one template, but `flow` is an SVG with estimated label widths and arrows that mean money,
  and text would shrink on phones.
- **Icons on cards and an SVG `<use>` seat grid**: more to scan, but 90 `<use>` elements per visual and new icons that break the
  icon rule.
- **Dashed border for "any" groups**: separates the groups by line style alone; rejected because dashed means `open` and the
  heading words carry the difference.
- **Blue seats**: reads as a party colour on a page about votes; slate chosen.

## Revisit when
A rule needs more than one level of `items` (split it into two visuals), a second visual makes a falling trend or a signature
recur on three pages (add the icons then), or seat grids are needed for something other than a threshold.
