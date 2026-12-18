# Work a research issue: steps 5 (from `SKILL.md`, next to this folder)

## 5. Write the analysis

Read what you cite, at the page you cite: `python3 tools/doc.py <path fragment> <page>` or `--grep`. For a table
whose extracted text is scrambled, or a fact found in text below a `--- OCR of this page` line (machine OCR of
a picture), render the page and look at it
(`pdftoppm -f <p> -l <p> -png -r 110 sources/<path> /tmp/page`, then Read the image).

**Read a model's method in full before concluding how it treats something.** Before writing a conclusion that
depends on how a model, formula or method counts something (what the Quality Education Model's status quo
includes, what the formula weights), grep the whole document for it, appendices and method notes included
(`python3 tools/doc.py <file> --grep "<term>"` searches every page), and the previous edition of the same report if
it's archived. Put what the method section says in "What the sources say" before the Analysis relies on it. On #85
the main chapters of the 2026 QEM report (pp.100-114) seemed to settle it, but the method appendix says Student
Investment Account and High School Success revenue is netted out of the funding required in several areas
[SRC:ode/qec/2026_qem_report.pdf p.129], and a confident answer had to become a conditional one in review.

Then, as the issue needs:

- **Which page.** A run on an issue with `Mechanisms:` starts at each mechanism's `page` in `analysis/mechanisms.csv`
  and extends it, or adds a part under it; a proposal's amount is stated against the mechanism's baseline
  (`.claude/rules/analysis.md` rule 12). Pages are subjects, not issues: add to the topic page that covers the subject, found on the site's
  topic list (`site-11ty/_site/topics/index.html` after a build) or by each topic's `group`, `parent` and H1. An
  overview page covers a whole system (the formula) in short sections; a part page covers one piece of it in depth
  (online charters) and names the overview in `parent`. Start a new part page only when the subject has its own derive
  script or its section on the overview would pass about 600 words of analysis; then add a
  short section on the overview that links to it. Start a new overview page only when no page's H1 covers the subject.
  Write the detail on the part page first, then update the overview's section in the same PR. Don't explain again what
  another page explains (`STYLE.md`, "One explanation, one place"): one sentence and a link to its heading. Say in the
  PR which page you added to, or why a new one was needed. Why: `adr/20261213-2348-overview-and-part-topic-pages.md`.
- Topic file `analysis/topics/<topic>.md`, laid out as `.claude/rules/analysis.md` rule 4 says: front matter, then
  `## Analysis`, `## What the sources say` and `## Derived figures`. It is published on the website automatically,
  titled by its H1. When the research changes what the page found, update the summary and description in the same
  PR.
- Structured data in `analysis/data/<name>.csv` with a `source` column on every row: values copied from sources
  only. A total the document prints is a source value; one we add up is derived.
- Every calculated value (per-row and totals) goes in `analysis/derived/<topic>.csv`, written only by a plain
  `tools/derive_<topic>.py` that reads `analysis/data/` (columns `id, value, unit, kind, label, method, inputs,
  assumptions`; `kind` = `derived` for arithmetic, `est` when it rests on assumptions). Cite any constant the
  script copies from a source in a comment. Never type a derived value by hand. Each new or changed row gets a
  case in `tools/tests/test_derive_<topic>.py`: a value worked out by hand from the test's small fake fixture
  (never copied from the script's output), or an invariant when that isn't practical (`.claude/rules/code.md`, Tests).
- Charts and diagrams as visuals in `analysis/visuals/<id>.json`, embedded with `<!-- site: visual <id> -->`
  (`.claude/rules/analysis.md` rule 4): a bar points to a data row by its `id` (add the column to the data file if it has none) or to
  a derived row; every note, box and arrow is cited; ask the maintainer before leaving out or marking `open` a path
  no source confirms.
- Quotes in `analysis/people/quotes_all.jsonl` and the person's `analysis/people/<slug>.md`.
- Dates in `analysis/timeline.md`.
- Model files (`RESEARCH.md`, "The model"): each new proposal on record as a row in `proposals.csv` with its
  formality and the mechanisms it changes (a bill goes in `bills.csv`); each stance stated
  on the record as a new row in `positions.csv`, keyed to a mechanism (to correct a wrong row, edit it in place and say in the PR what
  changed and why, as `.claude/rules/analysis.md` rule 8 says; that's a `correction` row in What's new); each new row needs a `venue` and must pass the inclusion rule in `RESEARCH.md`
  (`positions.csv`). An answered question's answer lands in its topic, and the PR says
  "Closes #<n>". Facts land in a topic, profile or data table first; the model's files cite the same source. For #57
  (split before runs stopped splitting), only the last open sub-issue writes the question's answer.
- Swap NEWS citations for SRC ones wherever the new primary document supports the same claim.
- New questions you hit become research issues (`research` label, a `Topic: <slug>` line, the asker described, never
  a member of the public named; never `next` or `auto`), not research you chase in this PR.
- Add a row to `analysis/glossary.csv` for every abbreviation or term of art you use that isn't there yet
  (`.claude/rules/analysis.md` rule 11): cited, with a short `tooltip` that says what the term is without opening with its name (every row; it's
  also the search snippet), and `topics` naming the topic page that explains it. `check_citations.py` warns on ones it finds.
- `analysis/START.md`: change what it says only when the new material changes
  something already there (a figure, a date, a stance), and call it out in the PR. Our own figures go in their own
  sentence, marked "our sum" or "our estimate" with the DER tag, anywhere outside `topics/`.
- A row in `analysis/updates.csv` (the site's What's new page; the newest three show on the overview), added
  right after you open the PR (step 7), because it needs the PR's number: `date` (today), `text` (what changed,
  in plain words for a parent, one or two sentences; name pages by the title the site shows, their H1, e.g.
  "The funding formula", not by what they're about: #137's first row named "the current service level page",
  which doesn't exist), `page` (the analysis file readers should open, e.g.
  `topics/reserves.md`), `pr`, `kind` (`correction` if it corrects anything the
  archive said before, else `research` for new findings, documents or figures, else `site` for how pages look, read
  or are found; `site` rows stay off the overview). Append it at the end; the site sorts. CI fails
  a PR that changes reader-facing files (anything in `analysis/` except `updates.csv`, or the news index) without a
  row for its number. The PR description is the maintainers' record; this is for readers. For a PR readers don't need to hear about (a typo, a citation page fix), the maintainer labels it
  `no-update` instead; don't add that label yourself.

**Give a proposal space in line with its formality** (`RESEARCH.md`, "The model": law, bill, budget line, formal
request, statement, social post). A statement or social post with no amount and no bill gets a sentence in the
topic's Analysis, not a bullet of its own, and never more space than the stated positions of the people who
decide (committee chairs, leadership, the Governor). Its own framing goes in its source bullet once, not again in
the analysis. On #221, review fixes grew one Instagram post about an "initial proposal" into a five-line Analysis
bullet with a caveat and quotes; the maintainer had it cut to one sentence (#235). If a reviewer's finding on such
a source asks for more context, answer it with a short clause or a pointer to the source bullet.

Stay within what the issue asks. Note related gaps as a follow-up
issue rather than chasing them.

After changing data or a derive script, run `make derive` and commit what changed in `analysis/derived/`. Then
run `make check` (what CI's check job runs) and fix until clean.

Commit and push.
