# "Our analysis" cites its source facts inline again

Status: accepted (2026-12-05, PR #TBD). Supersedes [20261202-1937-analysis-points-to-sources-per-subsection.md](20261202-1937-analysis-points-to-sources-per-subsection.md)

## Context
`20261202-1937` moved source citations out of "Our analysis" because 27 chips with document titles in them made
the 2027-29 budget page read as cluttered. Since #275, chips are 32 × 26 px icons, one per run of tags, so the
clutter that decision answered is mostly gone. The rule was also applied unevenly: four topics used "Sources ↓"
lines while five still cited inline, and the checker never enforced it. The maintainer compared both versions of
the budget page at desktop and phone widths and chose inline.

## Decision
In a topic's `## Analysis`, each source fact carries the tag its cited line in "What the sources say" uses, right
after the fact; our own figures keep `[DER:…]`; our inference carries no source tag. No "Sources:" lines or
"(see … below)" pointers. Every fact the analysis states still has a cited line below.

## Options weighed
- **SRC chips inline (chosen):** each claim checkable where it's read; prints as numbered notes (print stylesheet,
  `20261205-0510`); each fact is cited twice, once here and once below; chips are 26 px tall, under the 44 px touch
  guideline but over WCAG 2.2's 24 px minimum, and inline links are exempt.
- **One "Sources ↓" line per subsection (the previous rule):** no chips in the prose, but a reader can't tell which
  line below supports a claim, and the links mean nothing on paper.
- **Either, per page:** no migration, but pages stay inconsistent and reviewers have two rules to apply.

## Revisit when
Readers or reviewers report the analysis as cluttered again, or chips grow back past an icon.
