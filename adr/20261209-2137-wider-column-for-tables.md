# The page column is 1320px wide, text lines stay at 46rem, and decision tables stack on phones

Status: accepted (2026-12-09, PR #394). The decisions page was retired in #450 ([20261214-2307-mechanisms-proposals-bills-replace-decisions.md](20261214-2307-mechanisms-proposals-bills-replace-decisions.md)); the stacking now applies to the "Positions" and "Proposals" tables on people pages.

## Context
Tables inside cards had 660px at every desktop width, because `.wrap` was capped at 1040px and the side column takes
284px. Six tables on three pages scrolled sideways on desktop (four of them because of the chip bug in #392), most others
fit only by wrapping into narrow columns, and 31 tables on 12 pages scrolled on a 390px phone. The maintainer picked the
options below on #393 on 2026-12-09, from a measured survey of every table at 1280, 1440, 1920 and 390px.

## Decision
`.wrap` is capped at 1320px. Prose in the article column (`p`, `ul`, `ol`, `dl`, `blockquote` without a class) stays at
46rem, so lines read as before (footer text too); tables, charts and their captions and tiles use the extra width. On phones (640px and narrower), the
generated decision and position tables (options and "Who stands where" on /decisions/, "Positions on decisions" and
"Options proposed" on people pages) show one block per row, each value after its column name; other tables still scroll.

## Options weighed
- **Wider column with prose capped (chosen)**: a few CSS lines; no desktop table scrolls, total table height drops by
  about 23%. Every page gets wider: cards, charts and the home page hero leave space to the right of text.
- **No side column on data pages**: similar gain on the pages picked only; "On this page" and "Related pages" move.
- **Full-bleed tables**: the most width, but tables leave their cards and run beside the side column; the biggest change
  to the design (#155).
- **Phone: stack every prose table**: tables written in topic Markdown can't take a class without new syntax.
- **Phone: keep scrolling everywhere**: no work, but decision and position tables are prose and read poorly in narrow
  scrolled columns.

## Revisit when
Readers on wide screens find cards too wide, or a topic table needs stacking on phones (then add a Markdown marker).
