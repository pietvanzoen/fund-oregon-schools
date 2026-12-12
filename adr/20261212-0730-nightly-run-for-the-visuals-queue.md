# A third nightly run works the Visuals queue

Status: accepted (2026-12-12, PR #423)

## Context
Visuals (charts and diagrams) had their own build order in #289, which went stale with no run reading it. The
maintainer set up a Visuals queue (#422) and asked for a nightly run for it. Visual PRs are reviewed one at a time,
so a run that opens several would only queue them.

## Decision
A third scheduled run, at 3:13 a.m. Pacific, works the Visuals queue with `fos-work-enhancement`, picking with
`tools/next_issue.py --visuals` (the same "free" test). Its PRs are labelled `nightly`, `visuals` and `needs-human`,
not `enhancement`, so the enhancements run's skip count doesn't include them. It skips while one nightly visuals PR is
open.

## Options weighed
- **A third run, skipping at one open visuals PR** (chosen): visuals move every night without taking capacity from
  research or enhancements, and the skip keeps it at one visual waiting for review. Costs: a third kind of nightly PR
  to review, the load the enhancements ADR (`20261209-0709`) turned down a third run for; the skip limit caps it.
- **The enhancements run falls back to visuals when its queue has nothing free**: no new run. Costs: visuals wait
  behind every enhancement, and one skip count covers two kinds of PR.
- **Visuals in the Enhancements queue**: no new label or flag. Costs: the three-item list holds both, and calculator
  work pushes visuals out.

## Revisit when
Visual PRs wait more than a few days for review, or the run often finds nothing free.
