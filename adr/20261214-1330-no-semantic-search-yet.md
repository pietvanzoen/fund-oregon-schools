# Semantic (embedding) search: tested, not adopted yet

Status: accepted (2026-12-14, PR #445)

## Context
After #441, search ties or beats grep in the agent test, but it matches words, not meaning: a claim reworded away from
the page's wording is found less often (paraphrase set, P@15 71.3%). The maintainer asked whether a semantic tool
(ck, qmd, embeddings) would help, and allowed Hugging Face in the cloud environment to test it.

## What was tested
All on the frozen sets in `tools/tests/search_eval/`, archived documents only. Passages were 200-word chunks with a
50-word overlap over the same rows as the search index (34,474 chunks). "Combined" merges search.py's ranking with
the embedding ranking by reciprocal rank fusion (k = 60), weighting search.py 2:1; one weight was tried after 1:1,
to limit fitting to the eval.

| Approach | Questions P@15 | Paraphrase P@15 | Typed P@15 | Cost |
|---|---|---|---|---|
| search.py (after #441) | 89.5% | 71.3% | 58.3% | 1 s index build |
| bge-small embeddings alone | 64.9% | 58.2% | 19.1% | 57 min build on 4 CPUs, 53 MB, 133 MB model |
| search.py + bge-small, combined | 87.7% | 76.4% | 58.7% | the same build |
| search.py's top 50 reranked by bge-small at query time | 87.7% | 76.0% | 58.7% | no build; about 10 s per search |
| static embeddings (potion-base-8M) combined | 84.2% | 68.0% | 54.9% | 0.5 s build, 30 MB model |

Embeddings alone lose on every set, worst on figures and names. Combined with search.py they add about 5 points on
reworded claims (about 2 standard errors) and nothing on typed figures and terms. Static embeddings make every set
worse. `ck` itself didn't build: its build downloads ONNX Runtime from cdn.pyke.io. bge-small is ck's default model,
and the combined row is the method of its `--hybrid` mode.

## Decision
Don't add semantic search now. Every version needs pip packages in `tools/` (onnxruntime, tokenizers, numpy), which
`adr/20261122-1551-vale-in-ci-stdlib-in-tools.md` rules out without a new ADR, and a model download in each session, for a gain only on reworded
questions. In the harder agent test (`tools/tests/search_eval/AB.md`), the misses that remain aren't wording gaps:
one question has no page that states the answer, and one is a table with no headers.

## Options weighed
- **Index built by a GitHub Action**: the hour runs once on GitHub's machines, then minutes a night for new sources;
  sessions download the 53 MB file. The way to build it if it's needed.
- **Rerank at query time**: no index, but about 10 s per search on 4 CPUs.
- **Static embeddings**: cheap, but worse than search.py alone in every mix.
- **ugrep's fuzzy matching**: edit distance, not meaning; `-Z2 punitive` matched "positive" 871 times against 72
  real hits.

## Revisit when
The monthly misses review (RUNBOOK, "Search misses") shows wording gaps are a large share of real misses, say a
third or more, or the paraphrase set's P@15 falls below about 65%. Then build the Action-built index and test it as
one more arm of the agent A/B. Downloads from Hugging Face need its file hosts allowed (`us.aws.cdn.hf.co` and
others; the environment allows them since Dec 14) and `HF_HUB_DISABLE_XET=1` (the Xet host isn't allowed).
