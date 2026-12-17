# One of the two nightly runs works the Enhancements queue

Status: accepted (2026-12-09, PR #384). The one code reviewer is superseded by [20261217-1406-two-code-reviewers-on-every-code-pr.md](20261217-1406-two-code-reviewers-on-every-code-pr.md)

## Context
Two scheduled runs a night worked the Research queue (1:40 a.m. and 4:37 a.m. Pacific), and nobody worked the
Enhancements queue (#123) unless the maintainer started a session. Enhancement work (the site, tools, workflows)
waited while the second research run often found nothing free or skipped because three research PRs were open.

## Decision
The 4:37 a.m. run works the Enhancements queue with `fos-work-enhancement`; the 1:40 a.m. run stays on research.
`tools/next_issue.py --enhancements` picks with the same "free" test as the Research queue. The run builds only an
issue that leaves no open choice for the maintainer; otherwise it comments the options with a recommendation and adds
`needs-judgement`. Every enhancement PR gets `needs-human` and one independent code reviewer, and the run skips while
two nightly enhancement PRs are open.

## Options weighed
- **Second run on enhancements** (chosen): one research PR and one enhancement PR a night at most, with no extra
  scheduled task. Costs: half the nightly research capacity, and a second kind of PR for the maintainer to review.
- **A third scheduled run**: keeps both research runs. Costs: more review load than the maintainer keeps up with
  (runs already skipped on Dec. 8 with three PRs waiting).
- **One run alternating queues by night**: same capacity as the chosen option, but harder to tell which queue a
  given night works.
- **Keep enhancements manual**: the maintainer starts each one. The queue stalls when they're busy.
- **The three research reviewers for code PRs**: they check citations, quotes and fairness, not code, so one code
  reviewer plus CI's linters, site build and Copilot review replace them.

## Revisit when
Enhancement PRs often stop at the ready check (the queue holds issues that need design decisions), or review falls
behind with both kinds of PRs open.
