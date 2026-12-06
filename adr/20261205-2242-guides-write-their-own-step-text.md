# Guides write their own cited step text and link the topic page

Status: accepted (2026-12-05, PR #321)

Supersedes part of [20261128-0005-guides-built-from-topic-summaries.md](20261128-0005-guides-built-from-topic-summaries.md): the placed topic summaries.

## Context
Topic summaries became card text of about 35 words (`adr/20261205-2225-short-durable-topic-summaries.md`). Placed in a
guide, they repeated the step's joining sentences and answered different questions than their step. The maintainer
chose to have guides write their own step text. Nothing then keeps a guide in step with its topics, so checks must.

## Decision
Guides stop placing summaries; a `<!-- site: summary <slug> -->` marker is an error. Each `##` step is our own text,
cited like any analysis, and links the topic page it is built from. Front-matter `topics` lists those topics in step
order, at most one per step (a step that only points elsewhere has none); each must be linked in the body, and first links must come in that order. Three drift checks:
- `check_citations.py` warns when a dollar amount or percentage in a step isn't anywhere on its topic page.
- With `--pr`, it warns when a PR changes a listed topic file and not the guide.
- The fact-check reviewer reads each step built from a topic the PR changes and reports any that no longer agrees.

## Options weighed
- **Placing topic summaries** (the old way): updates itself, but forces summaries to suit the guide and repeats the
  step's sentences.
- **A separate guide-step field in each topic:** two texts per topic to check, and it still drifts. The maintainer declined.
- **Own cited text plus drift checks** (chosen): the step answers its own question; the checks flag drift cheaply.
- **A nightly re-read of guides against topics:** catches wording drift, but costs tokens every night for rare changes.
- **Requiring `[DER:]` tags for guide figures:** most guide figures are source amounts, not derived ones.

## Revisit when
The warnings fire on most topic PRs without a real change (too noisy), or a guide is found out of date despite them.
