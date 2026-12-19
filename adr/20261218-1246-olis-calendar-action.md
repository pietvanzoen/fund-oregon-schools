# Upcoming committee meetings are timeline rows, written weekly by an Action that opens a PR

Status: accepted (2026-12-18, PR for #53); extended by `20261219-0110-timeline-event-types.md` (types; meetings listed before their agenda, cited to the
meeting record, which changes "a meeting gets a row once its agenda lists items" and "cited only to agendas" below;
the committee meetings feed; reads from 14 days back so an early row whose meeting passed is settled; runs daily, not weekly)

## Context
During the 2027 session people need to know when school funding comes up in committee. The Legislature posts
agendas in OLIS about a week ahead, and its OData API (api.oregonlegislature.gov) lists each meeting and agenda item.
Cloud sessions can't count on reaching it. The maintainer decided the shape on #53 (Dec 17, 2026): rows in
`analysis/timeline.md`, every meeting of the tracked committees marked key or minor, no bill watch list, a calendar
feed of key rows, and a new weekly Action that opens a PR.

## Decision
- **Rows:** a minor row ends its event with `(minor: <reason>)`; a row without it is key, so the existing rows need
  no marker. `check_citations.py` checks the marker's form and that rows stay in date order. The timeline page shows
  each section's key rows and collapses its minor rows under them, with the reason; the home page's Coming up and
  the feed take key rows only.
- **Feed:** `/timeline.ics`, built with the site from key rows dated today or later, as all-day events (the meeting
  time is in the title). Each event's id comes from its date and citations, so a corrected row updates in place.
- **Upkeep:** `tools/olis_calendar.py` (stdlib) reads meetings from today on for the Ways and Means committee and its
  Education Subcommittee and the Senate and House Education committees, plus the House Revenue and Senate Finance
  and Revenue committees' forecast meetings (one row for their joint meeting). Each row is cited to the meeting's
  agenda PDF, queued and archived as `legislature/olis/<session>/agenda_<code>_<YYYY-MM-DD-HHMM>.pdf`. A row is key
  when an item's title names funding, the formula, the Quality Education Model, reserves, a forecast or the
  Department of Education, or a budget (except in the full committee, which hears every agency's budget), or its
  bill is in `analysis/bills.csv`. A meeting gets a row once its agenda lists items. Rows the tool wrote (`<committee> meets, <time>: ...`,
  cited only to agendas) that are dated today or later are rewritten each run and dropped when the meeting is
  cancelled or gone. The maintainer's call stands: a row that was key stays key, one marked minor with their own
  reason keeps it, and a row they reworded or cited further is theirs and left alone.
- **Action:** `olis-calendar` runs Mondays after the weekly refresh, pushes the bot's own branch `calendar/olis`
  (rebuilt from main each run) with the deploy key and opens or updates one PR labelled `needs-human` and
  `no-update`. A PR opened with `GITHUB_TOKEN` starts no workflows, so the Action starts `check` on the branch by
  `workflow_dispatch`, and builds the site itself, since the site build and linters don't run on that PR. An agenda
  that fails to download stays queued (cited as pending) and the PR still opens; the run then goes red.

## Options weighed
- **Rows in timeline.md (chosen by the maintainer)** over a separate `calendar.csv` and page: Coming up picks rows up
  with no new page type. Cost: rescheduled meetings need corrected rows, which the Action does.
- **A `key`/`minor` word on every row** over marking only minor rows: more explicit, but adds a marker to 37
  existing rows that are all key. Marking only minor rows keeps the table as it is.
- **New weekly Action (chosen by the maintainer)** over adding the agenda feeds to the watch digest: the digest needs a
  session to write each row by hand; the Action writes them and the maintainer reviews one PR.
- **Classify by keywords** over reading each agenda PDF: agenda item titles from the API are enough to tell a funding
  item, and the maintainer checks each call in the PR.
- **Timed events in the feed** (DTSTART with a time zone): needs a `VTIMEZONE` block; all-day events with the time in
  the title are simpler and still show the day.

## Revisit when
The Action's PRs need many key or minor corrections (tune `KEY_RE`), the API changes its fields, the maintainer wants
Quality Education Commission or interim legislative days added automatically, or the repository setting that lets
Actions open PRs is off (the run fails at the PR step: turn it on, or switch the PR step to a token that can).
