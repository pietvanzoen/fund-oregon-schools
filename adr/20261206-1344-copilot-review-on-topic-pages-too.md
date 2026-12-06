# Copilot also reviews PRs that change topic pages or guides

Status: accepted (2026-12-06, PR #339)

## Context
`20261206-0452-copilot-review-on-code-prs-only.md` kept Copilot off content PRs. On PR #336, a research PR that
also changed `tools/`, Copilot caught two paraphrases of ORS 327.336 that misstated the statute. All three reviewers
had passed both over three rounds (#338). Each Copilot review spends one of the maintainer's premium requests and
adds review threads that must be resolved before merge.

## Decision
The workflow's `paths:` list adds `analysis/topics/**` and `analysis/guides/**`. Everything else in the earlier
record stands: one request per PR, made with `COPILOT_REVIEW_TOKEN`. `fos-work-issue` (`steps/pr.md`) says how to
handle its findings, and to write up a finding the reviewers missed as an `escaped-error` issue for the reviewers'
smoke test.

## Options weighed
- **All of `analysis/`**: also reviews PRs that only add CSV rows, What's new rows or glossary rows, where Copilot
  has little to check against. More requests and threads for less value.
- **Topic pages and guides only** (chosen): the reader-facing prose where a wrong paraphrase reaches readers. The
  maintainer picked this option.
- **Code PRs only** (the earlier record): leaves research prose checked only by our own reviewers, which #336
  showed can miss statute paraphrase errors.

## Revisit when
Copilot's findings on topic PRs turn out mostly noise over several PRs, or the reviewer prompts catch what
Copilot does (the #338 fixtures pass), or premium requests run short.
