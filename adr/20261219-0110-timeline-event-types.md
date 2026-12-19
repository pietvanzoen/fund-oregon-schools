# Timeline rows carry a type chosen for parents, and committee meetings are listed before their agenda with their own feed

Status: accepted (2026-12-19, PR for #520)

## Context
The timeline mixes budgets, forecasts, statements, rules and committee meetings. The maintainer wanted readers,
parents above all, to see at a glance what kind of event a row is, and to be able to follow the committee meetings
where school funding comes up. The maintainer picked the types on Dec 18, 2026 (#520): Money, Public hearing, Rules
for schools, Who said what, Districts and Key dates, with "Districts" rather than one type for a single district.
On Dec 18 (PR #526) the maintainer asked for meetings to be listed before their agenda is posted, and chose to
rename Public hearing to Public meeting: whether a meeting takes testimony is only known from its agenda, and many
are informational briefings. Later that day the maintainer split Who said what into Statements (positions) and
Leadership (changes in who holds a state or legislative role), and asked for a test to pick a row's type.

## Decision
- Seven types, picked by an ordered test (`.claude/rules/analysis.md`): Public meeting, Money, Rules for schools,
  Districts, Leadership, Statements, Key dates; the first that fits wins.
- A Type column in `analysis/timeline.md`, between Date and Event. `tools/common.py` (`TIMELINE_TYPES`) holds the
  list; `check_citations.py` rejects a row whose type isn't on it.
- `tools/olis_calendar.py` types every row it writes Public meeting; a type the maintainer sets on one is kept. A
  scheduled meeting of the Ways and Means, Education Subcommittee or Education committees gets a row before its
  agenda, ending "agenda not posted yet" and cited to the meeting's API record
  (`legislature/olis/<session>/meeting_<code>_<YYYY-MM-DD-HHMM>.json`, queued like an agenda). It is key until the
  agenda's row replaces it. The run reads meetings from 14 days back, so an early row whose meeting passed before
  the next run is settled then: replaced by the agenda's row (matched by committee and day, in case the time moved)
  or dropped if the meeting was cancelled. Revenue committee meetings still wait for their agenda (only forecasts are listed).
- The Action runs daily instead of Mondays (the maintainer's call, Dec 18): meetings are posted a median of about five
  days ahead, so a weekly run would list many only after they happened. It still updates one PR, `calendar/olis`, and
  pushes only when its rows changed. A maintainer's commit on top of the branch stops the runs from rebuilding it
  until the PR merges, since a daily rebuild would otherwise replace an edit within a day.
- The site shows the type as a small label at the start of the event, not as its own column, so the table stays
  three columns wide on a phone. Each calendar event carries its type as `CATEGORIES`.
- A second feed, `/meetings.ics`, holds the key rows typed Public meeting; the subscribe box offers both.

## Options weighed
- **Types for parents (chosen):** each answers a parent's question (did the money change, can I testify, what
  changes at school, who said what, who decides now, what are districts doing, when is it).
- **One "Who said what" type (the first version):** mixed positions with changes of role, so the label said little;
  "Announcements" for the role changes was weighed and dropped, since budgets and orders are announced too.
- **Types by institution** (Legislature, Governor, State Board, report): sorts by who acted, which answers neither
  question.
- **Type as its own site column:** clearer on a wide screen, but squeezes the event text on a phone.
- **A feed per type:** six feeds to explain for little use; only committee meetings have a reason to be followed on
  their own.
- **Public hearing as the type (the first version):** says a parent can testify, but that's only known from the
  agenda, so a meeting listed early would be labelled wrongly until then.
- **Key dates until the agenda:** accurate, but a meeting would only join the committee feed once its agenda is
  posted, often days before.
- **Cite the agenda URL before the PDF exists:** nothing to archive; the API record is a real document of the meeting
  being scheduled, and is replaced as the citation once the agenda is archived.

## Revisit when
A row keeps needing two types, a type stays empty for a whole session, readers ask for a feed of another type, or
meetings regularly change after they are first listed.
