#!/usr/bin/env python3
"""Check that every citation tag in analysis/ resolves, and that data files are well formed.

    python3 tools/check_citations.py            # errors fail (exit 1); pending sources are warnings
    python3 tools/check_citations.py --pending  # list queued sources not fetched yet

Errors: unknown SRC path (not archived and not queued), page beyond the document, unknown NEWS id,
CSV row with no source, malformed JSONL, duplicate queue paths or news ids;
malformed analysis/derived/<topic>.csv, unknown [DER:topic/id], a DER value not shown in its sentence or table row,
a DER figure outside topics/ without "our sum"/"our estimate" in its sentence;
a topic file without an uncited `summary` and `description` in its front matter, a person profile without a
`description`, a `title` or `description` too long for search results (or no `title` when the H1 is), front matter
outside topics/, people/ and guides/ or beyond `key: value`, folded `>` and `  - item` lists; a guide
(analysis/guides/<slug>.md) without `summary`, `description` and a `topics` list of existing topic files, each listed
once, linked in the body (topics/<slug>.md) and first linked in the list's order; any `<!-- site: summary <slug> -->`
marker in analysis/ (guides write their own step text, adr/20261205-2242-guides-write-their-own-step-text.md); a topic file without the three sections in order (Analysis first), or a line under
"What the sources say" with no source citation or with "Analysis:"; a topic or guide `summary` that isn't 2 or 3
sentences, has a sentence over 25 words or runs past 40 words (STYLE.md, "In short").
Warnings also flag a number under "What the sources say" that isn't in the text of a source the line cites, and a
guide step whose dollar amount or percentage isn't on the topic page it links (the step may have fallen out of step
with the topic). With --pr, a warning for each guide step built from a topic file the PR changes while the guide is unchanged.
analysis/updates.csv (What's new) has its own columns instead of a source: date, text, page, pr, kind
(research, correction or site).
A position's actor is a people.csv id or an organization's name, its venue and date are known forms, and its mechanisms and `about`
exist (mechanisms, proposals and bills point at each other by id; RESEARCH.md, "The model"). A people.csv area must appear on a
legislature/members/ page its row cites, and a district label in analysis text ("D-District 14 (Beaverton & Southwest Portland)")
must match some people.csv row's party, district and area or the district line of a legislature/members/ page cited in its
paragraph (not checked: that the row is the named person, or the chamber). Tags in any *source column are checked.
Visuals (analysis/visuals/<id>.json; adr/20261125-0411-visuals-as-derived-entities.md): the id matches the file name,
a known kind, a title and a description; a flow's rows hold groups (containers) whose spans fit its `columns`; every bar points to a data row by id (data/<file>/<id>, the file's `id`
column) or a derived row (derived/<topic>/<id>) with a number; bars sit in `bars` (no panels, lines or annotations),
with a known style, in the visual's `column` or its own; a bar's `parts` add up to it (a stacked bar without a `ref` shows its parts and no total); a pie's slices add up to their group and its groups to its `total`, and a `share` is its value over the total; {data/...} and {derived/...} in text point to
rows with numbers; a link in a note goes to a heading in a topics/ or people/ file; every note, box and arrow is cited (or, for a box or
arrow, marked `open` with why), arrows join boxes that exist, and every `<!-- site: visual <id> -->` marker has a file.
A steps visual (a worked example) has steps with a title, an equation, rows and a citation; its equation, row labels and
cells type no numbers ({data/...} refs fill them, `|<spec>` sets the display), and each row has cells or `pending`.
A conditions visual (a rule's conditions) has `groups` of mode all or any (an any group has at least 2 boxes), boxes and items
with a label (no digits) and a citation or `open`, items only a label and a cite, `seats` refs that are whole numbers
with needed at most total, an optional `note` (label and cite), an `icon` from icons.js, a total that is a data row with a chamber, and no notes.
A calendar visual has `from` and `to` months and one to six lanes (labels of at most 24 characters) of events, each a data
row with `event`, a `start` date (and an `end` for a span; only an `expected` span may give months alone) inside the range and a
known `status`; its `rule` is one of its one-day events, and its notes are cited.
A sankey has a `column` and a `unit`, nodes with a label (no digits) and a `col`, and links from a node to one in a later
column, each a row with a number in $M; a node with links in and out takes in what it sends out, give or take rounding.
Optional `streams` (at most five, each an id and a label) colour the bands by their source node's `stream`.
A data file with an `id` column needs a unique id on every row.

    python3 tools/check_citations.py --pr 64 --base origin/main  # also: a PR that changes reader-facing files
                                                                # must add an updates.csv row with its number
"""

import argparse
import csv
import datetime
import glob
import json
import os
import re
import subprocess
import sys
from decimal import ROUND_HALF_UP, Decimal

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import (
    ANALYSIS,
    DERIVED,
    NEWS_INDEX,
    QUOTES,
    ROOT,
    SOURCES,
    TAG_RE,
    TIMELINE_TYPES,
    archived,
    front_matter,
    manifest_by_path,
    parse_src,
    read_jsonl,
    read_queue,
    text_path,
)

SECTIONS = ["Analysis", "What the sources say", "Derived figures"]
DER_COLS = ["id", "value", "unit", "kind", "label", "method", "inputs", "assumptions"]
UPDATE_COLS = ["date", "text", "page", "pr", "kind"]
CALENDAR_STATUSES = ("happened", "set by law", "tentative", "expected")  # how a calendar event is drawn
UPDATE_KINDS = {
    "research",
    "correction",
    "site",
}  # site rows stay off the overview (adr/20261124-2210-whats-new-kinds.md)
UPDATES = os.path.join(ANALYSIS, "updates.csv")
NOT_READER_FACING = {"analysis/updates.csv"}  # not shown on the site
DATE_RE = re.compile(r"\d{4}(-\d{2}(-\d{2})?)?")
VENUES = {"testimony", "letter", "official document", "press release", "remarks", "commentary", "post"}
ZERO_WIDTH = re.compile("[\u200b-\u200d\ufeff]")
VISUALS = os.path.join(ANALYSIS, "visuals")
ICONS = os.path.join(ROOT, "site-11ty", "src", "_includes", "icons.js")  # the site's icon names
VISUAL_MARKER = re.compile(r"<!-- site: visual ([\w-]+) -->")
# A topic's `group`: the question it sits under on the site's topic list (site-11ty/src/_includes/archive/entities.js)
TOPIC_GROUPS = ("How much", "How it's shared", "What it buys")
SUMMARY_MARKER = re.compile(r"<!-- site: summary ([\w-]+) -->")  # no longer used: guides write their own step text
TOPIC_LINK = re.compile(r"\]\(topics/([\w-]+)\.md(?:#[\w-]+)?\)")  # [text](topics/<slug>.md#anchor) in a guide
# A figure in a guide step: a dollar amount ($11.36 billion, $4,500) or a percentage (0.38%, 12%).
FIGURE = re.compile(r"\$\d+(?:,\d{3})*(?:\.\d+)?(?: (?:billion|million|thousand))?|\d+(?:\.\d+)?%")
VISUAL_REF = re.compile(r"\{((?:data|derived)/[^}]+)\}")  # a row's value in a visual's text, filled by the site build
BAR_STYLES = ("budgeted", "proposed", "estimate", "broad", "added", "part-1", "part-2", "part-3", "part-4")
VISUAL_LINK = re.compile(r"\]\(([\w./-]+\.md)(#[\w-]+)?\)")  # [text](topics/<file>.md#heading) in a visual's text


def heading_ids(path):
    """Ids the site gives a file's headings: lower case, punctuation dropped, spaces as hyphens ("$1.2 billion" -> "12-billion")."""
    with open(path, encoding="utf-8") as f:
        heads = re.findall(r"^#{1,6} +(.+?) *$", f.read(), re.MULTILINE)
    return {"#" + re.sub(r"\s", "-", re.sub(r"[^\w\s-]", "", h.lower()).strip()) for h in heads}


NUM_RE = re.compile(r"\d[\d,]*(?:\.\d+)?")
BLOCK_START = re.compile(r"^\s*(?:[-*] |\d+\. |\||#+ )")
# shortcut: an abbreviation like "Gov. " also ends a sentence; reword the sentence if it splits a DER figure off
TABLE_SEP = re.compile(r"^\|[\s:|-]+\|$")
SENTENCE_END = re.compile(r"(?<=[.!?])\s+(?=[A-Z(\[*])")


def blocks(lines):
    """[(line number, text)] per paragraph, list item, table row or heading; wrapped lines are joined."""
    out, open_block = [], False
    for n, line in lines:
        if not line.strip():
            open_block = False
        elif BLOCK_START.match(line) or not open_block:
            out.append([n, line.strip()])
            open_block = not line.lstrip().startswith(("|", "#"))
        else:
            out[-1][1] += " " + line.strip()
    return out


def numbers(text):
    """Numbers outside citation tags, commas dropped."""
    return [x.replace(",", "") for x in NUM_RE.findall(TAG_RE.sub(" ", text))]


def rounds_to(value, shown):
    """True if value, rounded to the precision shown ("22,100" -> hundreds, "4.0" -> tenths), equals shown."""
    d = Decimal(shown)
    exp = d.as_tuple().exponent or (len(shown) - len(shown.rstrip("0")) if shown.strip("0") else 0)
    return Decimal(value).quantize(Decimal(1).scaleb(exp), rounding=ROUND_HALF_UP) == d


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--pending", action="store_true")
    ap.add_argument("--pr", type=int, help="pull request number: require an updates.csv row for it")
    ap.add_argument("--base", default="origin/main", help="branch the PR merges into, for --pr")
    a = ap.parse_args()
    errors, warnings = [], []
    guide_steps = {}  # guide path -> {topic: heading of the step that first links it}
    queue = read_queue()
    qpaths = [r["path"].strip() for r in queue]
    for p in {p for p in qpaths if qpaths.count(p) > 1}:
        errors.append(f"sources/_queue.csv: duplicate path {p}")
    manifest = manifest_by_path()
    pending = [p for p in qpaths if not archived(p, manifest)]
    if a.pending:
        print("\n".join(pending) or "nothing pending")
        return 0

    news = read_jsonl(NEWS_INDEX)
    ids = [r.get("id") for r in news]
    for i in {i for i in ids if ids.count(i) > 1}:
        errors.append(f"news index: duplicate id {i}")
    for r in news:
        for k in ("id", "date", "outlet", "title", "url", "summary"):
            if not r.get(k):
                errors.append(f"news {r.get('id')}: missing {k}")
        for q in r.get("quotes", []) or []:
            if len(str(q.get("text", "")).split()) >= 25:
                errors.append(f"news {r.get('id')}: quote of 25+ words")
    news_ids = set(ids)
    news_text = {r.get("id"): " ".join(str(v) for v in r.values()) for r in news}

    derived = {}  # topic -> id -> row; read first so DER tags anywhere can resolve
    for f in sorted(os.listdir(DERIVED)) if os.path.isdir(DERIVED) else []:
        if not f.endswith(".csv"):
            continue
        rel = os.path.relpath(os.path.join(DERIVED, f), ROOT)
        with open(os.path.join(DERIVED, f), newline="", encoding="utf-8") as fh:
            rd = csv.DictReader(fh)
            if rd.fieldnames != DER_COLS:
                errors.append(f"{rel}: columns must be {','.join(DER_COLS)}")
                continue
            rows = derived.setdefault(f[:-4], {})
            for n, row in enumerate(rd, 2):
                if row["id"] in rows:
                    errors.append(f"{rel}:{n}: duplicate id {row['id']}")
                if row["kind"] not in ("derived", "est"):
                    errors.append(f"{rel}:{n}: kind must be derived or est")
                try:
                    Decimal(row["value"])
                except ArithmeticError:
                    errors.append(f"{rel}:{n}: value {row['value']!r} is not a number")
                    continue
                rows[row["id"]] = row

    def check_tag(where, kind, body):
        if kind == "SRC":
            path, page = parse_src(body)
            if archived(path, manifest):
                tp = text_path(path)
                if page and tp:
                    n = open(tp, encoding="utf-8", errors="replace").read().count("\f") + 1
                    if page > n:
                        errors.append(f"{where}: {path} has {n} pages, cited p.{page}")
            elif path in qpaths:
                warnings.append(f"{where}: pending (queued, not fetched): {path}")
            else:
                errors.append(f"{where}: unknown source {path} (not archived, not in _queue.csv)")
        elif kind == "DER":
            topic, _, did = body.strip().partition("/")
            if did not in derived.get(topic, {}):
                errors.append(
                    f"{where}: unknown derived figure {body.strip()} (no such id in analysis/derived/{topic}.csv)"
                )
        elif kind == "NEWS" and body.strip() not in news_ids:
            errors.append(f"{where}: unknown NEWS id {body.strip()}")
        elif kind == "VID":
            path = body.partition("@")[0].strip()
            # the tag has no extension, so look for the file with any extension (hand-saved, not queued)
            saved = glob.glob(glob.escape(os.path.join(SOURCES, path)) + ".*") or [
                p for p in manifest if p.startswith(path + ".") and archived(p, manifest)
            ]
            if not any(p.startswith(path) for p in qpaths) and not saved:
                errors.append(f"{where}: unknown video {path}")

    glossary_path = os.path.join(ANALYSIS, "glossary.csv")
    glossary, glossary_rows = set(), []
    if os.path.exists(glossary_path):
        with open(glossary_path, newline="", encoding="utf-8") as fh:
            glossary_rows = list(csv.DictReader(fh))
        glossary = {r["term"] for r in glossary_rows}

    labels = []  # (where, line, district label match), checked against people.csv after the walk
    data_rows, visuals, markers = {}, {}, []  # checked after the walk, once every data row is read
    topic_meta = {}  # topic id -> (path, front matter), for the overview and part check after the walk
    for dirpath, _, files in os.walk(ANALYSIS):
        for f in sorted(files):
            full = os.path.join(dirpath, f)
            rel = os.path.relpath(full, ROOT)
            if f.endswith(".md"):
                text = open(full, encoding="utf-8").read()
                lines = list(enumerate(text.split("\n"), 1))
                try:
                    meta, body = front_matter(text)
                except ValueError as e:
                    errors.append(f"{rel}: {e}")
                    continue
                body_lines = lines[len(lines) - len(body.split("\n")) :]  # keeps the file's line numbers
                for n, line in lines:
                    for m in TAG_RE.finditer(line):
                        check_tag(f"{rel}:{n}", m.group(1), m.group(2))
                    markers += [(f"{rel}:{n}", v) for v in VISUAL_MARKER.findall(line)]
                for m in DISTRICT_LABEL.finditer(text):  # over the text: labels wrap across lines
                    para = text[text.rfind("\n\n", 0, m.start()) + 1 : (text.find("\n\n", m.end()) + 1 or len(text))]
                    labels.append((f"{rel}:{text.count(chr(10), 0, m.start()) + 1}", para, m))
                check_der_figures(rel, body_lines, derived, errors)
                check_glossary(rel, lines, glossary, warnings)  # the summary too: STYLE.md allows no abbreviations
                if os.path.dirname(full) == os.path.join(ANALYSIS, "topics"):
                    check_front_matter(
                        rel,
                        meta,
                        body,
                        {"summary", "description", "group"},
                        errors,
                        warnings,
                        {"parent", "order", "mechanisms"},
                    )
                    topic_meta[f[:-3]] = (rel, meta)
                    if meta.get("group", TOPIC_GROUPS[0]) not in TOPIC_GROUPS:
                        errors.append(f"{rel}: group {meta['group']} isn't one of {'; '.join(TOPIC_GROUPS)}")
                    check_sections(rel, body_lines, news_text, errors, warnings)
                elif os.path.dirname(full) == os.path.join(ANALYSIS, "people"):
                    check_front_matter(rel, meta, body, {"description"}, errors, warnings)
                elif os.path.dirname(full) == os.path.join(ANALYSIS, "guides"):
                    check_front_matter(rel, meta, body, {"summary", "description", "topics"}, errors, warnings)
                    guide_steps[rel] = check_guide(rel, meta, body, errors, warnings)
                elif meta:
                    errors.append(
                        f"{rel}: only topic files, person profiles and guides may have front matter (.claude/rules/analysis.md rule 4)"
                    )
                if rel == os.path.join("analysis", "timeline.md"):
                    check_timeline(rel, lines, errors)
                if SUMMARY_MARKER.search(text):
                    errors.append(
                        f"{rel}: guides write their own step text and link the topic "
                        "(adr/20261205-2242-guides-write-their-own-step-text.md)"
                    )
            elif dirpath == DERIVED:
                continue  # checked above
            elif full == UPDATES:
                check_updates(rel, errors)
            elif dirpath == VISUALS and f.endswith(".json"):
                try:
                    visuals[f[:-5]] = (rel, json.load(open(full, encoding="utf-8")))
                except json.JSONDecodeError as e:
                    errors.append(f"{rel}: bad JSON: {e}")
            elif f.endswith(".csv"):
                with open(full, newline="", encoding="utf-8") as fh:
                    rd = csv.DictReader(fh)
                    if "source" not in (rd.fieldnames or []):
                        errors.append(f"{rel}: no 'source' column")
                        continue
                    for n, row in enumerate(rd, 2):
                        if "id" in rd.fieldnames:  # a visual points to the row by it
                            key = f"data/{f[:-4]}/{row['id']}"
                            if not row["id"].strip() or key in data_rows:
                                errors.append(f"{rel}:{n}: id {row['id']!r} is empty or used twice")
                            data_rows[key] = row
                        if not (row.get("source") or "").strip():
                            errors.append(f"{rel}:{n}: row has no source")
                        for col in (c for c in rd.fieldnames if c.endswith("source")):
                            for m in TAG_RE.finditer(row.get(col) or ""):
                                check_tag(f"{rel}:{n}", m.group(1), m.group(2))
            elif f.endswith(".jsonl"):
                for n, q in enumerate(read_jsonl(full), 1):
                    for k in ("person", "date", "quote", "cite"):
                        if full == QUOTES and not q.get(k):
                            errors.append(f"{rel}:{n}: missing {k}")
                    for m in TAG_RE.finditer(q.get("cite", "")):
                        check_tag(f"{rel}:{n}", m.group(1), m.group(2))

    for name, (rel, v) in sorted(visuals.items()):
        check_visual(rel, name, v, data_rows, derived, check_tag, errors)
    check_topic_parents(topic_meta, errors)
    for where, v in markers:
        if v not in visuals:
            errors.append(f"{where}: no visual {v} (analysis/visuals/{v}.json)")
    check_people_and_positions(errors, labels)
    check_mechanisms(topic_meta, glossary, errors)
    for n, g in enumerate(glossary_rows, 2):  # a term's Read more pages
        tip = (g.get("tooltip") or "").strip().lower()
        if not tip:
            errors.append(f"analysis/glossary.csv:{n}: no tooltip (.claude/rules/analysis.md rule 11)")
        elif any(x and re.match(rf"{re.escape(x.lower())}(?!\w)", tip) for x in (g["term"], g.get("full_name"))):
            errors.append(f"analysis/glossary.csv:{n}: tooltip repeats the term or full name its title shows (rule 11)")
        name = f"{g['full_name']} ({g['term']})" if g.get("kind") == "acronym" and g.get("full_name") else g["term"]
        if len(name) + len(tip) + 3 > DESC_MAX:  # the search snippet is "<name>: <tooltip>." (STYLE.md)
            errors.append(f"analysis/glossary.csv:{n}: tooltip too long for its search snippet ({DESC_MAX} characters)")
        for t in filter(None, (x.strip() for x in (g.get("topics") or "").split(";"))):
            if t not in topic_meta:
                errors.append(f"analysis/glossary.csv:{n}: topic {t} isn't a topic (analysis/topics/{t}.md)")
    if a.pr:
        check_pr_update(a.pr, a.base, errors, warnings, guide_steps)

    for w in sorted(set(warnings)):
        print("warn ", w)
    for e in errors:
        print("ERROR", e)
    print(f"{len(errors)} errors, {len(set(warnings))} warnings, {len(pending)} queued sources not fetched")
    return 1 if errors else 0


def model_csv(name):
    path = os.path.join(ANALYSIS, name)
    if not os.path.exists(path):
        return []
    with open(path, newline="", encoding="utf-8") as fh:
        return list(csv.DictReader(fh))


MEMBER_PAGE = re.compile(r"\[SRC:(legislature/members/[^\]\s]+\.html)\]")
DISTRICT_LABEL = re.compile(r"\b([DRI])-District\s+(\d+)\s+\(([^)]+)\)")


def member_text(path):
    tp = text_path(path)
    return ZERO_WIDTH.sub("", open(tp, encoding="utf-8").read()) if tp else ""


COMPASS = {"northeast": "ne", "northwest": "nw", "southeast": "se", "southwest": "sw", "north": "n", "south": "s"}
COMPASS |= {"east": "e", "west": "w"}


def norm_area(s):
    # STYLE.md, Names: "&" may be "and", compass words may be abbreviated ("N/NE" = "North and Northeast")
    s = re.sub(r"\b(" + "|".join(COMPASS) + r")\b", lambda m: COMPASS[m.group(1)], s.lower())
    return " ".join(s.replace("&", " and ").replace("/", " and ").split())


def check_people_and_positions(errors, labels):
    """people.csv areas, district labels in text, and positions' actor, venue and date (RESEARCH.md, "The model")."""
    rows = model_csv("people/people.csv")
    people = {r["id"] for r in rows}
    for n, r in enumerate(rows, 2):
        # area is the member page's district label, copied exactly (STYLE.md, Names); catches drift on refresh.
        # Any cited members/ page may hold it: election results are filed there too
        pages = [p for p in MEMBER_PAGE.findall(r.get("source") or "") if text_path(p)]  # no page, no check
        if r.get("area") and pages and not any(r["area"] in member_text(p) for p in pages):
            errors.append(f"analysis/people/people.csv:{n}: area {r['area']!r} isn't on {' or '.join(pages)}")
    # shortcut: a label matches any row or cited page with its party, district and area, not the named person or
    # chamber (Senate 14 and House 14 can share a party), in .md files only, quotes included; add a name matcher
    # if a wrong-person label gets through review
    areas = {(r.get("party"), r.get("district"), norm_area(r.get("area") or "")) for r in rows}
    for where, para, m in labels:
        party, district, area = m.groups()
        line = rf"\b(Democrat|Republican|Independent) - District 0*{district} - (.+?)(?: - |$)"
        on_page = (re.search(line, member_text(p), re.MULTILINE) for p in MEMBER_PAGE.findall(para))
        if (party, district, norm_area(area)) not in areas and not any(
            pm and pm.group(1)[0] == party and norm_area(pm.group(2)) == norm_area(area) for pm in on_page
        ):
            label = " ".join(m.group(0).split())
            errors.append(
                f"{where}: district label {label!r} matches no people/people.csv row (party, district, area) "
                "and no legislature/members/ page cited in its paragraph"
            )

    for n, p in enumerate(model_csv("positions.csv"), 2):
        where = f"analysis/positions.csv:{n}"
        if p.get("venue") not in VENUES:
            errors.append(f"{where}: venue must be one of {', '.join(sorted(VENUES))}")
        if re.fullmatch(r"[a-z-]+", p["actor"]) and p["actor"] not in people:
            errors.append(f"{where}: actor {p['actor']} isn't an id in people/people.csv")
        if not DATE_RE.fullmatch(p["date"]):
            errors.append(f"{where}: date must be YYYY, YYYY-MM or YYYY-MM-DD")


PROPOSAL_FORMALITY = {"bill", "budget", "request", "statement", "post"}


def check_mechanisms(topic_meta, glossary, errors):
    """mechanisms, proposals, bills and positions point at each other by id (RESEARCH.md, "The model"); topics list the
    mechanisms they cover in `mechanisms:` front matter."""
    cols = {
        "mechanisms.csv": "id name kind legal_basis set_by baseline baseline_row baseline_source term page source",
        "proposals.csv": "id proposal proposed_by date mechanisms amount formality bill source",
        "bills.csv": "id session number title sponsors committee status status_date mechanisms source",
    }

    def read(name):
        path = os.path.join(ANALYSIS, name)
        if not os.path.exists(path):
            return []
        with open(path, newline="", encoding="utf-8") as fh:
            rd = csv.DictReader(fh)
            missing = [c for c in cols[name].split() if c not in (rd.fieldnames or [])]
            if missing:
                errors.append(f"analysis/{name}: no {', '.join(missing)} column")
                return []
            return list(rd)

    mechs, bills, proposals = read("mechanisms.csv"), read("bills.csv"), read("proposals.csv")
    # A short row leaves missing cells as None; treat them as empty so the checks report, not crash.
    for row in (*mechs, *bills, *proposals):
        for k, v in row.items():
            if v is None:
                row[k] = ""
    data_ids = {}

    def data_row_ids(stem):
        if stem not in data_ids:
            path = os.path.join(ANALYSIS, "data", f"{stem}.csv")
            data_ids[stem] = set()
            if os.path.exists(path):
                with open(path, newline="", encoding="utf-8") as f:
                    data_ids[stem] = {r.get("id") for r in csv.DictReader(f)}
        return data_ids[stem]

    mech_ids = {m["id"] for m in mechs}
    listed = {}  # mechanism id -> topics that list it
    for name, (rel, meta) in topic_meta.items():
        ms = meta.get("mechanisms", [])
        if not isinstance(ms, list):
            errors.append(f"{rel}: mechanisms is a list (`mechanisms:` then `  - id` lines)")
            continue
        for m in ms:
            listed.setdefault(m, set()).add(name)
            if m not in mech_ids:
                errors.append(f"{rel}: mechanism {m} isn't in analysis/mechanisms.csv")

    def unknown(where, ids, what="mechanism"):
        for i in filter(None, ids.split(";")):
            if i not in mech_ids:
                errors.append(f"{where}: {what} {i} isn't in analysis/mechanisms.csv")

    for n, m in enumerate(mechs, 2):
        where = f"analysis/mechanisms.csv:{n}"
        for col in ("name", "kind", "set_by", "baseline", "baseline_source", "page"):
            if not (m.get(col) or "").strip():
                errors.append(f"{where}: no {col}")
        if m["baseline_source"].strip() and not TAG_RE.search(m["baseline_source"]):
            errors.append(f"{where}: baseline_source has no citation tag")
        if m["term"] and m["term"] not in glossary:
            errors.append(f"{where}: term {m['term']} isn't in analysis/glossary.csv")
        if m["baseline_row"]:
            stem, _, row = m["baseline_row"].partition(":")
            if row not in data_row_ids(stem):
                errors.append(f"{where}: baseline_row {m['baseline_row']} isn't a row in analysis/data/{stem}.csv")
        if m["page"] not in topic_meta:
            errors.append(f"{where}: page {m['page']} isn't a topic (analysis/topics/{m['page']}.md)")
        elif m["id"] in listed and m["page"] not in listed[m["id"]]:
            errors.append(f"{where}: page {m['page']} doesn't list {m['id']} in its `mechanisms:`")
        if m["id"] not in listed:
            errors.append(f"{where}: no topic lists {m['id']} in its `mechanisms:`")
    bill_ids = {b["id"] for b in bills}
    for n, b in enumerate(bills, 2):
        unknown(f"analysis/bills.csv:{n}", b["mechanisms"])
    for n, p in enumerate(proposals, 2):
        where = f"analysis/proposals.csv:{n}"
        if not any(i.strip() for i in p["mechanisms"].split(";")):
            errors.append(f"{where}: no mechanisms")
        unknown(where, p["mechanisms"])
        if p["formality"] not in PROPOSAL_FORMALITY:
            errors.append(f"{where}: formality must be one of {', '.join(sorted(PROPOSAL_FORMALITY))}")
        if p["bill"] and p["bill"] not in bill_ids:
            errors.append(f"{where}: bill {p['bill']} isn't in analysis/bills.csv")
    for n, p in enumerate(model_csv("positions.csv"), 2):
        where = f"analysis/positions.csv:{n}"
        if not any(i.strip() for i in (p.get("mechanisms") or "").split(";")):
            errors.append(f"{where}: no mechanisms")
        unknown(where, p.get("mechanisms") or "")
        if p.get("about") and p["about"] not in {r["id"] for r in proposals} | bill_ids:
            errors.append(f"{where}: about {p['about']} isn't an id in proposals.csv or bills.csv")


def read_updates():
    with open(UPDATES, newline="", encoding="utf-8") as fh:
        rd = csv.DictReader(fh)
        return rd.fieldnames, list(rd)


def check_updates(rel, errors):
    cols, rows = read_updates()
    if cols != UPDATE_COLS:
        errors.append(f"{rel}: columns must be {','.join(UPDATE_COLS)}")
        return
    for n, r in enumerate(rows, 2):
        if not re.fullmatch(r"\d{4}-\d{2}-\d{2}", r["date"]):
            errors.append(f"{rel}:{n}: date must be YYYY-MM-DD")
        if not r["text"].strip():
            errors.append(f"{rel}:{n}: no text")
        page = r["page"].split("#")[0]
        if page and not os.path.exists(os.path.join(ANALYSIS, page)):
            errors.append(f"{rel}:{n}: page {page} isn't a file under analysis/")
        if r["pr"] and not r["pr"].isdigit():
            errors.append(f"{rel}:{n}: pr must be a PR number")
        if r["kind"] not in UPDATE_KINDS:
            errors.append(f"{rel}:{n}: kind must be one of {', '.join(sorted(UPDATE_KINDS))}")


def check_pr_update(pr, base, errors, warnings=None, guide_steps=None):
    """Readers learn about new research from What's new, so a PR that changes what the site shows adds a row."""
    out = subprocess.run(
        ["git", "-C", ROOT, "diff", "--name-only", f"{base}...HEAD"], capture_output=True, text=True, check=False
    )
    if out.returncode:
        errors.append(f"--pr: git diff against {base} failed: {out.stderr.strip()}")
        return
    names = out.stdout.split()
    for rel, steps in sorted((guide_steps or {}).items()):  # a changed topic may leave a guide step out of date
        for slug, heading in steps.items():
            if f"analysis/topics/{slug}.md" in names and rel not in names:
                warnings.append(
                    f'guide {rel} step "{heading}" is built from topics/{slug}.md, which this PR changes; re-read the step'
                )
    changed = [
        f
        for f in names
        if (f.startswith("analysis/") and f not in NOT_READER_FACING) or f == "sources/news/index.jsonl"
    ]
    if changed and not any(r["pr"] == str(pr) for r in read_updates()[1]):
        errors.append(
            f"PR #{pr} changes {', '.join(changed[:3])}{' …' if len(changed) > 3 else ''} but "
            f"analysis/updates.csv has no row with pr {pr}. Add one (date, text for readers, page, {pr}, kind), "
            "or label the PR no-update if readers don't need to know."
        )


def icon_names():
    """The names in the site's icon sprite (adr/20261210-1924-one-icon-per-meaning.md)."""
    if not os.path.exists(ICONS):
        return set()
    return set(re.findall(r"^  ([a-z-]+):", open(ICONS, encoding="utf-8").read(), re.MULTILINE))


def check_visual(rel, name, v, data_rows, derived, check_tag, errors):
    """A visual holds no numbers of its own: bars point to rows, and every text in it is cited (.claude/rules/analysis.md, Key files)."""
    if not isinstance(v, dict) or v.get("id") != name:
        errors.append(f"{rel}: id must be {name!r}, the file name")
        return
    for k in ("title", "description"):
        if not str(v.get(k) or "").strip():
            errors.append(f"{rel}: no {k}")
    if len(v.get("description") or "") > DESC_MAX:
        errors.append(f"{rel}: description is {len(v['description'])} characters; search results show about {DESC_MAX}")
    cited = [("note", n) for n in v.get("notes", [])]  # (what, text) that must carry a citation

    def value(ref, what="bar", column=None):  # the number a ref points to, or None; a bar's own column wins
        topic, _, did = ref[len("derived/") :].partition("/")
        row = derived.get(topic, {}).get(did) if ref.startswith("derived/") else data_rows.get(ref)
        try:
            col = "value" if ref.startswith("derived/") else column or v.get("column") or "value"
            return Decimal((row or {}).get(col))
        except (TypeError, ArithmeticError):
            errors.append(
                f"{rel}: {what} {ref!r} doesn't point to a row with a number in it"
                f"{'' if ref.startswith('derived/') else ' (data/<file>/<id>, the id column)'}"
            )

    def adds_up(what, total, parts):  # each figure is rounded: parts and total may each be off by half a unit
        if parts and None not in parts and total is not None:
            tol = (len(parts) + 1) * Decimal("0.5").scaleb(total.as_tuple().exponent)
            if abs(sum(parts) - total) > tol:
                errors.append(f"{rel}: {what} add up to {sum(parts)}, not {total}")

    def refs_in(text):  # {data/...} and {derived/...} in text are filled from the rows by the site build
        for ref in VISUAL_REF.findall(text or ""):
            ref, _, spec = ref.partition("|")  # {...|<spec>}: how a steps visual shows the figure
            row, _, column = ref.partition(":")  # {data/<file>/<id>:<column>}
            if row.startswith("derived/") and column:
                errors.append(f"{rel}: text ref {ref!r}: derived rows only have `value`; drop the `:column`")
                continue
            value(row, "text ref", column or None)
            if spec and not re.fullmatch(r"[M#]?\d?", spec):
                errors.append(f"{rel}: {{{ref}|{spec}}}: a display spec is decimals (2), millions (M2) or no unit (#)")

    if v.get("kind") in ("bars", "pie"):
        for n in v.get("notes", []):
            refs_in(n)
    if v.get("kind") == "pie" and (not v.get("column") or not v.get("unit")):
        errors.append(f"{rel}: a pie visual needs a column and a unit")
    if v.get("kind") == "bars":
        bars = v.get("bars") or []
        if not bars or not v.get("unit") or not all(b.get("column") or v.get("column") for b in bars):
            errors.append(f"{rel}: a bars visual needs a unit, bars, and a column (its own, or on each bar)")
        if "panels" in v:  # adr/20261202-2144-simpler-bar-charts.md: one comparison per chart
            errors.append(f"{rel}: bar charts have no panels; put the bars in `bars`")
        for b in bars:
            ref, label = b.get("ref", ""), b.get("label")
            if not label or not b.get("group"):
                errors.append(f"{rel}: bar {ref} needs a label and a group (colour is never the only cue)")
            for x in [b] + (b.get("parts") or []):
                if x.get("style", "budgeted") not in BAR_STYLES:
                    errors.append(f"{rel}: bar {ref or label}: style must be one of {', '.join(BAR_STYLES)}")
            total = (
                value(ref, column=b.get("column")) if ref else None
            )  # a stacked bar may omit `ref`: its parts are shown without a total
            if not ref and not b.get("parts"):
                errors.append(f"{rel}: a bar with no `ref` needs `parts`")
            parts = [value(x.get("ref", ""), "part", x.get("column") or b.get("column")) for x in b.get("parts") or []]
            if any(not x.get("label") for x in b.get("parts") or []):
                errors.append(f"{rel}: bar {ref or label}: every part needs a label")
            adds_up(f"bar {ref or label}: its parts", total, parts)
            if b.get("note"):
                refs_in(b["note"])
                cited.append((f"bar {ref} note", b["note"]))
            for gone in ("line", "annotation"):
                if gone in b:
                    errors.append(f"{rel}: bar {ref or label}: no `{gone}`; our figures go in the page's text")
    elif v.get("kind") == "pie":  # adr/20261204-1509-pie-charts-with-our-own-css.md
        groups = v.get("groups") or []
        if not 1 <= len(groups) <= 2 or any(not 1 <= len(g.get("slices") or []) <= 5 for g in groups):
            errors.append(f"{rel}: a pie has one or two groups of one to five slices (more don't read at 360px)")
        sums = []
        for g in groups:
            if not g.get("label") or any(not x.get("label") for x in g.get("slices") or []):
                errors.append(f"{rel}: group {g.get('ref')}: the group and every slice need a label")
            sums.append(value(g.get("ref", ""), "group"))
            slices = [value(x.get("ref", ""), "slice") for x in g.get("slices") or []]
            adds_up(f"group {g.get('ref')}: its slices", sums[-1], slices)
        whole = value(v["total"], "total") if v.get("total") else None
        if v.get("total"):
            adds_up("the groups", whole, sums)
        for x in groups + [x for g in groups for x in g.get("slices") or []]:
            if not x.get("share"):
                continue
            share, part = value(x["share"], "share"), value(x.get("ref", ""), "slice")
            if whole is None:
                errors.append(f"{rel}: {x.get('ref')}: a share needs the pie's `total`")
            elif None not in (share, part) and abs(share - 100 * part / whole) > Decimal("0.5").scaleb(
                share.as_tuple().exponent
            ):
                errors.append(f"{rel}: {x.get('ref')}: share {share}% isn't its value over the total")
    elif v.get("kind") == "flow":
        cols = v.get("columns")
        if not isinstance(cols, int) or cols < 1:
            errors.append(f"{rel}: a flow needs `columns`, the width of its grid")
            cols = 0
        groups = [g for r in v.get("rows", []) for g in r.get("groups", [])]
        for n, r in enumerate(v.get("rows", []), 1):
            if not r.get("groups"):
                errors.append(f"{rel}: row {n} has no groups")
            if cols and sum(g.get("span", 0) for g in r.get("groups", [])) > cols:
                errors.append(f"{rel}: row {n}'s groups span more than {cols} columns")
        for g in groups:
            if not g.get("name") or not isinstance(g.get("span"), int) or g["span"] < 1 or not g.get("boxes"):
                errors.append(f"{rel}: group {g.get('name')!r} needs a name, a span and boxes")
        boxes = [b for g in groups for b in g.get("boxes", [])]
        ids = [b.get("id") for b in boxes]
        for i in {i for i in ids if ids.count(i) > 1}:
            errors.append(f"{rel}: box id {i} used twice")
        for a in v.get("arrows", []):
            for end in (a.get("from"), a.get("to")):
                if end not in ids:
                    errors.append(f"{rel}: arrow {a.get('from')} -> {a.get('to')}: no box {end}")
        for what, x in [("box", b) for b in boxes] + [("arrow", a) for a in v.get("arrows", [])]:
            if not x.get("label"):
                errors.append(f"{rel}: a {what} has no label")
            if x.get("open"):
                continue  # a path no archived source confirms, drawn as open (the maintainer chose to keep it)
            cited.append((f"{what} {x.get('label')!r}", x.get("cite", "")))
    elif v.get("kind") == "steps":  # adr/20261205-0547-worked-example-steps-from-data-rows.md
        if not v.get("steps"):
            errors.append(f"{rel}: a steps visual needs steps")
        table = v.get("table")  # a reference table collapsed under the steps: rows and a citation, no equation
        if table is not None and not isinstance(table, dict):
            errors.append(f"{rel}: table must be an object")
            table = None
        if table is not None and not table.get("summary"):
            errors.append(f"{rel}: the table needs a summary, the line readers tap to open it")
        for n, st in [*enumerate(v.get("steps") or [], 1)] + ([("table", table)] if table is not None else []):
            if n != "table" and (not st.get("title") or not st.get("equation") or not st.get("rows")):
                errors.append(f"{rel}: step {n} needs a title, an equation and rows")
            if n == "table" and not st.get("rows"):
                errors.append(f"{rel}: step table needs rows")
            cited.append((f"step {n}", st.get("cite", "")))
            cited += [(f"step {n} note", x) for x in st.get("notes", [])]
            figures = list(st.get("equation", []))  # texts that show a figure only through a row
            for row in st.get("rows", []):
                if not row.get("label") or not (row.get("cells") or row.get("pending")):
                    errors.append(
                        f"{rel}: step {n}: a row needs a label and cells, or `pending` (why it has no figure)"
                    )
                if row.get("style", "") not in ("", "result", "final"):
                    errors.append(f"{rel}: step {n}: a row's style is result or final")
                figures += [row.get("label", "")] + list(row.get("cells", []))
            bar = st.get("bar") or {}
            for part in bar.get("parts", []):
                if not part.get("label"):
                    errors.append(f"{rel}: step {n}: every bar part needs a label")
                value(part.get("ref", ""), "bar part")
            if bar:
                figures.append(bar.get("label", ""))
            for t in figures + st.get("notes", []):
                refs_in(t)
            for t in figures:  # a typed figure can drift from its row; "from step 2" names a step
                if re.search(r"\d", re.sub(r"\bstep \d+\b", "", VISUAL_REF.sub("", t))):
                    errors.append(f"{rel}: step {n}: {t!r} types a number; fill it from a row with {{data/...}}")
    elif v.get("kind") == "conditions":  # adr/20261212-0739-conditions-visuals.md
        groups = v.get("groups") or []
        if not groups:
            errors.append(f"{rel}: a conditions visual needs groups")
        if v.get("notes"):
            errors.append(f"{rel}: a conditions visual has no notes; put them in the page text")
        parts = [("result", v["result"])] if v.get("result") else []
        if v.get("result", {}).get("icon") not in (None, *icon_names()):
            errors.append(f"{rel}: result: icon {v['result']['icon']!r} isn't in site-11ty/src/_includes/icons.js")
        for n, g in enumerate(groups, 1):
            boxes = g.get("boxes") or []
            if g.get("mode") not in ("all", "any"):
                errors.append(f"{rel}: group {n}: mode must be all or any")
            if not boxes or (g.get("mode") == "any" and len(boxes) < 2):
                errors.append(f"{rel}: group {n}: an any group needs at least 2 boxes (an all group, 1)")
            for b in boxes:
                parts.append(("box", b))
                if b.get("icon") is not None and b["icon"] not in icon_names():
                    errors.append(
                        f"{rel}: box {b.get('label')!r}: icon {b['icon']!r} isn't in site-11ty/src/_includes/icons.js"
                    )
                items = b.get("items")
                if items is not None and len(items) < 2:
                    errors.append(f"{rel}: box {b.get('label')!r}: items need at least 2 entries")
                parts += [("item", i) for i in items or []]
                if b.get("note") is not None:
                    parts.append(("note", b["note"]))
                seats = b.get("seats")
                if seats is not None:
                    if not data_rows.get(seats.get("total", ""), {}).get("chamber"):  # the grid's label names it
                        errors.append(f"{rel}: box {b.get('label')!r}: seats total must be a data/ row with a chamber")
                    total, needed = (value(seats.get(k, ""), f"seats {k}", "members") for k in ("total", "needed"))
                    if None not in (total, needed):
                        if total != total.to_integral_value() or needed != needed.to_integral_value():
                            errors.append(f"{rel}: box {b.get('label')!r}: seats must be whole numbers")
                        elif needed < 0 or total <= 0:
                            errors.append(f"{rel}: box {b.get('label')!r}: seats can't be negative or a total of zero")
                        elif needed > total:
                            errors.append(
                                f"{rel}: box {b.get('label')!r}: seats needed ({needed}) is more than total ({total})"
                            )
        for what, x in parts:
            if not x.get("label"):
                errors.append(f"{rel}: a {what} has no label")
            elif re.search(r"\d", x["label"]):  # a typed figure can drift from its row; seats are filled from rows
                errors.append(f"{rel}: {what} {x['label']!r}: a label types a number; spell it out")
            if what in ("item", "note") and set(x) - {"label", "cite", "open"}:
                errors.append(f"{rel}: {what} {x.get('label')!r}: {what}s hold only a label and a cite or open")
            if not x.get("open"):  # `open`: a rule no archived source confirms, drawn dashed
                cited.append((f"{what} {x.get('label')!r}", x.get("cite", "")))
    elif v.get("kind") == "line":  # adr/20261205-1430-line-charts.md
        x, series = v.get("x") or [], v.get("series") or []
        cols = v.get("table_columns") or []  # values listed in the text version only, not drawn (#301)
        if (
            not v.get("unit")
            or not v.get("x_label")
            or not all(s.get("column") or v.get("column") for s in series + cols)
        ):
            errors.append(f"{rel}: a line visual needs a unit, an x_label, and a column (its own, or on each series)")
        if len(x) < 3 or len(set(x)) != len(x):
            errors.append(f"{rel}: a line visual needs at least 3 x labels, none repeated")
        if not 1 <= len(series) <= 4:
            errors.append(f"{rel}: a line chart has one to four series (more don't read at 360px)")
        if len(cols) > 4:
            errors.append(f"{rel}: a line chart has at most four table columns")
        if v.get("table_group") is not None and not cols:
            errors.append(f"{rel}: a table_group needs table_columns (it heads them)")
        if len(str(v.get("table_group") or "")) > 40:
            errors.append(f"{rel}: a table_group label is at most 40 characters")
        units = set()
        for what, s in [("series", s) for s in series] + [("table column", c) for c in cols]:
            label, points = s.get("label") or "", s.get("points") or []
            if not label or len(label) > 24:
                errors.append(
                    f"{rel}: {what} {label!r} needs a label of at most 24 characters"
                    + (" (it sits beside the line)" if what == "series" else "")
                )
            if len(points) != len(x):
                errors.append(f"{rel}: {what} {label!r} has {len(points)} points for {len(x)} x labels")
            if what == "series" and sum(p is not None for p in points) < 2:
                errors.append(f"{rel}: series {label!r} needs at least 2 points")
            if what != "series" and not any(points):
                errors.append(f"{rel}: table column {label!r} needs at least 1 point")
            for p in points:
                if p is not None:
                    value(p, "point", s.get("column"))
                if str(p).startswith("derived/"):
                    topic, _, did = p[len("derived/") :].partition("/")
                    units.add((derived.get(topic, {}).get(did) or {}).get("unit"))
            if None in points and not s.get("gap"):
                errors.append(f"{rel}: {what} {label!r} has a gap (null point) and needs a `gap` note saying why")
            if s.get("gap"):
                refs_in(s["gap"])
                cited.append((f"{what} {label!r} gap", s["gap"]))
        if len(units) > 1:
            errors.append(
                f"{rel}: derived points mix units ({', '.join(sorted(map(str, units)))}); one chart, one unit"
            )
        for n in v.get("notes", []):
            refs_in(n)
        markers = v.get("markers") or []
        if len(markers) > 3:
            errors.append(f"{rel}: a line chart has at most 3 markers (more crowd the plot)")
        for m in markers:  # an event on the x axis: a dashed line and a short label, cited (adr/20261206-2223-line-chart-event-markers.md)
            mx, ml = m.get("x"), m.get("label") or ""
            if mx not in x:
                errors.append(f"{rel}: marker {ml!r} is at {mx!r}, which isn't one of the x labels")
            if not ml or len(ml) > 28:
                errors.append(f"{rel}: marker {mx!r} needs a label of at most 28 characters (it sits above the plot)")
            refs_in(m.get("note") or "")
            cited.append((f"marker {ml!r} note", m.get("note")))
        for gone in ("bars", "panels", "line", "annotation"):
            if gone in v:
                errors.append(f"{rel}: a line chart has no `{gone}`; our figures go in the page's text")
    elif v.get("kind") == "calendar":  # adr/20261215-0649-calendar-visuals.md
        months = (v.get("from") or "", v.get("to") or "")
        if not all(re.fullmatch(r"\d{4}-(0[1-9]|1[0-2])", m) for m in months) or months[0] >= months[1]:
            errors.append(f"{rel}: a calendar needs `from` and `to` months (YYYY-MM), from before to")
        lanes = v.get("lanes") or []
        if not 1 <= len(lanes) <= 6:
            errors.append(f"{rel}: a calendar has one to six lanes (more don't read at 360px)")
        days = []  # one-day events, which a rule can mark
        for lane in lanes:
            label = lane.get("label") or ""
            if not label or len(label) > 24:
                errors.append(f"{rel}: lane {label!r} needs a label of at most 24 characters (it sits beside the lane)")
            if not lane.get("events"):
                errors.append(f"{rel}: lane {label!r} has no events")
            for ref in lane.get("events") or []:
                row = data_rows.get(ref)
                if row is None:
                    errors.append(f"{rel}: event {ref} isn't a data row (data/<file>/<id>)")
                    continue
                start, end = (row.get("start") or "").strip(), (row.get("end") or "").strip()
                dated = [d for d in (start, end) if d]
                if not start or not all(
                    re.fullmatch(r"\d{4}-(0[1-9]|1[0-2])(-(0[1-9]|[12]\d|3[01]))?", d) for d in dated
                ):
                    errors.append(f"{rel}: event {ref}: start must be YYYY-MM-DD or YYYY-MM (end too, if it has one)")
                    dated = []
                if row.get("status") not in CALENDAR_STATUSES:
                    errors.append(f"{rel}: event {ref}: status must be one of {', '.join(CALENDAR_STATUSES)}")
                if not (row.get("event") or "").strip():
                    errors.append(f"{rel}: event {ref} has no `event` text")
                if dated and end and len(start) != len(end):
                    errors.append(
                        f"{rel}: event {ref}: start and end need the same precision (both days or both months)"
                    )
                    dated = []
                if dated and len(start) == 7 and row.get("status") != "expected":
                    errors.append(f"{rel}: event {ref}: only an expected span may give months alone; give full dates")
                for d in dated if len(start) == 10 else []:
                    try:
                        datetime.date.fromisoformat(d)
                    except ValueError:
                        errors.append(f"{rel}: event {ref}: {d} isn't a real date")
                        dated = []
                if dated and end and end < start:
                    errors.append(f"{rel}: event {ref} ends before it starts")
                if dated and (start[:7] < months[0] or (end or start)[:7] > months[1]):
                    errors.append(f"{rel}: event {ref} starts before {months[0]} or ends after {months[1]}")
                if dated and not end and len(start) == 10:
                    days.append(ref)
        if v.get("rule") and v["rule"] not in days:
            errors.append(
                f"{rel}: rule {v['rule']} must be a one-day event in a lane (the dashed line across every lane)"
            )
        cited += [("note", n) for n in v.get("notes", [])]
    elif v.get("kind") == "sankey":  # adr/20261216-2324-sankey-visuals.md
        if not v.get("column") or v.get("unit") != "$M":  # the site writes sankey amounts in millions and billions
            errors.append(f"{rel}: a sankey needs a column and the unit $M")
        if not v.get("nodes") or not v.get("links"):
            errors.append(f"{rel}: a sankey needs nodes and links")
        ids = [x.get("id") for x in v.get("nodes") or []]
        for i in {i for i in ids if not i or ids.count(i) > 1}:
            errors.append(f"{rel}: node id {i!r} is missing or used twice")
        nodes = {x.get("id"): x for x in v.get("nodes") or []}
        for x in nodes.values():
            if not x.get("label") or not isinstance(x.get("col"), int) or x["col"] < 0:
                errors.append(f"{rel}: node {x.get('id')} needs a label and a `col` (0 or more)")
            elif re.search(r"\d", x["label"]):  # its amount is filled from its links' rows
                errors.append(f"{rel}: node {x['label']!r}: a label types a number")
        streams = [s.get("id") for s in v.get("streams") or [] if s.get("label")]  # band colours: the site has five
        if len(streams) != len(v.get("streams") or []) or len(streams) > 5:
            errors.append(f"{rel}: sankey streams need an id and a label each, at most five")
        for x in nodes.values():
            if x.get("stream") is not None and x["stream"] not in streams:
                errors.append(f"{rel}: node {x.get('id')}: stream {x['stream']!r} isn't in `streams`")
        ins, outs = {}, {}
        for ln in v.get("links") or []:
            a, b, ref = ln.get("from"), ln.get("to"), ln.get("ref", "")
            amount = value(ref, "link")
            if ref.startswith("derived/"):
                topic, _, did = ref[len("derived/") :].partition("/")
                if (derived.get(topic, {}).get(did) or {}).get("unit") not in (None, "$M"):
                    errors.append(f"{rel}: link {a} -> {b}: {ref} isn't in $M")
            if a not in nodes or b not in nodes:
                errors.append(f"{rel}: link {a} -> {b}: no node {b if a in nodes else a}")
            elif nodes[a].get("col", 0) >= nodes[b].get("col", 0):
                errors.append(f"{rel}: link {a} -> {b}: a link goes to a later column")
            elif amount is not None:  # a middle node's ins and outs are compared only over valid links
                outs.setdefault(a, []).append(amount)
                ins.setdefault(b, []).append(amount)
        ends = {e for ln in v.get("links") or [] for e in (ln.get("from"), ln.get("to"))}
        for i in nodes:
            if i not in ends:
                errors.append(f"{rel}: node {i} has no links")
            if i in ins and i in outs:  # each figure is rounded: allow half a unit of its last digit per figure
                tol = sum(Decimal("0.5").scaleb(d.as_tuple().exponent) for d in ins[i] + outs[i])
                if abs(sum(ins[i]) - sum(outs[i])) > tol:
                    errors.append(f"{rel}: node {i}: in {sum(ins[i])} but out {sum(outs[i])}")
        for n in v.get("notes", []):
            refs_in(n)
        cited += [("note", n) for n in v.get("notes", [])]
    else:
        errors.append(f"{rel}: kind must be bars, pie, line, flow, steps, conditions, calendar or sankey")
    for what, text in cited:
        tags = TAG_RE.findall(text or "")
        if not tags:
            errors.append(f"{rel}: {what} has no citation")
        for target, hash_ in VISUAL_LINK.findall(text or ""):  # the site turns these into links to the file's page
            path = os.path.join(ANALYSIS, target)
            if not target.startswith(("topics/", "people/")) or not os.path.isfile(path):
                errors.append(f"{rel}: {what} links to {target}; a visual links to a topics/ or people/ file")
            elif hash_ and hash_ not in heading_ids(path):
                errors.append(f"{rel}: {what} links to {target}{hash_}; that file has no heading with that id")
        for kind, body in tags:
            check_tag(rel, kind, body)


def check_timeline(rel, lines, errors):
    """timeline.md: rows in date order, each typed from TIMELINE_TYPES; a minor row ends its event with
    "(minor: <reason>)" (adr/20261218-1246-olis-calendar-action.md, adr/20261219-0110-timeline-event-types.md)."""
    last = ""
    for n, line in lines:
        if not re.match(r"^\| \d{4}-", line):
            continue
        cells = line.split(" | ")
        date, kind, event = line[2:12].split(" ")[0], cells[1], cells[2] if len(cells) > 2 else ""
        if date < last:
            errors.append(f"{rel}:{n}: dated before the row above; keep the rows in date order")
        last = date
        if kind not in TIMELINE_TYPES:
            errors.append(f"{rel}:{n}: type {kind} isn't one of {', '.join(TIMELINE_TYPES)}")
        if "(minor" in event and not re.search(r" \(minor: [^()]+\)$", event):
            errors.append(f'{rel}:{n}: a minor row ends its event with "(minor: <reason>)"')


def check_der_figures(rel, lines, derived, errors):
    """Each DER value is shown in its sentence or table row; outside topics/ that sentence says "our sum"/"our estimate"."""
    for n, text in blocks(lines):
        for sent in [text] if text.startswith("|") else SENTENCE_END.split(text):
            for m in TAG_RE.finditer(sent):
                topic, _, did = m.group(2).strip().partition("/")
                row = derived.get(topic, {}).get(did) if m.group(1) == "DER" else None
                if not row:
                    continue  # not DER, or unknown id (reported by check_tag)
                # shortcut: compares in the derived file's unit (256.6 USD millions matches "$257M", not "$0.26B")
                if not any(rounds_to(row["value"], x) for x in numbers(sent)):
                    errors.append(
                        f"{rel}:{n}: [DER:{m.group(2)}] is {row['value']} {row['unit']}; "
                        "no number in its sentence rounds to that"
                    )
                if not rel.startswith("analysis/topics/") and not re.search(
                    r"\bour (sum|estimate)\b", sent, re.IGNORECASE
                ):
                    errors.append(f'{rel}:{n}: [DER:{m.group(2)}] needs "our sum" or "our estimate" in its sentence')


# Everyday abbreviations and outlet names a reader doesn't need explained.
NOT_GLOSSARY = {
    "FAQ",
    "PDF",
    "URL",
    "OCR",
    "COVID",
    "SW",
    "NE",
    "NW",
    "SE",
    "II",
    "III",
    "US",
    "USA",
    "KATU",
    "KTVZ",
    "OPB",
    "KGW",
    "KOIN",
    "KLCC",
    "DER",
}
ABBR_RE = re.compile(r"\b[A-Z][A-Z0-9&]{1,5}[a-z]?\b")  # ADMr, ADMw too


def check_glossary(rel, lines, glossary, warnings):
    """.claude/rules/analysis.md rule 11: an abbreviation in analysis needs a glossary row, unless the line writes it out as "(XYZ)".
    Quoted text is skipped: it's the source's wording (e.g. a bill's "Representative WRIGHT")."""
    seen = set()
    for n, line in lines:
        text = re.sub(r"`[^`]*`|\"[^\"]*\"|“[^”]*”", " ", TAG_RE.sub(" ", line))  # quoted text is verbatim
        for w in ABBR_RE.findall(text):
            if w in glossary or w in NOT_GLOSSARY or w in seen or f"({w})" in text:
                continue
            seen.add(w)
            warnings.append(f"{rel}:{n}: {w} isn't in analysis/glossary.csv (.claude/rules/analysis.md rule 11)")


# Search results cut a title at about 60 characters (ours gets " · Oregon Ed Trail") and a description at about 160
TITLE_MAX, DESC_MAX = 55, 160
SUMMARY_WORDS_MAX, SUMMARY_SENTENCE_WORDS_MAX = 40, 25  # STYLE.md "In short": about 35 words, 25 a sentence
ABBREVIATIONS = re.compile(r"\b(?:Gov|Sen|Rep|Dr|St|No|U\.S|Jan|Feb|Aug|Sept|Oct|Nov|Dec)\.$")


def summary_sentences(text):
    """A summary's sentences: split at SENTENCE_END, but not after an abbreviation like "Gov." or "U.S."."""
    out = []
    for part in SENTENCE_END.split(" ".join(text.split())):
        if out and ABBREVIATIONS.search(out[-1]):
            out[-1] += " " + part
        else:
            out.append(part)
    return out


def check_summary_length(rel, summary, errors):
    """Fail when a summary breaks STYLE.md's length rules (2 or 3 sentences, 25 words each, 40 in all)."""
    sentences = summary_sentences(summary)
    if len(sentences) not in (2, 3):
        errors.append(f'{rel}: the summary has {len(sentences)} sentences; STYLE.md, "In short", asks for two or three')
    for s in sentences:
        if len(s.split()) > SUMMARY_SENTENCE_WORDS_MAX:
            errors.append(
                f'{rel}: summary sentence "{" ".join(s.split()[:5])} …" has {len(s.split())} words; '
                f"at most {SUMMARY_SENTENCE_WORDS_MAX}"
            )
    if len(summary.split()) > SUMMARY_WORDS_MAX:
        errors.append(
            f"{rel}: the summary has {len(summary.split())} words; STYLE.md asks for about 35, at most {SUMMARY_WORDS_MAX}"
        )


def check_front_matter(rel, meta, body, required, errors, warnings, optional=frozenset()):
    """Topics and person profiles (.claude/rules/analysis.md rule 4): `summary` ("In short", topics only), `description` (search
    results) and an optional `title` (the browser tab and search results, when the H1 is too long). All uncited;
    the page below backs every sentence."""
    for k in sorted(required - meta.keys()):
        errors.append(f"{rel}: no `{k}` in front matter (.claude/rules/analysis.md rule 4)")
    for k in sorted(meta.keys() - required - optional - {"title"}):
        errors.append(
            f"{rel}: front matter key {k} isn't used; this file holds only {', '.join(sorted(required | optional | {'title'}))}"
        )
    for k in sorted(meta.keys() & {"summary", "description", "title"}):
        if not isinstance(meta[k], str):
            errors.append(f"{rel}: the {k} is text (`{k}: >` and indented lines), not a list")
            continue
        if TAG_RE.search(meta[k]):
            errors.append(f"{rel}: the {k} carries no citations; back each sentence with a cited line below")
    if isinstance(meta.get("description", ""), str) and len(meta.get("description", "")) > DESC_MAX:
        errors.append(
            f"{rel}: description is {len(meta['description'])} characters; search results show about {DESC_MAX}"
        )
    if isinstance(meta.get("summary"), str):
        check_summary_length(rel, meta["summary"], errors)
    h1 = (re.search(r"^# (.+)$", body, re.MULTILINE) or [None, ""])[1].strip()
    title = meta.get("title", h1)
    if len(title) > TITLE_MAX:
        errors.append(
            f"{rel}: page title is {len(title)} characters; search results show about {TITLE_MAX}, so "
            f"{'shorten the `title`' if 'title' in meta else 'add a shorter `title` to the front matter'}"
        )


def check_topic_parents(topic_meta, errors):
    """Overview and part pages (.claude/rules/analysis.md rule 4): a part page's `parent` is an overview page, a topic
    with no parent of its own, in the same group; only overview pages take an `order` on the topic list."""
    for rel, meta in topic_meta.values():
        parent = meta.get("parent")
        if "order" in meta and not re.fullmatch(r"[1-9]\d*", str(meta["order"])):
            errors.append(f"{rel}: order {meta['order']} isn't a whole number from 1")
        if parent is None:
            continue
        if not isinstance(parent, str):
            errors.append(f"{rel}: parent is one topic name (`parent: <topic>`), not a list")
            continue
        if "order" in meta:
            errors.append(f"{rel}: a part page has no `order`; it's listed under its parent by title")
        if parent not in topic_meta:
            errors.append(f"{rel}: parent {parent} isn't a topic (analysis/topics/{parent}.md)")
        elif "parent" in topic_meta[parent][1]:
            errors.append(f"{rel}: parent {parent} is itself a part page; parts sit under an overview page")
        elif meta.get("group") != topic_meta[parent][1].get("group"):
            errors.append(f"{rel}: group {meta.get('group')} isn't its parent's ({topic_meta[parent][1].get('group')})")


def check_guide(rel, meta, body, errors, warnings):
    """A guide's `topics` lists the topics its steps are built from, at most one per step, in step order. Each is linked in the
    body, and the first links come in the list's order. Returns {topic: the `## ` step heading of its first link}."""
    topics = meta.get("topics", [])
    if not isinstance(topics, list):
        errors.append(f"{rel}: `topics` is a list (`topics:` then `  - <topic>` lines)")
        return {}
    for t in topics:
        if not os.path.exists(os.path.join(ANALYSIS, "topics", f"{t}.md")):
            errors.append(f"{rel}: no topic {t} (analysis/topics/{t}.md)")
    if len(set(topics)) != len(topics):
        errors.append(f"{rel}: `topics` {topics} lists a topic twice")
    sections, heading = [], ""  # (heading, text) for each `## ` step
    for line in body.split("\n"):
        if line.startswith("## "):
            heading = re.sub(r"\s*\{#[\w-]+\}\s*$", "", line[3:]).strip()
            sections.append((heading, []))
        elif sections:
            sections[-1][1].append(line)
    first = {}  # topic -> (index of its section, heading, text)
    for k, (h, ls) in enumerate(sections):
        text = "\n".join(ls)
        for t in TOPIC_LINK.findall(text):
            first.setdefault(t, (k, h, text))
    for t in topics:
        if t not in first:
            errors.append(f"{rel}: topic {t} is listed in `topics` but the body doesn't link topics/{t}.md")
    if [t for t in first if t in topics] != [
        t for t in dict.fromkeys(topics) if t in first
    ]:  # `first` is in body order
        errors.append(f"{rel}: the first links to topics must come in the order of `topics` {topics}")
    steps = {}
    for t in topics:
        if t not in first:
            continue
        steps[t] = first[t][1]
        topic_path = os.path.join(ANALYSIS, "topics", f"{t}.md")
        if not os.path.exists(topic_path):
            continue
        # whole figures, whitespace normalized on both sides, so "13%" or "$50" on the page can't stand in for "3%" or "$5"
        on_page = set(FIGURE.findall(" ".join(open(topic_path, encoding="utf-8").read().split())))
        prose = TAG_RE.sub("", first[t][2])
        prose = " ".join(re.sub(r"\]\([^)]*\)", "]", prose).split())  # link targets
        for fig in dict.fromkeys(FIGURE.findall(prose)):
            if fig not in on_page:
                warnings.append(
                    f'{rel}: step "{first[t][1]}": {fig} isn\'t on topics/{t}.md; check the figure still matches the topic'
                )
    return steps


def check_sections(rel, lines, news_text, errors, warnings):
    """Topic files: the three sections in order; every line under "What the sources say" cites a source and carries no inference."""
    heads = [(i, line[3:].strip()) for i, (_, line) in enumerate(lines) if line.startswith("## ")]
    if [h for _, h in heads] != SECTIONS:
        errors.append(f"{rel}: needs exactly these sections, in order: " + ", ".join("## " + s for s in SECTIONS))
        return
    rows = blocks(lines[heads[1][0] + 1 : heads[2][0]])
    for i, (n, text) in enumerate(rows):
        # headings, and a table's header and separator rows, carry no facts to cite
        if text.startswith("#") or TABLE_SEP.match(text) or (i + 1 < len(rows) and TABLE_SEP.match(rows[i + 1][1])):
            continue
        cites = [m for m in TAG_RE.finditer(text) if m.group(1) != "DER"]
        if not cites:
            errors.append(f'{rel}:{n}: line under "What the sources say" has no source citation')
        if "Analysis:" in text:
            errors.append(f'{rel}:{n}: "Analysis:" under "What the sources say"; move it to ## Analysis')
        texts = [cited_text(m, news_text) for m in cites]
        if not cites or None in texts:
            continue  # a VID/PPSARCH/pending source has no text here to compare against
        # shortcut: no unit rescaling ($1.27B vs 1,271M warns); add it if false alarms are frequent, then make this an error
        hay = set(numbers(" ".join(texts)))  # whole numbers, so "22" doesn't match inside "2022"
        for x in numbers(text):
            if x not in hay:
                warnings.append(f"{rel}:{n}: {x} is not in the text of the sources this line cites")


def cited_text(m, news_text):
    """Text of the cited page (or whole document / news record), or None if there's none to check."""
    if m.group(1) == "NEWS":
        return news_text.get(m.group(2).strip())
    if m.group(1) != "SRC":
        return None
    path, page = parse_src(m.group(2))
    tp = text_path(path)
    if not tp:
        return None
    pages = open(tp, encoding="utf-8", errors="replace").read().split("\f")
    return pages[page - 1] if page and page <= len(pages) else "\f".join(pages)


if __name__ == "__main__":
    sys.exit(main())
