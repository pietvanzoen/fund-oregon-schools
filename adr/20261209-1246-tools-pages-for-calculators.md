# Calculators are tool pages at /tools/, with the formula in one module the build checks

Status: accepted (2026-12-09, PR for #358)

## Context
The State School Fund formula calculator (#358) is the site's first page where the reader changes inputs and gets
new figures. Visuals hold no numbers of their own and every figure we calculate lives in `analysis/derived/`, but a
reader's what-if can't be written down in advance. The maintainer settled the scope on Dec. 8, 2026: a new page type
recorded here, at `/tools/formula-calculator/` with a `/tools/` list page, not in the top menu until there's a
second tool; a fixed total plus one statewide hold-harmless line; no map yet (#385).

## Decision
- A calculator is a page built in `archive.js` like the others, under `/tools/<slug>/`, with a Tools breadcrumb and
  a footer link. It says on the page that its results are our own illustrative calculation, not the agency's.
- Its inputs are `analysis/data/` files of values copied from archived sources. When the source is a long report,
  a stdlib `tools/parse_<name>.py` writes the file from the archived text, and its test fails if the committed file
  differs from a fresh parse or stops tying to the report's printed totals.
  Such a file may add up figures one report prints in parts for the same row (the district calculator adds a
  district's own ADMw block to the charter blocks ODE prints with it), and says so in the parser's docstring; any
  other calculation stays in `analysis/derived/`. `.claude/rules/analysis.md` allows such same-row sums in `analysis/data/` (decided by the maintainer
  on PR #389).
- The calculation is one ES module in `site-11ty/src/assets/`, imported by the page's script and by the build. The
  build reruns it on the real data at the agency's own settings and fails unless every printed result comes back
  (to $1 for the formula), and on a small hand-worked case. That check sits in the build, like the link check,
  because site code has no test framework (`20261126-1944-tests-per-tool-with-unittest.md`).
- The page starts from the agency's printed figures and applies only the reader's changes, so the agency's
  settings reproduce the printed results exactly.

## Options weighed
- **A tool page with a shared module and a build check** (chosen): one copy of the formula; the page works offline
  once loaded; no new dependency or service.
- **A visual kind with fixed scenarios**: fits the visuals rules, but readers can only see the cases we picked.
- **A spreadsheet or notebook linked from the site**: no build code, but readers leave the site, and nothing
  checks it against ODE's figures.
- **Rebuild each district's weighted enrollment from its student counts**: simpler to read, but the printed
  lines are rounded to the cent, so ODE's own weights wouldn't give back the printed grants to the dollar.

## Revisit when
A second tool arrives (then add Tools to the top menu), a calculator needs a chart or map library (#385), or ODE
publishes figures a calculator should switch to (the March estimates, final payments).
