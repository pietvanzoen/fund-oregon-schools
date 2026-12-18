# Every glossary row has a tooltip that doesn't repeat its name

Status: accepted (2026-12-16, PR #471)

## Context
On /glossary/ and in preview cards, the line under a term is its `tooltip`. Only acronyms had to have one, so 67 of
124 rows had none, and most acronym tooltips opened with the name the title already shows ("ADM: average daily
membership, the student count…"). PR #415 patched the list in the build: the start of the definition when there was
no tooltip, and a regex that cut a leading name. Cards still showed the repeated name, and the cut missed some
phrasings (EO).

## Decision
Every row has a short `tooltip`, written from its definition, that doesn't open with its term or full name.
`check_citations.py` fails a row with no tooltip or one that opens with either name (rule 11), and the glossary
list shows the tooltip as written; the build's cut on the list is gone. The build's other
fallbacks to the definition (cards, the search snippet from `20261215-1836-glossary-pages-point-to-topics.md`) stay,
unused while the check holds; `describe()`'s name strip stays with them as the same safety net. The check also
fails a tooltip too long for the 160-character search snippet.

## Options weighed
- **Build only** (PR #415): no data change, but cards keep the repetition and the cut depends on phrasing.
- **Data, checked in CI (chosen)**: one line per row written once and checked against its definition; costs a
  tooltip for each new term.
- **Both**: the list's fallback and cut stay as a safety net; with the check they never run, so they were deleted.

## Revisit when
Writing a tooltip for each new term becomes a chore that sessions skip or fill with the definition's first words.
