# Copilot is asked to review a PR at most twice

Status: superseded by [20261217-1425-copilot-asked-once.md](20261217-1425-copilot-asked-once.md)

## Context
`20261206-1344-copilot-review-on-topic-pages-too.md` keeps the workflow at one request per PR. Agent sessions
also asked Copilot again after each push of fixes, so PR #472 got five requests in 20 minutes, each spending one of
pietbot's Copilot premium requests. That quota ran out on Dec 15, 2026, and a request made after that gets no review.
On #473 the timeline showed a request as pietbot before each push's workflow run, which logged "already asked":
pietbot's own Copilot settings (Code review: automatic review, "Review new pushes") request on open and on every
push, which no repo rule can count. The cap holds only with "Review new pushes" off in pietbot's settings.

## Decision
At most two Copilot review requests per PR, counted from the PR timeline, whoever made them. The workflow still makes
the first and only the first; an agent may make one more after pushing fixes (CLAUDE.md rule 13, `fos-work-issue`
`steps/pr.md`). Past two, only the maintainer asks.

## Options weighed
- **Workflow only, agents never ask** (the earlier records): fixes to Copilot's findings go unchecked by Copilot
  unless the maintainer asks by hand.
- **Two requests, the second by an agent** (chosen): one check of the fixes, at a fixed cost per PR. The maintainer
  picked two.
- **Workflow asks again on every push, up to two**: spends the second request on the first follow-up push, which may
  be a merge from `main` rather than a fix.

## Revisit when
Copilot's second pass rarely finds anything, or pietbot's quota keeps running out before month end.
