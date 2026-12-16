# A stance counts only if it's on the record, about this mechanism and from an actor with a role in it, and each records its venue

Status: accepted (2026-11-30, PR #241). Amended by [20261214-2307-mechanisms-proposals-bills-replace-decisions.md](20261214-2307-mechanisms-proposals-bills-replace-decisions.md): part (b) now reads "this mechanism", keeping "the choice named in the stance" in the current budget period. Its append-only reasoning for filling `venue` in place is moot since
[20261201-0646-positions-corrected-in-place.md](20261201-0646-positions-corrected-in-place.md): rows are now corrected in place.

## Context
RESEARCH.md defines a position as one actor's dated, cited stance on a decision or an option, recorded and not rated,
but it didn't say whose stances count or how a reader can tell their weight. On #239 the maintainer applied a rule:
the Common Sense Institute, Cascade and Oregon Education Association rows were dropped; Oregon Business & Industry
and the Senate Republican Caucus were kept.

## Decision
Record a stance only if (a) it's in a primary document in the archive, or in a news record that quotes the actor or
reports what they said (a paraphrase is marked as one in the stance); (b) it's about this mechanism (formerly "this decision") or the same choice
in the current budget period, named in the stance, and states an amount, a direction, a condition, a priority, an
objection or a refusal to commit, not a prediction or a description of a proposal; and (c) the actor has a role in it (decides, formally advises, testifies to the deciders or represents the people
affected). Weight isn't rated: each row records its `venue` (`testimony`, `letter`, `official document`,
`press release`, `remarks`, `commentary` or `post`), and the actor's role comes from `people.csv` or, for an
organization, from the venue. `tools/check_citations.py` checks the venue values. The maintainer chose these on #240 (comment, 2026-11-30). The `venue` column was filled in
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
- **For news: count records that quote or report what the actor said (chosen)**: keeps those stances, with venue
  `remarks`. An attributed paraphrase counts and is marked as one; quotes only would drop the only stance on
  Rep.-elect Carpenter's bridge option.
- **(b) strictly: only this decision, and only an amount, a direction or a condition**: crisp, but it drops every
  stance the Governor and the Ways and Means co-chairs have given on a reserve draw (all about 2025-27 or 2026),
  and it contradicts `none stated`, which RESEARCH.md already allows.
- **(b) widened to the current budget period, and to priorities, objections and refusals to commit (chosen)**:
  keeps what the deciders have said, with the period named so a lifted stance isn't misread. Predictions and
  descriptions of a proposal stay out, because they say nothing about where the actor stands.
- **Fill the new column in place (chosen)**: no stance changes, so the append-only rule's purpose holds.
- **Append replacement rows for the new column**: strictly append-only, but it doubles 17 rows and breaks the
  `replaces` line numbers readers and tools use.

## Revisit when
The positions table gets crowded with low-weight stances, or a reader or reviewer disputes a venue.
