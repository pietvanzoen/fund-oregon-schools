# Copilot is asked to review a PR once, by the workflow; agents never ask

Status: accepted (2026-12-17, PR #480)

## Context
`20261216-2333-copilot-review-at-most-two-requests.md` let an agent ask once more after fixes. pietbot's Copilot
premium-request quota runs out quickly, and a request made then gets only a comment: "Copilot was unable to review
this pull request because the user who requested the review has insufficient remaining quota." Two independent
Claude code reviewers now run on every code PR (`20261217-1406-two-code-reviewers-on-every-code-pr.md`), so a
second Copilot pass adds less than the quota it spends.

## Decision
The `copilot-review` workflow's request is the only one. Agents never ask; the maintainer may, by hand. A quota
comment in place of a review is noted in the PR, not retried.

## Options weighed
- **One request, by the workflow (chosen):** spends the least quota; a PR with fixes after Copilot's review gets no
  second Copilot pass unless the maintainer asks.
- **Keep the cap at two:** a second pass on the fixes, at twice the quota.
- **Turn the workflow off:** no quota spent, but loses the only reviewer from a different model family.

## Revisit when
pietbot's Copilot quota stops running out, or Copilot catches something on a second pass that the Claude reviewers
missed.
