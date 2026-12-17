# Every code PR gets two independent code reviewers: the built-in /code-review and a repo-rules prompt

Status: accepted (2026-12-17, PR #TBD)

## Context
Enhancement PRs got one fresh reviewer agent whose prompt lived inline in `fos-work-enhancement`. PRs opened from
other threads got none (#423 changed a workflow with no reviewer), and research PRs that change a derive script
got only the fact-checker. Copilot's review runs out of pietbot's premium-request quota (no review on #464) and is
capped at two requests per PR (`20261216-2333-copilot-review-at-most-two-requests.md`). On Dec 17 the built-in
`/code-review high` was run on the first commit of #470, #475 and #464, before their reviewer fixes. It found
about half of the reviewer's findings on #470 and #475, all three of #464's, and real bugs the reviewer missed
(a parser that fails on a new district, a district label check that passes roster pages). It missed what needs
the repo's rules or the page as a reader sees it: dead CSS, reuse of a shared constant, a narrow control,
headings and hints left behind.

## Decision
Every PR that changes code (CLAUDE.md rule 14) gets two fresh agents before it opens: one runs `/code-review high`
on the branch for bugs, the other runs `fos-work-issue/reviewers/code.md` for the repo's rules (functional core
and imperative shell, tests, reach, size, workflows, accessibility). A root `REVIEW.md` tells `/code-review` what
counts as Important here and what to skip. `code.md` now states functional core and imperative shell for all
code, not only the site.

## Options weighed
- **Both reviewers (chosen):** bugs and repo rules each get a reviewer built for them; costs two agent runs per
  code PR from plan usage.
- **Only `/code-review`:** one run, but it misses the repo-rule and reach findings the custom reviewer catches.
- **Only the custom reviewer, moved to a file:** keeps cost flat, but misses the bugs `/code-review` found above.
- **Managed Code Review on GitHub:** reviews every PR whoever opens it, but needs a Team or Enterprise plan.
- **Claude in a GitHub Action:** runs on every PR, but needs an API key or OAuth secret and pays per run.
- **`/code-review ultra`:** deeper, but $5 to $25 a run after three free runs.
- **`/simplify` as a reviewer:** it edits the code, so it isn't independent; `/security-review` on every PR adds
  little to a static site, and the workflow checks sit in `reviewers/code.md`.

## Revisit when
A code PR merges with a bug both reviewers missed, or the cost of two runs per PR starts to crowd out other work.
