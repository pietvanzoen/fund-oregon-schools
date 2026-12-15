# Topic pages are overview pages and part pages; runs extend a page by default

Status: accepted (2026-12-13, PR #444)

## Context
Nothing said when a research run should start a topic page or add to one. Two nightly PRs a day apart (#427, #440)
each started a page touching the poverty weight: both explained the weight, gave the formula's poverty count for
different years and the Oregonian series, and rewrote the same sentence on the formula page. The fos-work-issue skill
read only `main` and checked open issues, not open PRs. The topic list showed 13 pages flat, sorted by title. The
maintainer chose this from a write-up with a mockup on Dec. 13, 2026.

## Decision
- Two levels. An overview page covers a whole system (school revenue, the formula, results). A part page covers one
  piece in depth and names its overview in `parent`, in the same group. Overview pages take an optional `order` for
  their place in the group. `check_citations.py` and the site build fail on a missing parent, a parent that is itself
  a part, a part in another group, or an `order` that isn't a whole number or sits on a part.
- The topic list shows each group's overview pages, with their parts listed under "In more depth". A part page's
  breadcrumb names its overview.
- Runs add to the page that covers the subject. A new part page needs its own derive script or more than about 600
  words of analysis on its overview; a new overview page needs a subject no H1 covers. A bill or proposal doesn't earn
  a page of its own: it's shown on the page of the mechanism it changes. Detail goes on the part page first, and the
  overview's section is updated in the same PR.
- One explanation, one place (`STYLE.md`) now covers topic pages: a mechanism or an estimate is explained once and
  linked elsewhere. Runs read open PRs' topic diffs before writing, and the fact-check reviewer checks for repeats.
- Measures 5 and 50 moves to How much, under school revenue: it limits local revenue rather than deciding how money is
  shared. The Education Stability Fund (reserves) and cost drivers are overview pages in How much, not parts of the
  2027-29 Recommended Budget: they explain lasting mechanisms, and the budget is a dated proposal. Topics are no
  longer sorted by title alone; this replaces that part of
  `20261210-2250-list-pages-grouped-and-jump-links.md`.

## Options weighed
- **Overview and part pages, two levels (chosen)**: matches the archive's shape (the formula page already summarizes
  online charters) and the summary style Wikipedia and GOV.UK use; costs a front-matter field, a build change and a
  rule runs must follow.
- **One page per issue, as runs had drifted into**: no rule needed; repeats the basics on every page and lets two
  pages give different figures for the same thing.
- **A list of subjects in RESEARCH.md**: a map to check against; can't anticipate new subjects and goes stale.
- **A script that flags shared citations and figures between pages**: cheap to run; a prototype found the two
  Quality Education Model pages but scored #427 and #440 at one shared citation, since they cover one subject from
  different documents. Left out; the reviewer check catches subject overlap.
- **Deeper nesting**: the poverty count is part of the poverty weight, which is part of the formula. Three levels
  would make the list and breadcrumbs harder to follow; related parts link to each other instead.

## Revisit when
A group has more than about eight overview pages, or a part page would need parts of its own.
