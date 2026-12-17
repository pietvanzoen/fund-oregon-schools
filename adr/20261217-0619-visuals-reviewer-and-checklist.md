# Visuals get their own reviewer, with a checklist adapted from the Data to Viz caveats

Status: accepted (2026-12-17, PR #478)

## Context
Visuals are becoming a larger part of the site. Rule 4 fixes each kind's shape, but nothing checks whether a chart
answers its question at a glance: the right kind, its order, its title, its colours beside the site's other charts.
The enhancement skill's only reviewer reads code, and the clarity reviewer reads text diffs; neither looks at the
rendered chart, where many chart mistakes only show. An audit on Dec 17, 2026 compared the site's charts with the
FT Visual Vocabulary and the Data to Viz caveat cards (holtzy/dataviz-skills, roast-my-chart, MIT licence).

## Decision
A fourth reviewer prompt, `fos-work-issue/reviewers/visuals.md`, holds a 15-check list adapted from the caveat cards
to our chart kinds. It runs only when a branch adds or changes a file in `analysis/visuals/`, in both
`fos-work-issue` and `fos-work-enhancement`, and screenshots the rendered pages at 1280 and 390 px. The author goes
through the same list before review.

## Options weighed
- **Add the checks to the clarity reviewer**: no extra agent, but clarity reads text diffs and never renders a page,
  and every research PR would carry the chart checks.
- **Add them to the enhancement code reviewer**: same agent count, but it reviews code and misses visuals added by
  research issues.
- **Install the roast-my-chart skill as is**: no writing, but its output (a joke line, emoji severities) clashes
  with `STYLE.md`, about half its 61 checks cover kinds we don't draw, and it knows nothing of rule 4.
- **A dedicated visuals reviewer on visuals PRs only** (chosen): one more agent run per visuals PR and a site build
  inside it; in return the checks see the chart as readers do. It has no smoke test yet, unlike the three text reviewers.

## Revisit when
The visuals reviewer finds nothing the maintainer wouldn't catch in a few PRs running, or misses what the maintainer
does catch: then fold it into the author's checklist only, or add a smoke test for it.
