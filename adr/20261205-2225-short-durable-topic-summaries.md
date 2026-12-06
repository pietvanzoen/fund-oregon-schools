# Topic summaries are short and durable: about 35 words, one question, nothing that dates

Status: accepted (2026-12-05, PR #318). Warning superseded by [20261206-0048-summary-length-rules-fail-the-check.md](20261206-0048-summary-length-rules-fail-the-check.md)

## Context
One `summary` serves two places: the "In short" box at the top of a topic page and the topic's card, shown on hover or
tap wherever the topic is linked. Summaries had grown to 96-222 words (median 108), 11 of 12 had a sentence over 40
words, and nothing measured length (#261). Vale skips front matter, so the style check never saw them either.

## Decision
`STYLE.md`, "In short": written for a parent with no budget background; two or three sentences, about 35 words, at
most 25 a sentence; one main question, the first sentence saying what the thing is; at most one rounded figure; no
dated news; no position of an official or group; a gap only when it's the page's main point, worded "No document yet
shows whether …"; official terms with a short definition; no abbreviations. `tools/check_citations.py` warns on a
topic or guide summary whose sentence count isn't two or three, with a sentence over 25 words, or over 40 words in all.

Guides will stop placing topic summaries and write their own cited step text, in a separate PR; that will supersede
part of `20261128-0005-guides-built-from-topic-summaries.md`. This record doesn't change guides.

## Options weighed
- **Length limits of 30 words a sentence and 75 in all**: still too long for a card shown on hover.
- **40 and 100**: matches Vale's 40-word sentence limit for body text, but leaves room for two figures and a position.
- **55 and 130** (codify today's lengths): changes nothing.
- **25 a sentence and about 35 in all, a warning past 40** (chosen): fits a card and one phone screen.
- **Dated news and positions in the summary**: more current at the top, but they go stale first, and a sentence can't
  carry a position fairly, which is why people get no summary. **Leave them to "Our analysis"** (chosen).
- **A gap sentence on every summary**: most pages would end on what's missing. **Only when the gap is the main point**
  (chosen).

## Revisit when
Summaries routinely need more than one figure to be right, or readers say the In short box says too little.
