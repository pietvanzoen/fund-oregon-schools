# One icon per meaning, beside its word, and none for judgements

Status: accepted (2026-12-10, PR #407). Option kinds, decision status and the decisions page it mentions were retired in #450 ([20261214-2307-mechanisms-proposals-bills-replace-decisions.md](20261214-2307-mechanisms-proposals-bills-replace-decisions.md)); the rest stands.

## Context
A review of the site's icons (Dec 9, 2026) found the calculator icon also marking charts and diagrams, the bookmark
marking guides and every other page, mixed citation chips showing the document icon, the info circle standing for
glossary terms, and home-page icons that read as verdicts (a ticked box for open decisions, scales for the formula,
a target for results). Option kinds and status had no cue and three wordings. The maintainer chose to keep our own
drawn set as placeholders until a designer delivers a commissioned one.

## Decision
Each icon has one meaning and appears beside its word; the set and rules are in `site-11ty/design/README.md`
("Icons"). New: stack, chart, diagram, guide, question, diff; replaced: info circle by term (book), ticked box by
decision (fork), scales by share (pie slice), target by school. No icon marks a stance, rating or judgement.
Option kinds and status are text pills. Navigation stays text.

## Options weighed
- **Our own 24-grid line icons, names kept for the designer's swap** (chosen): no dependency; the commissioned set
  replaces paths without touching callers.
- **An icon library (Lucide, Tabler)**: well drawn, but a dependency for about 25 icons, and its metaphors aren't
  checked against the no-verdict rule.
- **Icons for stances, status or option kinds**: faster to scan, but any symbol for a stance or rating is a verdict,
  and symbols for "baseline" would be invented; text pills keep the word as the cue.
- **Icons in navigation**: read once, short words; left out.

## Revisit when
The commissioned set arrives (swap the paths), or a new recurring item needs a cue.
