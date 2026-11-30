# A stance counts only if it's on the record, about this decision and from an actor with a role in it, and each records its venue

Status: accepted (2026-11-30, PR #241)

## Context
RESEARCH.md defines a position as one actor's dated, cited stance on a decision or an option, recorded and not rated,
but it didn't say whose stances count or how a reader can tell their weight. On #239 the maintainer applied a rule:
the Common Sense Institute, Cascade and Oregon Education Association rows were dropped; Oregon Business & Industry
and the Senate Republican Caucus were kept.

## Decision
Record a stance only if (a) it's in a primary document in the archive, or in a news record that quotes or directly
reports the actor's own words; (b) it says something about this decision (an amount, a direction or a condition);
and (c) the actor has a role in it (decides, formally advises, testifies to the deciders or represents the people
affected). Weight isn't rated: each row records its `venue` (`testimony`, `letter`, `official document`,
`press release`, `remarks`, `commentary` or `post`), and the actor's role comes from `people.csv` or, for an
organization, from the venue. `tools/check_citations.py` checks the venue values. The `venue` column was filled in
for the existing rows in place: adding a column leaves line numbers and stance text alone, so `replaces` values stay
valid and no stance was edited.

## Options weighed
- **No rule**: nothing to maintain, but the table fills with whoever the archive happened to find, and a reader
  can't tell a committee letter from a post.
- **Include any stance on record**: complete, but it gives weight to every voice and makes the archive rank
  organizations by what it chooses to include.
- **The three-part rule with a venue per row (chosen)**: keeps the table to stances that bear on the decision,
  shows weight through venue and role without a rating, and mirrors how options record formality.
- **For news: count only primary documents**: strictest, but it drops what officials said at press conferences,
  interviews and forums, which is often the only record of a stance.
- **For news: count records that quote or directly report the actor's own words (chosen)**: keeps those stances,
  with venue `remarks`; a reporter's paraphrase of someone else's view doesn't count.
- **Fill the new column in place (chosen)**: no stance changes, so the append-only rule's purpose holds.
- **Append replacement rows for the new column**: strictly append-only, but it doubles 17 rows and breaks the
  `replaces` line numbers readers and tools use.

## Revisit when
The positions table gets crowded with low-weight stances, or a reader or reviewer disputes a venue.
