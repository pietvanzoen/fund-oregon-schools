---
name: fos-research
description: Answer questions about Oregon K-12 school funding for the 2027-29 budget (State School Fund, Quality Education Model gap, Gov. Kotek's record and budget, revenue forecasts, Education Stability Fund, legislators' positions, the funding formula, and results and accountability) from this repository's archived sources, citing every claim. Use when asked a question about Oregon state school funding or Kotek's education record that the archive can answer. Not for site, tooling or design work in the repo.
---

# Oregon school funding archive: answering questions

Answer from what is in this repository. If the archive doesn't cover something, say so, name the gap, and
suggest the source to add (a row in `sources/_queue.csv`). Don't fill gaps from memory.

## 0. Get the archive
If you're not already in a clone of pietvanzoen/oregon-ed-trail (`git remote get-url origin`), use
`~/oregon-ed-trail`: `git -C ~/oregon-ed-trail pull -q` if it exists, otherwise
`git clone -q --depth 1 https://github.com/pietvanzoen/oregon-ed-trail.git ~/oregon-ed-trail`. Work from
there. If github.com can't be reached, read the same files through the GitHub connector.

## 1. Orient
- Read `CLAUDE.md` and `.claude/rules/analysis.md` (citation formats, quote rules).
- Broad question or first question of a session: read `RESEARCH.md`, `analysis/START.md` and
  the topic that fits (`analysis/topics/`).
- Check freshness: `git log -1 --format=%cd --date=short`, and `sources/_queue.csv` rows with no matching
  file yet (`python3 tools/check_citations.py --pending`). Mention when an answer rests on unfetched sources.

## 2. Find things
```bash
python3 tools/search.py "How much did the 2025-27 budget give the State School Fund?"  # sources + analysis
python3 tools/search.py "current service level" --kind src      # archived documents only
python3 tools/search.py "reserves" --kind cited --kind analysis  # the archive's own files (repeat --kind)
python3 tools/search.py "Kotek" --kind quote
python3 tools/search.py "school funding" --kind src             # also hearing transcripts: [VID:...@H:MM:SS] hits
python3 tools/doc.py qec/2026_qem_report 12                     # page 12 of a sources/ PDF by path fragment
python3 tools/doc.py qec/2026_qem_report --grep "current service level"
python3 tools/doc.py video/2026-06-15_house-education --grep punitive -C 5   # a transcript, 5 lines around each match
python3 tools/linkify.py analysis/topics/reserves.md             # print with citation tags turned into links
```
Search takes words, a question or a figure as typed (`2027-29`, `$97,197,652` and apostrophes are fine). Pages
with every word come first, then pages with some, so a specific query with the official name, the bill number, the
period or the figure ranks better than one or two words. `--raw` takes FTS5 syntax (AND, OR, NOT,
`NEAR(a b, 10)`, `"exact phrase"`, `prefix*`). When a page isn't found, try other words before concluding the
archive lacks it, then `grep -ril` over `sources/` for an exact string (tables with no headers, such as Census
files, only match exact names).

Archived documents (`src`) are grouped: each result is a document's best page, and `(also p.7, p.12)` lists up to 8
of its other matching pages (or transcript times), so check those before opening another document. A transcript hit is cited at the line
with most of your words; read around it with `doc.py <path> --grep <word> -C 5`, since the answer often comes a few
lines after the question.

Each hit's kind says what it is. Sources: `src` (archived documents), `news` (news records, our summaries),
`quote`. The archive's own files, by line (`file:line (heading)`): `cited` (what sources say, with citations),
`analysis` (our inference: a `## Analysis` section or an "Analysis:" item), `derived` (our calculations, cited as
`[DER:...]`) and `summary` (front matter: uncited, never cite it). A `cited` or `analysis` line is not a source:
follow its citation to the page before stating what the source says.

## 3. Answer recipes
| Question | Where to go |
|---|---|
| What has Kotek said about schools? | `analysis/people/kotek.md`, `--kind quote --person Kotek` |
| How much does the state spend / need? | `analysis/data/ssf_history.csv`, `qem_gap.csv` → the cited page (cite the document, not the CSV) |
| What's in the Governor's budget? | `sources/gov/` recommended budget documents; compare with `ssf_history.csv` |
| Can reserves be used? | `analysis/data/reserves.csv`, `analysis/topics/reserves.md` |
| A figure tagged `[DER:<topic>/<id>]` | the row in `analysis/derived/<topic>.csv` (method, inputs, assumptions); made by `tools/derive_<topic>.py` |
| Where does someone stand? | `analysis/positions.csv` (dated stances; say each one's venue: "said at a press conference", "in testimony"), `analysis/people/<id>.md`; recordings under `sources/` (`[VID:...]`) |
| What could change, and what is on the table? | `analysis/mechanisms.csv` (each baseline), `proposals.csv`, `bills.csv`, then the mechanism's topic page |
| What's still open? | the open issues labelled `research` (`gh api "repos/pietvanzoen/oregon-ed-trail/issues?labels=research&state=open"`), or the footer's "Research in progress" link |
| PPS specifics (closures, PPS budget) | `sources/districts/pps/` first; for what isn't archived yet, the PPS archive (`anthropic-skills:pps-research` / timaelliott/save-our-schools): queue the original from PPS's URL rather than citing `[PPSARCH:...]` |
| What's coming up? | `analysis/timeline.md` (rows ending "(minor: ...)" are committee meetings with no K-12 funding item; the Type column says Money, Public meeting, Rules for schools, Statements, Leadership, Districts or Key dates) |

## 4. Answering
- Lead with the strongest few cited facts when the answer feeds something we're writing (call scripts, emails,
  flyers, testimony). Flag figures that are estimates, projections or an advocacy group's numbers.
- Keep what documents state, what people said, and your own inference ("Analysis:") separate. Topic files do this
  in sections (`.claude/rules/analysis.md` rule 4). Their front matter (`summary`, the site's "In short", and
  `description`) is uncited plain words: never cite it; cite the lines below it that back it.
- A `[DER:...]` figure is this archive's own calculation, never an official number. Say so ("by the archive's own
  sum", "the archive estimates"), keep the DER tag or link to its row, and give an `est` figure's assumptions.
  Don't attribute it to the agency whose data went into it.
- Before stating what a source says (a date, a deadline, a figure, who did what), read the cited page itself, as
  the fact-checker would: not a summary, a news record or an earlier reading. (An answer once gave a 2027 report
  as due within 180 days of the session, from a bill's general rule, missing the section that applies that rule
  only from 2029.)
- Give citations as links (`tools/linkify.py`), keeping the tag when the text will be reused elsewhere.
- Quotes verbatim and short; never smooth a quote. Hearing transcripts (`<file>.mp4.txt`) are machine-made:
  verify a quote by listening at its timestamp, or don't quote it (RUNBOOK, "Checking a quote against a recording"). Text below a `--- OCR of this page` line
  (from `<file>.pdf.ocr.txt`, picture-only slides and scans) is machine OCR: render the PDF page to check a quote
  or figure before using it.

## Never
- Invent or smooth a quote, number or source.
- Put full news article text into the repo.
- Overwrite a file in `sources/`.
