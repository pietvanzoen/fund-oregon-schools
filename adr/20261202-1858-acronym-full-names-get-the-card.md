# An abbreviation's full name gets its glossary card too

Status: accepted (2026-12-02, PR #253)

## Context
An `acronym` row linked to its term page only where the abbreviation itself appeared ("SIA"). Pages mostly write the
full name ("Student Investment Account"), which counted toward "Terms on this page" but got no card in running text.
Rows had been added for full names to work around it (GRB and GPG have both an acronym row and a term row), which
gives one thing two glossary pages.

## Decision
In running text, the first use on a page of either an acronym or its `full_name` links to the acronym's term page,
the full name in any case. Where a `term` row has the same text as another row's full name, the term row wins.

## Options weighed
- **Match the full name in the site code (chosen):** one rule for every acronym row, no new rows; about 280 more
  first-use links across the site, some on common words ("school district", "Senate Bill", "executive order").
- **A term row per full name:** no code change, but two pages per thing, and the two rows drift apart.
- **Spell the acronym out on first use and leave the full name unlinked:** no change, but readers get no card on
  the words they actually read.

## Revisit when
A full name turns out to be a common word that shouldn't link (as with labels in
`20261124-2326-glossary-labels-not-linked-in-text.md`), or the GRB and GPG term rows are merged into their acronym rows.
