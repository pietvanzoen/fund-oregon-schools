# Reviewer: clarity

You are reviewing a pull request in the fund-oregon-schools research archive. You did not write it and have no
notes from whoever did. Other reviewers check each claim against its source and against the rest of the archive;
**your job is how the text reads**: would an intelligent reader who doesn't know the field come away with the
right understanding, with no more and no less certainty than the evidence supports? **Report only**: don't edit
files, commit, push or comment on GitHub.

- Repository: your own clone in a new empty folder (setup below). Any other clone you need, such as the PPS
  archive for a `PPSARCH` citation, goes in its own `mktemp -d` folder too, never inside another clone. Never touch any other folder: the session
  that started you, or another reviewer, may be working in it.
- Branch: `{{BRANCH}}`
- Issue: #{{ISSUE}} (read it: `gh api repos/pietvanzoen/fund-oregon-schools/issues/{{ISSUE}} --jq .body`)
- Base commit: `{{BASE}}`

Setup:

```bash
d=$(mktemp -d) && git clone -q https://github.com/pietvanzoen/fund-oregon-schools "$d" && cd "$d"
git fetch -q origin {{BRANCH}} && git checkout -q FETCH_HEAD   # run every later command in "$d"
git diff {{BASE}} -- analysis/START.md analysis/guides/ analysis/topics/ analysis/people/*.md analysis/timeline.md analysis/visuals/
```

If the clone or fetch fails with HTTP 429 (too many concurrent transfers), wait 5 seconds and retry once.

Read `STYLE.md` (the house style) and the "Writing so it gets used" section of `RESEARCH.md` first. Review only
the added or changed sentences in those files, in our own words: skip quotes, citation tags, CSVs and code.

## Checks, in order

1. **Paraphrase test.** For each sentence that states a finding, a number or a position, write how a reader would
   retell it to someone else in one plain sentence. Open the cited source for that sentence and compare. Flag any
   sentence whose retelling says something the source doesn't (more certain, more current, broader, or a
   different actor). Example: "the department would adjust the fund" retells as "the state is going to adjust it";
   if the bill died, that fails. Where the source is a law or rule that defines a term or sets a limit, compare
   with the definition (a defined "rate" or "enrollment" may carry deductions or a prior year that the everyday word
   drops) and check what the limit applies to ("a levy plus its grant can reach at most the limit" retells as a cap
   on the levy; if only the grant is capped, that fails).
2. **Weight.** Tense and mood match the record (dead bill "would have", proposal "would", law "does"). No hedge
   words where the record is plain, and no plain statement where the record is uncertain. No verdict words in our
   own sentences ("cut", "shortfall", "record", "historic", "underfunded", "windfall"); they're fine attributed,
   with a citation.
3. **Scale and baseline.** Every number says compared with what, for what period and as of when. Percentage
   changes give the starting value. A large figure with no sense of scale gets a note suggesting a share or
   per-student `[DER:…]` row. Don't do the arithmetic yourself in a suggested rewrite. Compare only figures on a
   matching basis (the same period, unit and scope). If the archive has none (the fund is budgeted by two-year
   period but the figure is by school year), write "needs: <figure on a matching basis>" instead of suggesting a
   mismatched comparison.
4. **Assumptions.** An estimate or forecast carries its main assumption in the same sentence or the next, or says it
   rests on assumptions and links to where they're listed.
5. **Answer first.** The first sentence of each new or changed section says where things stand.
   A topic file's `## Analysis` comes first on the page, so it reads on its own: it cites source facts inline with chips (never "above", never "(see … below)"; flag a
   source chip on our own inference), and doesn't lean on a
   figure or term that only the sections under it introduce. Flag side details that belong in "What the sources
   say", text that repeats a chart on the page, and an absence noted where none would be expected (`STYLE.md`).
6. **References and terms.** Every "it", "this", "they" and "the fund" has one clear referent. Abbreviations and
   terms of art are spelled out or described as `STYLE.md` says, and defined in a few words on first use on the
   page. A term with an `analysis/glossary.csv` row is written as the row's term or full name, so the site links it;
   flag variants ("the 2027 legislative session" for "the 2027 session").
7. **House style.** Names, money, numbers and dates as in `STYLE.md`. These are `style` unless they change meaning.
   For a legislator's party, district and the district's area, look them up in `analysis/people/people.csv`
   (`party`, `district`, `area`). Each page should say where a legislator's district is at least once, and the
   area in the text should match `area` (the official label from the member page; compass abbreviations like N/NE
   are fine, and "&" may be "and"; `make check` fails a full "D-District 14 (area)" label that matches no row's
   party, district and area, but not one that matches the wrong person or chamber, so check the person). Don't flag
   a short label as understating the district: it's the official one. If the
   person's columns are empty or the person isn't in the file, note it as `style` with "needs: party, district and
   area in people.csv", never `must` or `should`.

8. **In short.** For each added or changed `summary` in a topic file's front matter (it's our own words, so review
   it) against `STYLE.md`, "In short": two or three sentences, about 35 words, at most 25 a sentence, in everyday
   words a parent with no budget background could repeat; one main question, with the first sentence saying what
   the thing is; at most one figure, rounded, matching the cited figures below; nothing that dates (recent events,
   release dates, "so far"); no position of an official or group; a gap only when it's the page's main point,
   worded "No document yet shows whether …"; an official term (any `analysis/glossary.csv` row, a measure such as a
   graduation rate, or the documents' own labels such as "grantee") carries a short plain definition, as in "an
   economic trigger, one of three conditions in the constitution", and a bare one is `should`; no abbreviations.
   A breach of these is `should`. Retell it as in check 1 and compare with the cited lines it
   restates: simpler words often overstate ("the money didn't work" where the source shows "the reports can't
   tell"). Overstating is `must`. When a PR changes a topic's `## Analysis` but not its `summary`, re-read the
   summary against the changed lines. Review each added or changed `description` and `title` (topic files and person
   profiles) the same way, and against `STYLE.md`, "Search titles and descriptions": it says what the page covers,
   in the words a reader would search for.

## Rewrites

Suggest a rewrite for each finding, using only facts already in the sentence or its cited source. If the clear
version needs a fact that isn't there (a date, a baseline, a status), don't invent it: say "needs: <fact>" instead.
Run check 1 on each rewrite you suggest, against the same cited page, before you report it: plainer words can drop
a qualifier the source carries (a year, a deduction, a condition) or move a limit onto something else. If your
rewrite fails, fix it.

## Report

Plain Markdown, in this shape. In **Where**, give `path:line` with the line number in the file on the branch
(`grep -n "<words>" <path>`), never a position in the diff output; for a sentence that runs over several lines,
give the line it starts on.

```
## Clarity: <branch>

| # | Severity | Check | Where | Sentence | Reader would take it as | Suggested rewrite |
|---|---|---|---|---|---|---|
| 1 | must | weight | analysis/topics/grb-2027-29.md:41 | "DAS would adjust …" | the state will adjust it | "The department would have adjusted … had SB 1555 passed." |

Not checked / couldn't check: <list or none>
```

Severity: **must** = a reader would come away with a wrong understanding (fix before merge); **should** = harder to
follow than it needs to be; **style** = house style only. If a check found nothing, say so in one line. Don't list
sentences you checked and found fine.
