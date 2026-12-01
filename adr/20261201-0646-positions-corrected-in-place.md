# A wrong positions row is corrected in place; git keeps the history

Status: accepted (2026-12-01, PR #NNN). Supersedes [20261122-1718-correcting-append-only-rows.md](20261122-1718-correcting-append-only-rows.md)

## Context
`analysis/positions.csv` was append-only: a wrong row was corrected by appending a new row whose `replaces` column
held the wrong row's line number, so the file kept "a record of what the archive said and when". In practice the
site hid replaced rows, so readers saw a correction the same way as an in-place edit; every change already went
through a PR that says what was corrected, plus a `correction` row in What's new; and news records are corrected in
place (`20261123-0249-correcting-news-records.md`). The rule cost a column, line-number logic in
`check_citations.py` and `archive.js`, four hidden duplicate rows out of 17, and an exception when `venue` was added
(#241). It also left no way to remove a row that fails the inclusion rule (#240).

## Decision
Correct a wrong row in place, and delete a row that shouldn't be there. The PR says what changed and why; What's
new gets a `correction` row; git keeps the earlier versions. The `replaces` column and the replaced rows are gone.

## Options weighed
- **Keep append-only with `replaces`**: the file itself shows a correction, which helps agents and volunteers who
  work in depth-1 clones or read-only setups with no git history, and a nightly run can't quietly reword a stance.
  But readers never see it, it can't remove a row, and it needs its own code and exceptions.
- **Edit in place; history in git, the PR and What's new (chosen)**: one row per stance, no line-number coupling,
  the same as other analysis files. Costs: a correction is invisible without git, and a reworded stance is caught
  only by the PR description and the fact-check reviewer, whose positions check now covers changed rows.
- **Edit in place with a dated note in the row**, as news records do: keeps a trace without git, but adds a column
  readers don't need; What's new already tells them.

## Revisit when
A changed stance gets past review without the PR saying why, or volunteers need correction history without git.
