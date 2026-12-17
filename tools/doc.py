#!/usr/bin/env python3
# pattern: mixed (needs refactoring): find(), main()
"""Print a page of an archived document, or grep it with page numbers.

python3 tools/doc.py qec/2026_qem_report            # list matching files and page counts
python3 tools/doc.py qec/2026_qem_report 12          # page 12 (the N in [SRC:... p.N])
python3 tools/doc.py qec/2026_qem_report --grep "current service level"
python3 tools/doc.py video/2026-06-15_house-education --grep punitive -C 5   # a transcript: 5 lines around each match

A .txt that is itself the archived file (an email reply, a data table) opens too, and so does a machine transcript
whose audio or video isn't archived; transcript lines are cited [VID:<path>@H:MM:SS].
"""

import argparse
import os
import re
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import MEDIA, SOURCES, text_path


def find(fragment):
    hits = []
    for dirpath, _, files in os.walk(SOURCES):
        if "/_prior" in dirpath:
            continue
        for f in files:
            if f.endswith(".txt") and not f.startswith("_"):
                stem = f[:-4]
                if not os.path.splitext(stem)[1]:
                    pass  # the .txt is the archived file itself
                elif stem.lower().endswith(MEDIA) and stem not in files:
                    f = stem  # a transcript whose audio or video isn't archived
                else:
                    continue
            elif f.endswith((".txt", ".json", ".jsonl", ".csv")) or f.startswith("_"):
                continue
            rel = os.path.relpath(os.path.join(dirpath, f), SOURCES)
            if fragment in rel:
                hits.append(rel)
    return sorted(hits)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("fragment")
    ap.add_argument("page", nargs="?", type=int)
    ap.add_argument("--grep")
    ap.add_argument("-C", type=int, default=0, help="with --grep: lines of context around each match")
    a = ap.parse_args()
    hits = find(a.fragment)
    if not hits:
        sys.exit(f"no archived file matches {a.fragment!r} (queued but not fetched yet? see sources/_queue.csv)")
    if len(hits) > 1 and (a.page or a.grep):
        print("several matches, using the first:", *hits, sep="\n  ", file=sys.stderr)
    if not a.page and not a.grep:
        for h in hits:
            tp = text_path(h)
            pages = open(tp, encoding="utf-8", errors="replace").read().count("\f") + 1 if tp else 0
            print(f"{h}  ({pages} pages{'' if tp else ', no text'})")
        return
    rel = hits[0]
    tp = text_path(rel)
    if not tp:
        sys.exit(f"{rel} has no text extraction")
    pages = open(tp, encoding="utf-8", errors="replace").read().split("\f")
    if a.grep:
        rx = re.compile(a.grep, re.IGNORECASE)
        is_pdf = rel.lower().endswith(".pdf")
        for n, pg in enumerate(pages, 1):
            lines = pg.splitlines()
            show = sorted({j for i, ln in enumerate(lines) if rx.search(ln) for j in range(i - a.C, i + a.C + 1)})
            for j in (j for j in show if 0 <= j < len(lines)):
                line = lines[j].strip()
                ts, _, said = line.partition(" ")
                if rel.lower().endswith(MEDIA) and re.fullmatch(r"\d+:\d\d:\d\d", ts):
                    print(f"[VID:{os.path.splitext(rel)[0]}@{ts}] {said}")
                else:
                    print(f"[SRC:{rel}{f' p.{n}' if is_pdf else ''}] {line}")
    else:
        if not 1 <= a.page <= len(pages):
            sys.exit(f"{rel} has {len(pages)} pages")
        if rel.lower().endswith(MEDIA):
            print(f"[VID:{os.path.splitext(rel)[0]}@H:MM:SS] (cite the line's time)\n")
        else:
            print(f"[SRC:{rel}{f' p.{a.page}' if rel.lower().endswith('.pdf') else ''}]\n")
        print(pages[a.page - 1])


if __name__ == "__main__":
    main()
