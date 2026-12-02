# Bar charts are drawn with our own CSS, in panels, with styles, parts, a line, notes and annotations from rows

Status: accepted (2026-12-01, PR #257). Supersedes the Charts.css part of
[20261125-0411-visuals-as-derived-entities.md](20261125-0411-visuals-as-derived-entities.md).
Superseded by [20261202-2144-simpler-bar-charts.md](20261202-2144-simpler-bar-charts.md).

## Context
The `funding-2027-29` chart (#254) was redesigned in Claude Design ("option 1b"): two panels on one scale (State
School Fund only, and fund plus other state money), bars told apart by fill (budgeted, proposed, estimate, hatched
broader scope), a dashed line at the Governor's proposal, a short note under each bar, our sums under two bars and
the commission's status quo drawn as the State School Fund plus about $1.2 billion of other state money. Charts.css
draws one flat list of bars and none of these. Rule 4 holds: a visual types no figure of its own.
In review the maintainer chose to draw the commission's panel as one bar to the full model's $16.21 billion, in
three parts: the State School Fund current service level, the other state money that brings it to the status quo
($13.78 billion), and the $2.42 billion more the commission says reaching the goals takes. That last part has no
funding source in the report, so it gets its own style.

## Decision
`kind: bars` gets optional fields, and the site draws every bar chart with its own CSS (no Charts.css):
- `panels`: `[{title, note, bars}]`, one `tbody` each, one scale for all of them (the largest bar rounded up to a
  whole unit). A one-panel chart keeps the flat `bars` list.
- Per bar: `style` (`budgeted`, `proposed`, `estimate`, `broad`, `added`; default `budgeted`; `added` is an amount on top of
  the parts before it with no funding source given, drawn dotted), `parts` (`[{ref, label,
  style}]`, a stacked bar; the check fails if they don't add up to the bar's row, within rounding), `line` (a dashed
  line at this bar's value in its panel; the text is its key entry), `note` (cited) and `annotation` (our figure).
- `{data/<file>/<id>}` and `{derived/<topic>/<id>}` in a note or annotation are filled from the row at build time
  ($M as "$1,246.6 million", % as "11.0%", the chart's unit otherwise). An annotation needs at least one derived
  row; it is labelled "our estimate" if any of them is `kind: est`, else "our sum", and its DER tags are added on
  the visual's own page.
- A panel or bar note may link to a heading in a `topics/` or `people/` file, `[text](topics/<file>.md#<id>)`: the
  renderer turns it into a link to that page (the chart is spliced into the page as HTML, so the page's own Markdown
  link handling doesn't reach it), and the check fails if the file or heading doesn't exist. The text version
  keeps the link.
- A bar's group shows on its row, or once in the panel heading when every bar in the panel shares it.
- Embedded, a chart shows panel and bar notes and annotations without citation chips; chart-level `notes` stay on
  its own page.
- Optional `subtitle` under the title (units, scale).

## Options weighed
- **Our own CSS, adapted from the handoff** (chosen): one renderer for every bar chart, no dependency, and the
  design's layout (value top-right, name wrapping, a 44px text-version target) holds from 360px up. Cost: we
  maintain the chart CSS (about 40 lines).
- **Keep Charts.css for flat charts, our CSS for panels**: two renderers for one kind. Ruled out by the maintainer.
- **Paste the handoff markup into the pages**: fastest, but its numbers would be typed by hand, breaking rule 4.
- **Schema: flat `bars` with a `panel` key on each bar**: one list, but panel notes need a second map keyed by
  title. Panels as their own list read in the order they're drawn.
- **Figures in text typed, checked against rows**: readable files, but a changed row would need the text edited
  too; `{ref}` placeholders can't drift.
- **Styles from groups** (no `style` field): fewer fields, but a group name ("Current service level estimate")
  doesn't say how to draw it, and hatching is about scope, not group.

## Revisit when
A chart needs a shape this doesn't draw (columns over time, a negative value, two lines in a panel), placeholders
need a format the unit can't give, or readers say the stacked split is hard to see.
