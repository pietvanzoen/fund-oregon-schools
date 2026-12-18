# A vetted, add-only sources PR is approved and merged by a workflow

Status: accepted (2026-12-18, PR #518)

## Context
`fos-lead` vets every document on a sources PR and was meant to merge it itself, but the `main` ruleset needs one
approval, pietbot can't approve its own PR and can't bypass, so each one waited for the maintainer's click. GitHub
can't exempt a PR from the approval by the paths it changes, and merge queues and team reviewers need an
organisation; this repo belongs to a user.

## Decision
When the vetting step labels a PR `vetted`, the `source-pr-gate` workflow (`pull_request_target`, so main's copy of the
workflow and `tools/source_pr_gate.py` run, never the PR's code) checks the PR is add-only under `sources/`: no
changed, removed, `_prior/` or `orgs/` file, the queue and manifest only gain lines, every new manifest URL and its redirect is on
`check_sources.py`'s list of official hosts (government sites plus BoardBook, Invintus and the Oregon Encyclopedia), every added
document has a manifest line and every queued row was fetched on the branch. If so, it approves the
checked commit with `SOURCES_APPROVE_TOKEN`, kept in the `source-auto-merge` environment that only `main` may use,
and turns on auto-merge with pietbot's token so the merge deploys the site. A push after labelling removes the label, and the ruleset's "dismiss stale approvals on push" drops the approval (keep it on).
The watch-triage run never adds it.

## Options weighed
- **Keep the maintainer's click**: no new risk; every sources PR waits for them.
- **Auto-merge setting only**: saves the wait after approval, not the approval.
- **"Allow GitHub Actions to approve pull requests"**: no token, but repo-wide: any PR runs its own workflow
  files, and `style.yml` already holds `pull-requests: write`, so a branch could approve itself, code PRs included.
- **A token in a main-only environment** (chosen): a branch's workflows can't read it, so only main's gate approves.
  Costs one token and one environment to set up and renew.
- **A GitHub App as the approver**: the cleanest identity, the most setup.
- **Push with the fetch deploy key**: it bypasses the ruleset, so it would skip the required checks too.

## What's left to people
Suitability and value are still the vetting agent's judgement (`fos-lead` step 3); the gate only checks what a
machine can. An official document misjudged as relevant merges and stays (CLAUDE.md rule 1). The PR body keeps each
verdict for an audit after the fact.

## Revisit when
A wrong document merges through the gate, the approval token is exposed, the repo moves to an organisation (merge
queue, team reviewers), or the maintainer wants watch-triage PRs to merge too.
