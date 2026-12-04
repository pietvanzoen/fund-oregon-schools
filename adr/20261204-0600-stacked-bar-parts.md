# Stacked bars: neutral part styles, a total only when one is printed, parts in the text version

Status: accepted (2026-12-04, refs #285, #284). Extends [20261202-2144-simpler-bar-charts.md](20261202-2144-simpler-bar-charts.md)

## Context
The first 100% stacked chart (operating revenue by source, #285) used `budgeted`, `estimate`, `broad` and `added` to tell
four sources apart. Each of those means something (a budget, an estimate, a broader scope, an unfunded add-on), so
readers and all three reviewers read a meaning into them. The chart also has no printed total: its 100.0 rows weren't
copied values, and `analysis/data/` holds only those. The formula chart (#284) has a bar whose printed total disagrees
with its printed parts. The text version showed only a stacked bar's total, though rule 4 says it lists the parts.

## Decision
- Four neutral styles, `part-1` to `part-4`, for stacked parts that need telling apart and nothing more: slate, pale grey,
  stripes and dots, each stacked bar outlined, so colour is never the only cue. The older styles keep their meanings.
- A bar with `parts` may omit `ref`: its value is the sum of its parts' rows. The renderer adds them; the check still
  requires every part to resolve and skips the adds-up check, since the parts are the total.
- The text version lists a stacked bar's parts under it, with their values.

## Options weighed
- **Neutral styles and a ref-less bar** (chosen): least code, no new data rows, no invented numbers.
- **A 100.0 total row per bar in the data file**: keeps `ref` required, but the file would hold a value no source prints.
- **A derive row for each total**: honest, but a row per bar for a sum the renderer can do.
- **Reuse the meaningful styles**: no code, but they mislead.

## Revisit when
A stacked bar needs more than four parts, or a total that the source prints and the check should compare with.
