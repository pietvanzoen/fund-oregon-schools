# Timeline rows carry a type chosen for parents, and public hearings get their own feed

Status: accepted (2026-12-19, PR for #520)

## Context
The timeline mixes budgets, forecasts, statements, rules and committee meetings. The maintainer wanted readers,
parents above all, to see at a glance what kind of event a row is, and to be able to follow only the hearings where
the public can testify. The maintainer picked the types on Dec 18, 2026 (#520): Money, Public hearing, Rules for
schools, Who said what, Districts and Key dates, with "Districts" rather than one type for a single district.

## Decision
- A Type column in `analysis/timeline.md`, between Date and Event. `tools/common.py` (`TIMELINE_TYPES`) holds the
  list; `check_citations.py` rejects a row whose type isn't on it.
- `tools/olis_calendar.py` types the rows it writes: Public hearing when a key agenda item is a public hearing,
  otherwise Money for a key row and Key dates for a minor one. It redecides these three on each run, so a hearing
  added to an agenda later reaches the feed; a type it never writes (Rules for schools, Who said what, Districts) is
  the maintainer's and is kept.
- The site shows the type as a small label at the start of the event, not as its own column, so the table stays
  three columns wide on a phone. Each calendar event carries its type as `CATEGORIES`.
- A second feed, `/hearings.ics`, holds the key rows typed Public hearing; the subscribe box offers both.

## Options weighed
- **Types for parents (chosen):** each answers a parent's question (did the money change, can I testify, what
  changes at school, who said what, what are districts doing, when is it).
- **Types by institution** (Legislature, Governor, State Board, report): sorts by who acted, which answers neither
  question.
- **Type as its own site column:** clearer on a wide screen, but squeezes the event text on a phone.
- **A feed per type:** six feeds to explain for little use; only hearings have a reason to be followed on their own.
- **Hearings feed with minor hearings too:** every education bill hearing, but most aren't about funding; the key
  feed already leaves minor rows out, so the two feeds follow the same rule.

## Revisit when
A row keeps needing two types, a type stays empty for a whole session, or readers ask for a feed of another type.
