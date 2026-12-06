# Copilot reviews PRs that change code, requested by a path-filtered workflow

Status: accepted (2026-12-06, PR #N)

## Context
The maintainer wants a Copilot code review on PRs that change code (`tools/`, the site build, workflows), not on
the many content PRs (`analysis/`, `sources/`, docs). GitHub's automatic Copilot review is a branch ruleset option
that applies to every PR on the branch, with no path filter.

## Decision
`.github/workflows/copilot-review.yml` runs on PRs whose changed files match its `paths:` list and asks Copilot to
review through the REST review-requests endpoint (`copilot-pull-request-reviewer[bot]`). It asks once per PR: it
skips when Copilot was already asked or has reviewed, so later pushes don't trigger re-reviews. It skips drafts
until they're marked ready, and PRs from forks (their token is read-only).

## Options weighed
- **Path-filtered workflow** (chosen): reviews only code PRs; the path list lives in one file.
- **Ruleset "Request pull request review from Copilot"**: no code, but reviews every PR, content included.
- **Copilot content exclusion for `analysis/` and `sources/`**: hides those paths from every Copilot feature, not
  just review, and may need a paid organization plan.
- **CODEOWNERS naming Copilot**: not supported as far as we found.

## Revisit when
GitHub adds a path filter to automatic Copilot review, or the workflow's token is refused by the review request.
