# Line charts may mark up to three events on the x axis

Status: accepted (2026-12-06, PR #337)

## Context
The state-share chart on the Measures 5 and 50 page shows a jump in the 1990s, but nothing on it says when the
measures took effect, and the maintainer found it confusing without that point of reference. Bar charts lost their
annotations on Dec. 2 (`20261202-2144-simpler-bar-charts.md`) because our figures belong in the page's text, and
line charts were built without them (`20261205-1430-line-charts.md`).

## Decision
A `kind: line` visual may have `markers`: at most three, each an x label, a label of at most 28 characters and a
cited `note`. The site draws a dashed vertical line at that x label and puts the label in its own row above the
plot, one row per marker, so labels never cover a line, a dot or each other. The text version lists each marker
with its note. A marker names a dated event a source states; it carries no figure of ours, so it doesn't reopen the
annotations removed from bar charts.

The site's glossary linker now also skips text inside `aria-hidden` elements (chart tooltips, end labels and marker
labels), so a first-use link can't land where it's hidden but focusable (html-validate `hidden-focusable`).

## Options weighed
- **Markers in their own rows above the plot** (chosen): labels stay readable at 360px and never collide; costs 18px
  of height per marker.
- **Labels inside the plot beside the line**: no extra height, but they collide with dots near the top and with each
  other when events are a few years apart (1991-92 and 1997-98 are 40px apart on a phone).
- **Only a chart note**: no code, but the reader still can't see where the events fall on the line.
- **Shaded spans for phase-in periods**: shows that Measure 5 phased in over five years, but adds a second visual
  vocabulary; a note covers the span.

## Revisit when
A chart needs more than three events, or an event that spans years needs to be drawn as a span.
