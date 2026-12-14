# Mechanisms, proposals and bills replace decisions and options

Status: accepted (2026-12-14, PR 1 of retiring decisions, #446). Supersedes
[20261121-2205-research-organized-around-decisions.md](20261121-2205-research-organized-around-decisions.md) once the
old files are retired; until then both models are in the repo.

## Context
Decisions gave research a shape, but they are one-off: each has a due date, a status and an outcome, and `decisions.md` holds
status prose that dates within months. Questions and promises drifted from the issues that carry the work. Meanwhile
the things readers compare (a fund, the formula, a revenue limit, PERS rates) outlast any decision, and the 2027
session will add bills that change them. Neutrality rests on every choice having a baseline, so the model needs a
home for baselines that doesn't depend on a decision existing.

## Decision
Organize research by topic and by mechanism: anything that affects school funding and that a law, a budget or a public body can
change. `analysis/mechanisms.csv` holds each mechanism with its baseline, cited, and the topic that explains it.
`analysis/proposals.csv` holds every proposal on record with its formality, `analysis/bills.csv` the bills, and
positions and bills point at mechanisms. Topics list the mechanisms they cover. This PR adds the files and their
checks beside the old ones; a later PR retires decisions, options, questions and promises with an inventory of where
each row went.

## Options weighed
- **Keep decisions and add proposals beside them**: no migration, but decisions keep their due dates and status
  prose, and a mechanism that has no pending decision (the formula between sessions) has no baseline checked.
- **Mechanisms as a kind of glossary term**: no new file, but the glossary defines words for readers; a baseline,
  who sets the mechanism and its page don't belong in a definition, and umbrella rows (state revenue, property tax limits) span several terms.
- **A separate mechanisms table with a baseline on every row (chosen)**: the check is stricter than the old one (every
  mechanism, not only each decision, needs a cited baseline), and proposals, bills and positions share one key. Costs:
  coarse rows to split later, and which issues get researched has no check beyond the issue audit.
- **Drop the structure and rely on topics alone**: least to maintain, but nothing machine-checks that a proposal is
  compared with its baseline.

## Revisit when
Mechanism rows split so often that ids churn, a proposal fits no mechanism more than a few times, or readers ask
for a view the topics can't give.
