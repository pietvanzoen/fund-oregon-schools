# Search groups hits by document and indexes transcripts in runs of lines

Status: accepted (2026-12-13, PR #441)

## Context
After PR #432 fixed query errors, a harder agent test (25 questions on pages `analysis/` doesn't cite, reworded
without document names, `analysis/` off-limits, three Opus runs per arm) still went to grep: 20.3 valid answers
against 22.3. Search missed two hearing-transcript questions in every run. Each transcript line was its own row, so
when a query matched only some words, long PDF pages with many of them outranked the one-line row; a sentence split
across lines wasn't found at all. Pages of one long document also filled the 15 results, crowding out other
documents. And `tools/doc.py` couldn't open a transcript whose audio isn't archived or a `.txt` that is itself the
archived file, so agents who found the right hit couldn't read the answer.

## Decision
- Transcripts are indexed in overlapping runs of 6 lines (step 3). A hit is cited at the run's line with most of the
  query's terms, so citations stay `[VID:<path>@H:MM:SS]` of one line.
- `find()` groups archived-document (`src`) hits by document: each result is the best page, with up to 8 other
  matching pages or times listed as `also`, and it reads further down the ranking until it has n documents (one long
  document can match hundreds of pages). Other kinds stay one result per row.
- `doc.py` opens `.txt` originals and transcripts without archived media, cites transcript lines as VID, and
  `-C N` shows lines around each `--grep` match.
- Research PRs list search misses in a fixed form, and `tools/search_misses.py` collects them from merged PR
  bodies and re-runs each query. Once a month (RUNBOOK, "Search misses") the ones search still misses become eval
  questions with origin `log`, so the sets grow from real failures, not only from questions written to test search.
  The run's log itself stays in `.cache/`, which goes with the run's container.
- `eval` is now a required check on main (maintainer, Dec 14), so the workflow runs on every PR and passes at once
  when the PR changes nothing in search or the eval. A `paths` filter would leave other PRs waiting on a check that
  never runs.
- The eval counts a result as a hit when its page or one of its `also` pages is gold, and treats each transcript
  line as a page.

## Results
Eval (doc@15): questions 93.0% to 96.5%, paraphrase 80.7% to 82.2%, typed 52.2% to 65.0%. P@15 now counts `also`
pages, so it isn't comparable with #432's numbers. Agent test, same 25 questions: search 24, 23, 22 valid (mean 23.0,
75 calls a run) against grep 22, 22, 23 (mean 22.3, 86 calls). Before `doc.py` could open transcripts: 20, 22, 23.
The agent test ran before results read past the first 75 rows, which only adds documents. Details: `tools/tests/search_eval/AB.md`.

## Options weighed
- **Rank transcript lines higher (a kind boost)**: tunes one corpus against the others and still misses split
  sentences. Not chosen.
- **Collapse duplicate pages at output** (the third part planned for this PR in #431): the agent test showed no
  miss caused by duplicates. Left out until one does.
- **Group only in the printed output**: the eval and `--json` callers would still see crowded results. Grouping in
  `find()` instead (chosen).

## Revisit when
Agents cite a window's wrong line (the best-line pick uses 5-letter stems, not the index's stemmer), or the `also`
lists hide pages that should rank on their own.
