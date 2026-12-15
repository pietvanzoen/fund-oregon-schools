# Dated steps are a `calendar` visual: lanes of events across months, drawn in HTML

Status: accepted (2026-12-15, PR #TBD)

## Context
The budget-process guide (#189) tells five steps one after another, but their dates overlap: the Education Department's
district estimates are due March 1, 2027, while the session can run to June 27, days before districts' fiscal year
starts July 1. No existing kind shows dates: `line` needs figures, and `flow` shows order, not timing. Every date must
still come from a cited row ([20261125-0411-visuals-as-derived-entities.md](20261125-0411-visuals-as-derived-entities.md)).
The maintainer reviewed a mockup and picked a calendar over a flow diagram (Dec 14, 2026, #421).

## Decision
A new kind, `calendar`: `from` and `to` months, one to six `lanes` (an actor each), and `events` that are data rows with
`event`, `start`, an optional `end` and a `status` (`happened`, `set by law`, `tentative`, `expected`). A one-day event
is a diamond (hollow when tentative); a span is a bar (hatched with a dashed border when expected; only an expected span
may give months alone). An optional `rule` draws a dashed line across every lane at one of its one-day events. Labels are
HTML placed by percentage; items that would overlap in a lane drop to the next row, and a label that would run off the
right edge opens to the left. Below 720px of figure width the plot is replaced by the list of events by date, which is
also the text version (visually hidden beside the plot when embedded, shown on the chart's own page with citations).
Status shows by shape, fill and words, never colour alone.

## Options weighed
- **A calendar kind** (chosen): shows the overlap the guide's analysis describes; costs a renderer, a checker branch and
  CSS.
- **A `flow` diagram of the five steps**: no code, but it repeats the step headings and can't show that steps overlap.
- **A `line` chart with markers**: markers are capped at three and need a figure to plot.
- **The plot on phones, scrolled sideways**: keeps one picture, but nine months don't read at 360px; a dated list does.

## Revisit when
A calendar needs more than six lanes, events whose labels collide often enough that the row estimate (about 6.5px a
character at the narrowest plot) misplaces them, or a second calendar wants a shared data file with `analysis/timeline.md`.
