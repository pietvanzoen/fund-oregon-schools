#!/usr/bin/env python3
# pattern: mixed (needs refactoring): main()
"""List the search misses research PRs reported, and whether search finds those pages now.

    gh api 'repos/pietvanzoen/oregon-ed-trail/pulls?state=closed&per_page=100&page=1' > /tmp/prs.json
    python3 tools/search_misses.py /tmp/prs.json > /tmp/misses.csv

A research PR's "Search" section lists each miss as `- miss: `<query>` -> [SRC:...] (<how it was found>)`
(fos-work-issue steps/pr.md, item 8). This reads merged PRs' bodies from GitHub's pulls JSON, re-runs each query and
prints CSV: pr, query, gold, how, rank_now. A query written `--raw <query>` is replayed in raw mode (the result that has the page, or empty if search still misses it). Rows
with an empty rank_now go into tools/tests/search_eval/questions.csv (RUNBOOK, "Search misses").
"""

import argparse
import csv
import json
import os
import re
import sqlite3
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import search
from eval_search import K, expand

MISS = re.compile(r"^\s*[-*]\s*miss:\s*`([^`]+)`\s*->\s*(\[(?:SRC|VID):[^\]]+\])\s*(?:\((.*)\))?\s*$", re.MULTILINE)


def rank(con, query, gold):
    raw = query.startswith("--raw ")  # the miss was a --raw search: replay it as one
    try:
        hits = search.find(con, query.removeprefix("--raw ").strip(), ["src"], n=K, raw=raw)
    except sqlite3.OperationalError:
        return ""
    for i, r in enumerate(hits, 1):
        if gold in [r[1]] + [expand(r[1], part) for part in r[5]]:
            return i
    return ""


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("prs", help="GitHub pulls JSON (a list of PRs with number, merged_at and body)")
    a = ap.parse_args()
    with open(a.prs, encoding="utf-8") as f:
        prs = json.load(f)
    con = search.connect()
    out = csv.writer(sys.stdout, lineterminator="\n")
    out.writerow(["pr", "query", "gold", "how", "rank_now"])
    for pr in prs:
        if pr.get("merged_at"):
            for query, gold, how in MISS.findall(pr.get("body") or ""):
                out.writerow([pr["number"], query, gold, how, rank(con, query, gold)])


if __name__ == "__main__":
    main()
