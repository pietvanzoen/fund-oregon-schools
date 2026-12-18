#!/usr/bin/env python3
"""Decide whether a vetted sources PR may merge without the maintainer (the source-pr-gate workflow).

    python3 tools/source_pr_gate.py pr.json files.json   # pr.json: GET pulls/N; files.json: GET pulls/N/files

Prints each reason the PR must wait for the maintainer and exits 1, or exits 0 when there is none. Passes only a PR
labelled `vetted` (and not `needs-judgement` or `needs-human`) that adds new documents under sources/ from the hosts
check_sources.py treats as official copies (government sites, plus the few vendor hosts listed there), appends to the queue and manifest, and has fetched every queued row. Why:
adr/20261218-1704-auto-merge-vetted-source-prs.md.
"""

import csv
import json
import sys
import urllib.parse

from check_sources import official

QUEUE, MANIFEST = "sources/_queue.csv", "sources/_manifest.jsonl"


def added_lines(patch):
    return [line[1:] for line in patch.splitlines() if line.startswith("+")]


def reasons(pr, files):
    out = []
    labels = {label["name"] for label in pr["labels"]}
    if "vetted" not in labels:
        out.append("no vetted label")
    out += [f"labelled {n}" for n in ("needs-judgement", "needs-human") if n in labels]
    if pr["head"]["repo"]["full_name"] != pr["base"]["repo"]["full_name"]:
        out.append("head branch is in another repository")
    if pr.get("changed_files") is not None and pr["changed_files"] != len(files):  # the files API stops at 3000
        out.append(f"GitHub listed {len(files)} of {pr['changed_files']} changed files")

    manifest, queued, documents = [], [], []
    for f in files:
        name, status = f["filename"], f["status"]
        if not name.startswith("sources/"):
            out.append(f"{name}: outside sources/")
        elif name in (QUEUE, MANIFEST):
            if status != "modified" or f["deletions"]:
                out.append(f"{name}: removes lines")
            if not f.get("patch"):
                out.append(f"{name}: GitHub sent no diff")
                continue
            lines = added_lines(f["patch"])
            if name == MANIFEST:
                manifest += lines
            else:
                queued += [row[1] for row in csv.reader(lines) if len(row) > 1]
        elif status != "added":
            out.append(f"{name}: {status}, not added")
        elif "/_prior/" in name:
            out.append(f"{name}: a replaced document's old copy")
        elif name.startswith("sources/orgs/"):
            out.append(f"{name}: an organisation's document")
        else:
            documents.append(name)

    fetched = set()
    for line in manifest:
        try:
            rec = json.loads(line)
            path, urls = rec["path"], [rec["url"], rec.get("final_url") or rec["url"]]
            hosts = [(urllib.parse.urlparse(u).hostname or "").lower() for u in urls]
        except (ValueError, KeyError, TypeError, AttributeError):
            out.append(f"manifest line isn't a record with a path and url: {line[:80]}")
            continue
        fetched.add(path)
        bad = [h or u for h, u in zip(hosts, urls) if not official(h)]
        if path.startswith("orgs/"):
            out.append(f"manifest {path}: an organisation's document")
        elif bad:
            out.append(f"manifest {path}: {bad[0]} isn't a known official host")
    # a .txt or .ocr.txt is the extracted text of the document beside it
    out += [
        f"{d}: no manifest line on this branch"
        for d in documents
        if d.removeprefix("sources/").removesuffix(".txt").removesuffix(".ocr") not in fetched
    ]
    out += [f"queue row {p}: not fetched on this branch" for p in queued if p not in fetched]
    return out


def main(pr_file, files_file):
    with open(pr_file, encoding="utf-8") as f:
        pr = json.load(f)
    with open(files_file, encoding="utf-8") as f:
        files = json.load(f)
    found = reasons(pr, files)
    for r in found:
        print(r)
    print("pass" if not found else f"{len(found)} reason(s) to wait for the maintainer")
    return 1 if found else 0


if __name__ == "__main__":
    sys.exit(main(*sys.argv[1:3]))
