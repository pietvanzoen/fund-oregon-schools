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

## How to reproduce
The test scripts weren't committed (they need packages `tools/` doesn't allow). To rerun:

1. `pip install onnxruntime tokenizers numpy`, then run any `python3 tools/search.py` query so `.cache/search.sqlite` is built.
2. Download `onnx/model.onnx` and `tokenizer.json` from Hugging Face `Xenova/bge-small-en-v1.5` at revision
   `ea104dacec62c0de699686887e3f920caeb4f3e3` (model.onnx sha256 `828e1496d7fabb79cfa4dcd84fa38625c0d3d21da474a00f08db0f559940cf35`), with `HF_HUB_DISABLE_XET=1`.
3. Chunk every `kind='src'` row of the index into 200-word passages starting every 150 words. Embed each passage with
   truncation at 512 tokens, CLS pooling (the first token's vector) and L2 normalisation, and save the vectors with
   each passage's row id. Queries get the prefix `Represent this sentence for searching relevant passages: `.
4. Dense search: cosine (dot product) over all passages, top 400, grouped by document with `search.doc_key` until 15
   documents are filled.
5. Combined: take the top 50 from `search.find` and from dense search, score each document by the sum of
   `w / (60 + rank)` (w = 2 for search.py, 1 for dense), keep the top 15.
6. Score each approach by swapping it in for `search.find` and calling `eval_search.run()`, which reports P@5, P@15,
   MRR and doc@15 per set.

The static row used `minishlab/potion-base-8M` at revision `bf8b056651a2c21b8d2565580b8569da283cab23` with the same
steps 3 to 6. Per-claim hit lists weren't kept; the sets are frozen, so a rerun gives the same table.

## Revisit when
The monthly misses review (RUNBOOK, "Search misses") shows wording gaps are a large share of real misses, say a
third or more, or the paraphrase set's P@15 falls below about 65%. Then build the Action-built index and test it as
one more arm of the agent A/B. Downloads from Hugging Face need its file hosts allowed (`us.aws.cdn.hf.co` and
others; the environment allows them since Dec 14) and `HF_HUB_DISABLE_XET=1` (the Xet host isn't allowed).
