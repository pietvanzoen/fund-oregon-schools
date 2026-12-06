# The watch digest is triaged by an unattended weekly session that never merges

Status: accepted (2026-12-06, PR #333)

## Context
The `watch-sources` Action fills a `watch-digest` issue with leads (`20261206-0524-watch-feeds-with-an-action-and-a-digest-issue.md`).
Turning leads into sources is `fos-lead`'s job, but that skill expects the maintainer in the session and merges
sources PRs whose documents all pass. A digest that waits for the maintainer to start a session goes stale.

## Decision
A weekly scheduled session follows a new skill, `fos-watch-triage`: `fos-lead`'s vetting rules, one sources PR per
digest that it never merges, issues created without asking (never `next` or `auto`), a decision table on the digest,
then the digest is closed.

## Options weighed
- **Unattended weekly session, no merge** (chosen): the digest is worked every week, and the maintainer reviews one
  PR instead of every item. Costs one model run a week (none when no digest is open) and some issues the
  maintainer may close.
- **Run `fos-lead` with the maintainer each week**: the most control, but it waits on the maintainer's time, which
  is what the watcher was meant to avoid.
- **Let the unattended run merge all-pass sources PRs, as `fos-lead` does**: less for the maintainer to do, but
  nobody would check the vetting before the documents reach `main`, and `sources/` on `main` is never edited.
- **Show drafted issues in the digest comment and create them only after a yes**: matches `fos-lead` step 5, but
  leaves the digest open, and the next run's items pile onto it.

## Revisit when
The maintainer merges the weekly PRs unchanged for a month (consider letting all-pass PRs merge), or closes most of
the issues the run opens (tighten what counts as worth an issue).
