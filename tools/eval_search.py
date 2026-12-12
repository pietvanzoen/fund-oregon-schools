#!/usr/bin/env python3
"""Measure how well tools/search.py finds the archived page that answers a query.

    python3 tools/eval_search.py                      # the table
    python3 tools/eval_search.py --write-baseline     # record the scores in tools/tests/search_eval/baseline.json
    python3 tools/eval_search.py --check              # fail if a set dropped more than 2 standard errors

The query sets in tools/tests/search_eval/ are frozen, so scores move only when search changes, not when analysis/
does: questions.csv (written by agents from a page they read, without searching), paraphrase.csv (cited claims in
analysis/ rewritten as questions, without the claim's wording) and typed.csv (figures and glossary terms as an agent
types them). Each query has one or more gold cites; a hit on any of them, or on a page with the same text, counts.
Why: adr/20261212-2030-search-query-modes-and-frozen-eval.md.
"""

import argparse
import csv
import hashlib
import json
import math
import os
import re
import sqlite3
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
        return [(r[query_field], r["gold"].split(";")) for r in csv.DictReader(f)]


def score(con, queries, twins):
    """P@5, P@15, MRR and document recall@15 over (query, gold cites) pairs, plus the share of queries that error."""
    p5 = p15 = d15 = errors = 0
    rr = 0.0
    for query, gold in queries:
        gold_keys = {twins.get(g) for g in gold} - {None}
        gold_docs = {doc(g) for g in gold}
        try:
            cites = [r[1] for r in search.find(con, query, ["src"], n=K)]
        except sqlite3.OperationalError:
            errors += 1
            continue
        rank = next((i for i, c in enumerate(cites) if c in gold or twins.get(c) in gold_keys), None)
        if rank is not None:
            p5 += rank < 5
            p15 += 1
            rr += 1 / (rank + 1)
        d15 += any(doc(c) in gold_docs for c in cites)
    n = len(queries)
    return {"n": n, "p5": p5 / n, "p15": p15 / n, "mrr": rr / n, "d15": d15 / n, "errors": errors / n}


def doc(cite):
    return re.sub(r"( p\.\d+|@[\d:]+)\]$", "]", cite)


def run():
    con = search.connect()
    twins = {cite: text_key(body) for cite, body in con.execute("SELECT cite, body FROM docs WHERE kind = 'src'")}
    return {
        "questions": score(con, load("questions.csv", "question"), twins),
        "paraphrase": score(con, load("paraphrase.csv", "query"), twins),
        "typed": score(con, load("typed.csv", "query"), twins),
    }


def se(p, n):
    return math.sqrt(max(p * (1 - p), 1 / n) / n)  # floor so a 0% or 100% score still has some room


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--write-baseline", action="store_true")
    ap.add_argument("--check", action="store_true", help="fail on a drop of more than 2 standard errors")
    a = ap.parse_args()
    res = run()
    print(f"{'set':11} {'n':>4} {'P@5':>6} {'P@15':>6} {'MRR':>6} {'doc@15':>7} {'errors':>7}")
    for name, r in res.items():
        print(f"{name:11} {r['n']:4} {r['p5']:6.1%} {r['p15']:6.1%} {r['mrr']:6.3f} {r['d15']:7.1%} {r['errors']:7.1%}")
    if a.write_baseline:
        with open(BASELINE, "w", encoding="utf-8") as f:
            json.dump({k: {m: round(v, 4) for m, v in r.items()} for k, r in res.items()}, f, indent=1)
            f.write("\n")
    if a.check:
        with open(BASELINE, encoding="utf-8") as f:
            base = json.load(f)
        drops = [
            f"{name} {m}: {base[name][m]:.1%} -> {r[m]:.1%}"
            for name, r in res.items()
            for m in ("p15", "d15")
            if base[name][m] - r[m] > 2 * se(base[name][m], r["n"])
        ]
        if drops:
            sys.exit("search got worse than the baseline:\n  " + "\n  ".join(drops))
        print("no set dropped more than 2 standard errors below the baseline")


if __name__ == "__main__":
    main()
