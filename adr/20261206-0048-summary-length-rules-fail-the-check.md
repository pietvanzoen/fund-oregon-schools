# Summary length rules fail the check

Status: accepted (2026-12-06, PR #323)

## Context
`20261205-2225-short-durable-topic-summaries.md` set the "In short" limits (two or three sentences, 25 words a
sentence, 40 in all) and had `tools/check_citations.py` warn on them, because every summary then broke them. PR #323
rewrote all 13 topic summaries to the limits; the guide summary already met them.

## Decision
`tools/check_citations.py` fails, instead of warning, on a topic or guide summary that isn't two or three sentences,
has a sentence over 25 words or runs past 40 words. This supersedes the warning in
`20261205-2225-short-durable-topic-summaries.md`; the rest of that record stands.

## Options weighed
- **Keep warnings**: lets a long summary through when a page is updated in a hurry, and warnings pile up unread
  (95 on main today).
- **Errors** (chosen): every summary meets the limits, so the check costs nothing now and keeps cards short.

## Revisit when
A summary needs more than 40 words to be accurate, or the card layout changes.
