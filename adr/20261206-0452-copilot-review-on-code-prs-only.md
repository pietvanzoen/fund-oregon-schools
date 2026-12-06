# Copilot reviews PRs that change code, requested by a path-filtered workflow

Status: accepted (2026-12-06, PR #329). Superseded by [20261206-1344-copilot-review-on-topic-pages-too.md](20261206-1344-copilot-review-on-topic-pages-too.md)

## Context
The maintainer wants a Copilot code review on PRs that change code (`tools/`, the site build, workflows) or agent instructions (`.claude/`, `setup/`, `CLAUDE.md`), not on
the many content PRs (`analysis/`, `sources/`, docs). GitHub's automatic Copilot review is a branch ruleset option
that applies to every PR on the branch, with no path filter.

## Decision
`.github/workflows/copilot-review.yml` runs on PRs whose changed files match its `paths:` list and asks Copilot to
review through the REST review-requests endpoint (`copilot-pull-request-reviewer[bot]`). It asks once per PR: it
skips when the PR's timeline shows Copilot was already asked (the pulls API never lists Copilot as a requested
reviewer), so later pushes don't trigger re-reviews. It skips drafts
until they're marked ready, and PRs from forks (they get no secrets).

The request is made with `COPILOT_REVIEW_TOKEN`, a repository secret holding the maintainer's fine-grained personal
access token (this repository only, Pull requests: read and write). A Copilot review is billed to the user who
requests it, and GitHub answers 200 but silently drops a request made with the Actions token or with the
`pietbot` account (neither has a Copilot seat; tested on PR #329). Each review spends one of the maintainer's
Copilot premium requests. Without the secret the workflow skips with a notice; when GitHub drops the request it
fails, so a lapsed seat or token shows up as a red check.

## Options weighed
- **Path-filtered workflow** (chosen): reviews only code PRs; the path list lives in one file. Costs a personal
  token in a secret, which expires and must be renewed.
- **Workflow with the Actions token**: no secret, but GitHub drops the request (tested).
- **Ruleset "Request pull request review from Copilot"**: no code, but reviews every PR, content included.
- **Copilot content exclusion for `analysis/` and `sources/`**: hides those paths from every Copilot feature, not
  just review, and may need a paid organization plan.
- **CODEOWNERS naming Copilot**: not supported as far as we found.

## Revisit when
GitHub adds a path filter to automatic Copilot review, or lets the Actions token request a Copilot review.
