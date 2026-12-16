# Agent A/B: does search.py beat grep?

The eval scores search on fixed queries. This test scores what matters in the end: whether a research agent finds
the page that answers a question, and how many tool calls it takes, with search.py against grep. Run it by hand
for a bigger search change (it costs model time); `adr/20261212-2030-search-query-modes-and-frozen-eval.md`.

1. Pick 30 questions from `questions.csv`, half with `origin` uncited or transcript. Put `N. [id] question` lines in
   a file the agents can read; keep the gold out of their reach.
2. Start three agents per arm, on the model the nightly runs use, each with the brief below and its arm.
3. Score each answer: valid if a cited page states the answer (the gold, a page with the same text, or another page
   you check by hand that says it; add those to the question's gold). Report valid answers, calls per question and
   failed searches per arm, with each run's numbers.

Brief (fill in the paths):

> Answer each question in `<questions file>` by finding the archived source page that states the answer. Cite pages
> as `[SRC:<path under sources/> p.<page>]`, `[SRC:<path>]` or `[VID:<path>@H:MM:SS]`. Don't modify anything.
> Arm SEARCH: find sources with `python3 tools/search.py`; you may read `analysis/` (it cites sources) and read
> pages with `python3 tools/doc.py`; don't grep, find or ls over `sources/`. Arm GREP: find sources with
> grep/rg/find/ls over `sources/` and `analysis/` and read pages with `tools/doc.py`; don't run `tools/search.py`.
> Both: no web, at most 8 tool calls per question. Write one JSON line per question to `<output file>`:
> `{"q": "<id>", "found": [...], "answer": "...", "calls": N, "search_calls": N, "errors": N}`.

## Results

Dec 12, 2026 (Opus 5.5, 30 questions, 3 runs per arm; PR for issue #431). The grep arm doesn't use search.py, so it
ran only before the change.

| Arm | Valid answers (per run) | Calls per question | search.py calls that failed or found nothing |
|---|---|---|---|
| grep | 29, 29, 29 | 2.8 | — |
| search.py before | 27, 28, 28 | 3.6 | 30% (58 of 193) |
| search.py after | 28, 30, 26 | 2.9 | 0 of 134 in the search log (agents reported 9 thin results) |

### Harder test

Dec 13, 2026 (Opus 5.5, 3 runs per arm). The 25 reworded questions in `ab_hard.md` (pages `analysis/` doesn't
cite, no document names), `analysis/` off-limits to both arms, at most 6 calls a question. Valid answers include
hand-checked pages other than the gold (q29's LFO highlights, q41's QEM report p.107).

| Arm | Valid answers (per run) | Calls per run | Misses in most runs |
|---|---|---|---|
| grep | 22, 22, 23 | 83, 84, 90 | q10, q11 |
| search.py after #432 | 22, 20, 19 | 85, 78, 80 | transcripts q16, q25; q11, q17, q23 |
| + grouped results, transcript runs | 20, 22, 23 | 84, 89, 70 | q16, q23 (doc.py couldn't open the transcript or .txt) |
| + doc.py opens transcripts and .txt | 24, 23, 22 | 72, 69, 84 | q11, q23 (a headerless Census table) |
