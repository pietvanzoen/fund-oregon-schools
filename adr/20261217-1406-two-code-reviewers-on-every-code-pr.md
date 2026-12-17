# Every code PR gets two independent code reviewers: the built-in /code-review and a repo-rules prompt

Status: accepted (2026-12-17, PR #TBD)

## Context
Enhancement PRs got one fresh reviewer agent, with its prompt inline in `fos-work-enhancement`. PRs opened from
other threads got none: #423 changed a workflow with no reviewer. Research PRs that change a derive script got only
the fact-checker. Copilot's review runs out of pietbot's premium-request quota (no review on #464), and it is
capped at two requests per PR (`20261216-2333-copilot-review-at-most-two-requests.md`).

On Dec 17 the built-in `/code-review high` was run on the first commit of #470, #475 and #464, before their
reviewer fixes. It found about half of the reviewer's findings on #470 and #475, and all three of #464's. It also
found real bugs the reviewer missed, such as a parser that fails on a new district and a district label check that
passes roster pages. It missed findings that need the repo's rules or the page as a reader sees it: dead CSS, a
shared constant not reused, a narrow control, headings and hints left behind.

## Decision
Every PR that changes code (CLAUDE.md rule 14) gets two reviewers before it opens. The session runs
`/code-review high` on the branch for bugs. A fresh agent runs `fos-work-issue/reviewers/code.md` for the repo's
rules. A root `REVIEW.md` tells `/code-review` what counts as Important here and what to skip. Agent instructions
(`.claude/`, `CLAUDE.md`) aren't code under rule 14: a bug finder has little to say about prose, and Copilot's paths
still cover them.

`/code-review` runs as a forked skill in the session. The docs don't say whether it sees the session's reasoning,
so the repo-rules reviewer stays a fresh agent that certainly doesn't.

## Options weighed
- **Both reviewers (chosen):** bugs and repo rules each get a reviewer built for them. Costs two runs per code PR
  from plan usage.
- **Only `/code-review`:** one run, but it misses the repo-rule and reach findings.
- **Only the custom reviewer, moved to a file:** cost stays flat, but it misses the bugs `/code-review` found.
- **Managed Code Review on GitHub:** reviews every PR whoever opens it, but needs a Team or Enterprise plan
  (code.claude.com/docs/en/code-review).
- **Claude in a GitHub Action:** runs on every PR, but needs an API key or OAuth secret and pays per run.
- **`/code-review ultra`:** deeper, but $5 to $25 a run after three free runs (code.claude.com/docs/en/ultrareview).
- **`/simplify` as a reviewer:** it edits the code, so it isn't independent.
- **`/security-review` on every PR:** adds little to a static site; the workflow checks sit in `reviewers/code.md`.

## Revisit when
A code PR merges with a bug both reviewers missed, or two runs per PR start to crowd out other work.
