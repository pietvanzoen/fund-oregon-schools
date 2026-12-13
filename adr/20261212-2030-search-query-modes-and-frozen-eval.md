# Search reads queries as typed and is measured on frozen query sets

Status: accepted (2026-12-12, PR #432)

## Context
`tools/search.py` passed the query straight to SQLite FTS5, so `2027-29`, `$8.2 billion`, a comma figure, an
apostrophe or a question mark was a syntax error, and every word had to be on one page. In an agent test (30
questions, three Opus runs per arm), 30% of search.py calls failed or found nothing, and agents found pages faster
with grep (2.8 calls a question against 3.6). About half the archived documents aren't cited in `analysis/`, so
search or grep is the only way to reach them. Nothing measured search, so changes couldn't be compared.

## Decision
By default, search quotes every word of the query (a chunk like `2027-29` becomes the phrase "2027 29", the way the
index splits it) and drops a few question words, ranks pages with every word first, then fills the results with
pages that have some of them. `--raw` keeps FTS5 syntax. Each run appends query, hits and error to
`.cache/search_log.jsonl`, and research PRs report it. `tools/eval_search.py` scores search on three frozen query
sets in `tools/tests/search_eval/` (57 questions agents wrote from a page without searching, 281 cited claims
rewritten as questions, 464 figures and glossary terms as typed); a hit on any gold page or a page with the same text
counts. CI runs `--check` on PRs that touch search or the eval and fails when the paraphrase or typed set drops more
than 2 standard errors below the base branch's `baseline.json` (a PR that edits the sets is checked against its own,
and its set changes are reviewed by hand); the 57 questions are too few to gate, so it lists the ones lost. An agent
A/B (search arm vs grep arm, `tools/tests/search_eval/AB.md`) is run by hand for bigger changes.

## Options weighed
- **Another engine** (tantivy, Meilisearch, Pyserini, qmd, embeddings): tantivy scored the same recall given the same
  terms; the others need a server, a JVM or model downloads cloud sessions can't make. The losses were in query
  handling, not ranking. Not chosen; stays within the stdlib rule.
- **AND, falling back to OR only when nothing matches**: fewer loose hits, but in prototypes recall@15 was a few
  points lower than filling with OR.
- **NEAR proximity first, a document-title field, glossary acronym expansion**: no measurable gain in prototypes
  (within noise); left out until a set shows one.
- **Evaluating on citations as they stand in `analysis/`**: free, but scores move with every research PR and the
  claims share wording with their sources. Frozen, reworded sets instead (chosen).
- **Gate in the main check job**: runs on every PR, but research PRs don't change search. Only search PRs (chosen);
  scores drift a little as the archive grows (BM25 counts every row), so a search PR rewrites the baseline. CI compares with the base branch's copy, so the rewrite can't hide a drop.

## Revisit when
The archive grows about 10x (index build past 10 s), the question set shows a ceiling that only paraphrase matching
would fix, or the search log shows a common failure the sets don't cover. Grouped output, duplicate pages, transcript
windows and coverage of `.xlsx`, `.docx` and HTML sections are the next steps in issue #431.
