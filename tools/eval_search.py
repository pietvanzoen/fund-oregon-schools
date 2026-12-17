#!/usr/bin/env python3
# pattern: mixed (needs refactoring): main(), score()
"""Measure how well tools/search.py finds the archived page that answers a query.

    python3 tools/eval_search.py                      # the table
    python3 tools/eval_search.py --write-baseline     # record the scores in tools/tests/search_eval/baseline.json
    python3 tools/eval_search.py --check              # fail if a gated set dropped more than 2 standard errors
    python3 tools/eval_search.py --check --baseline F # CI: against the base branch's baseline.json

It scores archived documents only (--kind src). The query sets in tools/tests/search_eval/ are frozen, so a
research PR doesn't change them: questions.csv (written by agents from a page they read, without searching), paraphrase.csv (cited claims in
analysis/ rewritten as questions, without the claim's wording) and typed.csv (figures and glossary terms as an agent
types them). Each query has one or more gold cites; a hit on any of them, or on a page with the same text, counts.
The paraphrase and typed sets gate CI; the 57 questions are too few to gate, so --check lists the ones lost. Scores
still drift a little as the archive grows (BM25 counts every row), so a search PR rewrites the baseline; CI compares
with the base branch's baseline, so that rewrite can't hide a drop.
Why: adr/20261212-2030-search-query-modes-and-frozen-eval.md.
"""

import argparse
import csv
import hashlib
import json
import math
import os
import re
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import search
from common import ROOT

SETS = os.path.join(ROOT, "tools", "tests", "search_eval")
BASELINE = os.path.join(SETS, "baseline.json")
K = 15


def text_key(body):
    return hashlib.sha1(" ".join(body.split()).encode()).hexdigest()


def load(name, query_field):
    with open(os.path.join(SETS, name), encoding="utf-8") as f:
        return [(r["id"], r[query_field], r["gold"].split(";")) for r in csv.DictReader(f)]


def doc(cite):
    return re.sub(r"( p\.\d+|@[\d:]+)\]$", "]", cite)


def expand(cite, part):
    """The cite of a document's other page or line, from a result's also list."""
    return doc(cite)[:-1] + (f" {part}]" if part.startswith("p.") else f"@{part}]")


def score(con, queries, twins):
    """P@5, P@15, MRR (counting results: a document with its other matching pages) and document recall@15 over (id, query, gold cites), the ids found in the top 15, and how many
    queries have no gold page in the index (a renamed or removed file: fix the set)."""
    p5 = d15 = 0
    rr = 0.0
    found, unreachable = [], 0
    for qid, query, gold in queries:
        gold_keys = {twins[g] for g in gold if g in twins}
        unreachable += not gold_keys
        gold_docs = {doc(g) for g in gold}
        results = [[r[1]] + [expand(r[1], part) for part in r[5]] for r in search.find(con, query, ["src"], n=K)]
        cites = [c for res in results for c in res]
        rank = next(
            (i for i, res in enumerate(results) if any(c in gold or twins.get(c) in gold_keys for c in res)), None
        )
        if rank is not None:
            p5 += rank < 5
            rr += 1 / (rank + 1)
            found.append(qid)
        d15 += any(doc(c) in gold_docs or twins.get(c) in gold_keys for c in cites)
    n = len(queries)
    return {"n": n, "p5": p5 / n, "p15": len(found) / n, "mrr": rr / n, "d15": d15 / n}, found, unreachable


def run():
    con = search.connect()
    twins = {}
    for cite, body, lines in con.execute("SELECT cite, body, lines FROM docs WHERE kind = 'src'"):
        if lines:  # a run of transcript lines: each line is a page
            twins |= {f"{doc(cite)[:-1]}@{ts}]": text_key(said) for ts, said in json.loads(lines)}
        else:
            twins[cite] = text_key(body)
    res = {}
    for name, field in (("questions", "question"), ("paraphrase", "query"), ("typed", "query")):
        queries = load(f"{name}.csv", field)
        r, found, unreachable = score(con, queries, twins)
        r["sha1"] = hashlib.sha1(json.dumps(queries).encode()).hexdigest()  # --check refuses an edited set
        res[name] = (r, found, unreachable)
    return res


def se(p, n):
    return math.sqrt(max(p * (1 - p), 1 / n) / n)  # floor so a 0% or 100% score still has some room


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--write-baseline", action="store_true")
    ap.add_argument("--check", action="store_true", help="fail on a drop of more than 2 standard errors")
    ap.add_argument("--baseline", default=BASELINE, help="the scores --check compares with (CI: the base branch's)")
    a = ap.parse_args()
    res = run()
    print(f"{'set':11} {'n':>4} {'P@5':>6} {'P@15':>6} {'MRR':>6} {'doc@15':>7}")
    for name, (r, _, unreachable) in res.items():
        print(f"{name:11} {r['n']:4} {r['p5']:6.1%} {r['p15']:6.1%} {r['mrr']:6.3f} {r['d15']:7.1%}")
        if unreachable:
            print(f"  {unreachable} {name} queries have no gold page in the index")
    if a.write_baseline:
        base = {name: {m: v if m == "sha1" else round(v, 4) for m, v in r.items()} for name, (r, _, _) in res.items()}
        base["questions"]["found"] = res["questions"][1]
        with open(BASELINE, "w", encoding="utf-8") as f:
            json.dump(base, f, indent=1)
            f.write("\n")
    if a.check:
        with open(a.baseline, encoding="utf-8") as f:
            base = json.load(f)
        problems = [
            f"{name}: changed since the baseline ({r['n']} queries, baseline has {base[name]['n']}): rewrite it"
            for name, (r, _, _) in res.items()
            if r["sha1"] != base[name].get("sha1")
        ]
        problems += [
            f"{name} {m}: {base[name][m]:.1%} -> {r[m]:.1%}"
            for name in ("paraphrase", "typed")  # the questions set is small: reported, not gated
            for r in [res[name][0]]
            for m in ("p15", "d15")
            if base[name][m] - r[m] > 2 * se(base[name][m], r["n"])
        ]
        lost = sorted(set(base["questions"].get("found", [])) - set(res["questions"][1]))
        if lost:
            print("questions found by the baseline but not now:", ", ".join(lost))
        if problems:
            sys.exit("search got worse than the baseline:\n  " + "\n  ".join(problems))
        print("no gated set dropped more than 2 standard errors below the baseline")


if __name__ == "__main__":
    main()
