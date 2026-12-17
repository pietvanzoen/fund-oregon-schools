#!/usr/bin/env python3
# pattern: mixed (needs refactoring): build(), stale()
"""Full-text search over sources, news records, analysis and quotes (SQLite FTS5, stdlib only).

    python3 tools/search.py "How much did the 2025-27 budget give the State School Fund?"
    python3 tools/search.py "current service level" --kind src     # archived documents only
    python3 tools/search.py "reserves" --kind analysis --kind derived   # our inference and our calculations

Type words, a question or a figure as you would say it: punctuation is not syntax ($97,197,652, 2027-29 and Kotek's
all search as typed). Pages with every word come first, then pages with some of them, so a longer, more specific query
ranks better than a short one. --raw takes FTS5 syntax instead: AND, OR, NOT, NEAR(a b, 10), "exact phrases", prefix*.
Each search is logged to .cache/search_log.jsonl (query, hits, error), never committed.

Kinds: src (archived documents), news (news records), quote (quotes_all.jsonl); and the archive's own files in
analysis/: cited (what sources say, cited), analysis (our inference: a "## Analysis" section or an "Analysis:"
item), derived (our calculations, cited as [DER:...]) and summary (front matter: uncited, never cite it).
    python3 tools/search.py "budget" --kind quote --person Kotek
    python3 tools/search.py --raw '"Education Stability Fund" AND emergency' --json

Archived documents (src) are grouped: each result is a document's best page, with up to 8 of its other matching
pages listed after "also"; other kinds are one result per row. Machine transcripts of audio/video (<file>.txt) are indexed in overlapping
runs of lines, so a sentence split across lines is found; a hit is cited at the line with most of the query's words,
as [VID:<path>@H:MM:SS].
The index lives in .cache/search.sqlite and rebuilds itself when any file is newer than it.
"""

import argparse
import csv
import io
import json
import os
import re
import sqlite3
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import ANALYSIS, MEDIA, NEWS_INDEX, QUOTES, ROOT, SOURCES, front_matter, read_jsonl

KINDS = ["src", "news", "quote", "cited", "analysis", "derived", "summary"]
DB = os.path.join(ROOT, ".cache", "search.sqlite")


def corpus_files():
    for base in (SOURCES, ANALYSIS):
        for dirpath, _, files in os.walk(base):
            if "/_prior" in dirpath:
                continue
            for f in files:
                yield os.path.join(dirpath, f)


def stale():
    if not os.path.exists(DB):
        return True
    built = os.path.getmtime(DB)
    return any(os.path.getmtime(p) > built for p in [__file__, *corpus_files()])  # a change here changes the index


def analysis_rows(rel, text):
    """The archive's own files, kind by what each piece is: analysis (our inference), cited (what sources say,
    with citations), derived (our calculations), summary (uncited front matter). One row per paragraph or list
    item of a .md, per record of a .csv, per visual."""
    if rel.endswith(".json"):
        return [("cited", rel, "", "", text)]
    if rel.endswith(".csv"):
        rows, reader = [], csv.reader(io.StringIO(text))
        header, start = next(reader, []), 2
        for rec in reader:
            r = dict(zip(header, rec))
            if any(rec):
                derived = rel.startswith("analysis/derived/")
                cite = f"[DER:{os.path.basename(rel)[:-4]}/{r.get('id', '')}]" if derived else f"{rel}:{start}"
                rows.append(
                    ("derived" if derived else "cited", cite, "", "", "  ".join(f"{k}: {v}" for k, v in r.items() if v))
                )
            start = reader.line_num + 1
        return rows
    try:
        meta, body = front_matter(text)
    except ValueError:  # check_citations reports it; still index the text
        meta, body = {}, text
    rows = (
        [
            (
                "summary",
                f"{rel} front matter",
                "",
                "",
                "  ".join(" ".join(v) if isinstance(v, list) else v for v in meta.values()),
            )
        ]
        if meta
        else []
    )
    buf, section, heading = [], "", ""

    def flush():
        if buf:
            chunk = "\n".join(line for _, line in buf)
            kind = {"Analysis": "analysis", "Derived figures": "derived"}.get(section, "cited")
            if re.match(r"(- )?Analysis:", chunk):
                kind = "analysis"
            rows.append((kind, f"{rel}:{buf[0][0]}" + (f" ({heading})" if heading else ""), "", "", chunk))
            buf.clear()

    first = text[: len(text) - len(body)].count("\n") + 1
    for n, line in enumerate(body.split("\n"), first):
        if not line.strip() or re.match(r"#{1,6} |- ", line):
            flush()  # a list item is its own row: one list can mix "Analysis:" items with cited ones
        if re.match(r"#{1,6} ", line):
            heading = line.lstrip("#").strip()
            section = heading if line.startswith("## ") else section
        elif line.strip():
            buf.append((n, line))
    flush()
    return rows


def build():
    os.makedirs(os.path.dirname(DB), exist_ok=True)
    if os.path.exists(DB):
        os.remove(DB)
    con = sqlite3.connect(DB)
    con.execute(
        "CREATE VIRTUAL TABLE docs USING fts5(kind, cite, person, date, body, lines UNINDEXED,"
        " tokenize='porter unicode61')"
    )
    rows = []
    # archived source text, one row per page
    for dirpath, _, files in os.walk(SOURCES):
        if "/_prior" in dirpath:
            continue
        for f in files:
            if not f.endswith(".txt"):
                continue
            full = os.path.join(dirpath, f)
            orig = full[:-8] if full.endswith(".ocr.txt") else full[:-4]
            if full.endswith(".txt") and os.path.exists(orig + ".ocr.txt") and not full.endswith(".ocr.txt"):
                continue  # prefer OCR text when present
            rel = os.path.relpath(orig, SOURCES)
            if not os.path.splitext(orig)[1]:  # no extension under the .txt: the .txt is the archived file itself
                if os.path.exists(full + ".txt"):
                    continue  # its extracted text (x.txt.txt) is indexed instead
                rel = os.path.relpath(full, SOURCES)
            if rel.lower().endswith(MEDIA):  # transcript: runs of "H:MM:SS text" lines, cited as VID
                lines = [ln.strip().partition(" ")[::2] for ln in open(full, encoding="utf-8", errors="replace")]
                lines = [(ts, said) for ts, said in lines if re.fullmatch(r"\d+:\d\d:\d\d", ts)]
                if not lines:
                    continue
                for i in range(0, max(len(lines) - WINDOW // 2, 1), WINDOW // 2):
                    run = lines[i : i + WINDOW]
                    rows.append(
                        (
                            "src",
                            f"[VID:{os.path.splitext(rel)[0]}@{run[0][0]}]",
                            "",
                            "",
                            " ".join(said for _, said in run),
                            json.dumps(run),
                        )
                    )
                continue
            pages = open(full, encoding="utf-8", errors="replace").read().split("\f")
            is_pdf = rel.lower().endswith(".pdf")
            for n, pg in enumerate(pages, 1):
                if pg.strip():
                    rows.append(("src", f"[SRC:{rel} p.{n}]" if is_pdf else f"[SRC:{rel}]", "", "", pg))
    for r in read_jsonl(NEWS_INDEX):
        body = " ".join(str(r.get(k, "")) for k in ("title", "outlet", "summary", "key_facts", "quotes"))
        rows.append(("news", f"[NEWS:{r['id']}]", "", r.get("date", ""), body))
    for q in read_jsonl(QUOTES):
        rows.append(
            (
                "quote",
                q.get("cite", ""),
                q.get("person", ""),
                q.get("date", ""),
                f"{q.get('quote', '')}  ({q.get('context', '')})",
            )
        )
    for dirpath, _, files in os.walk(ANALYSIS):
        for f in files:
            if f.endswith((".md", ".csv")) or dirpath.endswith("visuals") and f.endswith(".json"):
                full = os.path.join(dirpath, f)
                rows += analysis_rows(os.path.relpath(full, ROOT), open(full, encoding="utf-8").read())
    con.executemany("INSERT INTO docs VALUES (?,?,?,?,?,?)", [r if len(r) == 6 else (*r, "") for r in rows])
    con.commit()
    return con


WINDOW = 6  # transcript lines per row; rows overlap by half
ALSO = 8  # other pages or lines listed per document


def best_line(run, ts):
    """The transcript line with most of the query's words, then the best FTS5 rank, matched in an in-memory table
    with the index's own tokenizer (so "funding" finds "fund"), and its neighbours as the snippet. The run's first
    line if none matches."""
    mem = sqlite3.connect(":memory:")
    mem.execute("CREATE VIRTUAL TABLE t USING fts5(said, tokenize='porter unicode61')")
    mem.executemany("INSERT INTO t (rowid, said) VALUES (?, ?)", [(k, said) for k, (_, said) in enumerate(run)])
    words = list(dict.fromkeys('"' + w + '"' for t in ts for w in re.findall(r"\w+", t)))
    if not words:
        return run[0][0], " ".join(said for _, said in run[:2])
    count = [0] * len(run)  # how many of the query's words each line has
    for w in words:
        for (k,) in mem.execute("SELECT rowid FROM t WHERE t MATCH ?", [w]):
            count[k] += 1
    ranked = [k for (k,) in mem.execute("SELECT rowid FROM t WHERE t MATCH ? ORDER BY rank", [" OR ".join(words)])]
    i = max(ranked, key=lambda k: (count[k], -ranked.index(k)), default=0)
    return run[i][0], " ".join(said for _, said in run[max(i - 1, 0) : i + 2])


def doc_key(cite):
    return re.sub(r"( p\.\d+|@[\d:]+)\]$", "]", cite)


# words that say little about which page answers a question; dropped unless the query has nothing else
STOPWORDS = re.compile(
    r"a|an|and|are|as|at|be|by|did|do|does|for|from|had|has|have|how|in|is|it|its|of|on|or|that|the|their|this|to|"
    r"was|were|what|when|where|which|who|why|will|with",
    re.IGNORECASE,
)


def terms(query):
    """The query as FTS5 terms, each quoted so nothing typed is syntax: a run of letters and digits is a word, and a
    chunk like 2027-29 or $97,197,652 is a phrase of its parts, the way the index splits it. A trailing 's or 't is
    dropped, so Kotek's also finds Kotek."""
    chunks = [re.findall(r"\w+", re.sub(r"['’][st]\W*$", "", c, flags=re.IGNORECASE)) for c in query.split()]
    chunks = [c for c in chunks if c]
    kept = [c for c in chunks if len(c) > 1 or not STOPWORDS.fullmatch(c[0])] or chunks
    return list(dict.fromkeys('"' + " ".join(c) + '"' for c in kept))


def find(con, query, kinds=None, person=None, n=15, raw=False):
    """The hits for a query, best first: (kind, cite, person, date, snippet, also) rows, one per document, where also
    lists the document's other matching pages or lines. By default pages with every word come first and pages with
    some of them fill the rest; raw=True passes FTS5 syntax through, and raises sqlite3.OperationalError on a query
    FTS5 can't parse."""
    sql = (
        "SELECT rowid, kind, cite, person, date, snippet(docs, 4, '«', '»', ' … ', 24), lines FROM docs"
        " WHERE docs MATCH ?"
    )
    params = []
    if kinds:
        sql += f" AND kind IN ({','.join('?' * len(kinds))})"
        params += kinds
    if person:
        sql += " AND person LIKE ?"
        params.append(f"%{person}%")
    sql += " ORDER BY rank LIMIT ? OFFSET ?"
    if raw:  # best_line scores the query's words: quoted ones, and unquoted ones that aren't FTS5 operators
        quoted = re.findall(r'"([^"]*)"', query)
        bare = re.sub(r'"[^"]*"', " ", query)
        ts = re.findall(r"\w+", " ".join(quoted)) + [
            w for w in re.findall(r"\w+", bare) if w not in ("AND", "OR", "NOT", "NEAR")
        ]
    else:
        ts = terms(query)
        if not ts:
            return []
    groups, seen = {}, set()  # documents in rank order; rowids already read (quotes and pages can share a cite)
    for match in [query] if raw else (" AND ".join(ts), " OR ".join(ts)):
        for rowid, kind, cite, pers, date, snip, lines in rows(con, sql, [match, *params], n, groups):
            if rowid in seen:
                continue
            seen.add(rowid)
            if lines:  # a run of transcript lines: cite the line that matches best
                at, snip = best_line(json.loads(lines), ts)
                cite = re.sub(r"@[\d:]+\]$", f"@{at}]", cite)
            key = doc_key(cite) if kind == "src" else (kind, rowid)
            if key not in groups:
                groups[key] = [kind, cite, pers, date, snip, []]
            elif cite != groups[key][1]:
                part = re.search(r"( p\.\d+|@[\d:]+)\]$", cite).group(1).strip(" @")
                if part not in groups[key][5] and len(groups[key][5]) < ALSO:
                    groups[key][5].append(part)
        if len(groups) >= n:
            break
    return [tuple(g) for g in list(groups.values())[:n]]


def rows(con, sql, params, n, groups):
    """The rows of one pass, read a page at a time until n documents are grouped (one long document can match
    hundreds of pages) or the matches run out."""
    offset = 0
    while len(groups) < n:
        page = con.execute(sql, [*params, n * 5, offset]).fetchall()
        yield from page
        if len(page) < n * 5:
            return
        offset += len(page)


def connect():
    return build() if stale() else sqlite3.connect(DB)


def log(entry):
    with open(os.path.join(ROOT, ".cache", "search_log.jsonl"), "a", encoding="utf-8") as f:
        f.write(json.dumps(entry) + "\n")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("query")
    ap.add_argument("-n", type=int, default=15)
    ap.add_argument("--kind", action="append", choices=KINDS, help="repeat for several")
    ap.add_argument("--person")
    ap.add_argument("--raw", action="store_true", help='FTS5 query syntax: AND, OR, NOT, NEAR(), "phrases", prefix*')
    ap.add_argument("--json", action="store_true")
    a = ap.parse_args()
    con = connect()
    entry = {"query": a.query, "raw": a.raw, "hits": 0, "error": ""}
    try:
        res = find(con, a.query, a.kind, a.person, a.n, a.raw)
    except sqlite3.OperationalError as e:
        log(entry | {"error": str(e)})
        sys.exit(f"bad query: {e}\n(--raw takes FTS5 syntax; run it without --raw to search the words as typed)")
    log(entry | {"hits": len(res)})
    if a.json:
        print(json.dumps([dict(zip(["kind", "cite", "person", "date", "snippet", "also"], r)) for r in res], indent=1))
        return
    for kind, cite, person, date, snip, also in res:
        meta = " ".join(x for x in (date, person, f"(also {', '.join(also)})" if also else "") if x)
        print(f"{kind:8} {cite} {meta}\n         {' '.join(snip.split())}\n")
    if not res:
        print("no matches: try fewer or other words (an official name, a bill number, a figure)")


if __name__ == "__main__":
    main()
