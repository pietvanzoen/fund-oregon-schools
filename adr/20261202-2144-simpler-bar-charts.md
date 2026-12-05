# Bar charts show the comparison; labels say what each figure is, notes sit in one list under the chart, and the page explains

Status: accepted (2026-12-02, PR #263). Supersedes [20261201-2302-bars-in-panels-without-charts-css.md](20261201-2302-bars-in-panels-without-charts-css.md).
Amended by [20261204-1509-pie-charts-with-our-own-css.md](20261204-1509-pie-charts-with-our-own-css.md) (a second renderer, for pies, with a key)

## Context
The panel design (20261201-2302) put a key, panel frames, a note under every bar, our sums under two bars and a dashed
line into one chart. Splitting the commission's estimate into its own chart (#262) left one-panel charts whose frame
repeated the title and whose key repeated each row's group tag. The maintainer compared mockups (issue #267): a chart's
job is to make the comparison visual, and text around it negates that. Pages that embed a chart explain it.

## Decision
- A bar chart is one comparison: a title, a unit line, gridlines from $0 at a step the renderer picks (1, 2 or 5 times
  a power of ten, at most nine lines; the subtitle states it), and for each bar a label that says what kind of figure
  it is ("2025-27 budget, adopted", "2027-29 current service level, estimate") and its value. Bars sit in `bars`.
- No key, except a list under a stacked bar naming its `parts`: hatched and dotted fills have no label of their own.
- One section under the chart is both its notes and its text version: each bar's label, value and `note`, in the bars'
  order (a stacked bar's parts are already listed under it, as text), then the chart's `notes`. Embedded, it sits in a collapsed "Notes and text version" section without
  citations; on the chart's own page it's open and cited. Labels carry no footnote numbers: the list starts each
  item with the bar's label. A flow keeps its separate text version.
- Bar note or chart note, never both: what a reader needs to read a bar (who produced the figure, its status, what it
  measures) is the bar's note; background (a report's line name, a finding about the estimate, a pointer to another chart)
  is a chart note, listed after the bars.
- No panels, no dashed `line`, no `annotation`: our figures go in the page's text with their DER tags. The check
  rejects those fields.
- Text around an embedded chart needn't repeat its notes: they're one click away.
- Kept from 20261201-2302: our own CSS, `style` (`budgeted`, `proposed`, `estimate`, `broad`, `added`), stacked `parts`
  that must add up to the bar's row, `{data/…}` and `{derived/…}` filled from rows, links to topic or profile
  headings, and `group` in the file, which the fact-checker checks each `ref` against.

## Options weighed
- **Our renderer, simplified** (chosen): the mockups' look by deleting code (key, panel frame, annotations, line); no
  dependency; labels sit above full-width bars on phones.
- **Charts.css**: plain bar charts with no custom code, but labels above or inside bars need rules that override
  its row layout, and a label column leaves narrow bars on phones. Stacked parts work; hatched and dotted fills
  don't.
- **Keep the panel design, drop only the key**: smallest change, but leaves the frame, the notes under every bar and
  the annotations.
- **Notes always open where embedded**: attribution always visible, but three to five lines of small text under
  every chart; the maintainer chose collapsed.
- **Keep panels, lines and annotations as optional fields**: no chart uses them now; adding them back is cheap when
  one does.

## Revisit when
A comparison needs two groups on one scale (panels), a reference line, or a figure of ours on the chart; or readers
miss attribution that sits in collapsed notes.
