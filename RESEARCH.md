# Research approach

How this archive decides what to research, how the research is organized, and how we tell useful analysis from
analysis for its own sake. `CLAUDE.md` and `.claude/rules/` say how to do the work, `RUNBOOK.md` how to add sources, and `adr/` why
the repo is built the way it is.

Contents: [In one paragraph](#in-one-paragraph) · [Who it's for](#who-its-for) · [Neutral by design](#neutral-by-design) · [The model](#the-model) · [Choosing what to work on](#choosing-what-to-work-on) · [What readers see](#what-readers-see) · [Writing so it gets used](#writing-so-it-gets-used) · [How we know it's working](#how-we-know-its-working) · [Practices this draws on](#practices-this-draws-on) · [How the repo supports the research](#how-the-repo-supports-the-research)

## In one paragraph

The research starts from **decisions**: choices someone will make by a date, such as the Governor's budget or a
draw on the Education Stability Fund. Each decision has a **baseline** (what happens if nothing changes) and
**options** on the table, and the people involved take **positions** on them. Comparing the options fairly raises
**questions**, and the questions drive the research. The **evidence** (sources, figures, topics, profiles) is what
answers them. An analysis is worth doing when it helps a reader understand the options before the decision is made,
or understand afterwards what was decided and what it bought.

## Who it's for

The realistic readers are Oregon public school parents and the volunteers who contribute. We write to a reporter's
standard anyway: every figure has a source, a baseline and a date, and the framing would survive a skeptical
reader who disagrees with us. The maintainers are public school parents, and the About page says so.

What a reader needs is a **cited answer they can lift**: a sentence with the number, its baseline, its main caveat
and its source, and a link to the depth behind it.

## Neutral by design

This is a data warehouse, not a campaign site (`CLAUDE.md`). The decision model makes it easy to drift into
advocacy, because options come from people who want something. So:

- **Every decision has a baseline row** (no action, the current service level, or the budget that's in force), and
  the comparison is always against it.
- **Every option gets the same treatment**: the strongest case made for it and against it on the record, the same
  questions asked of it, and its formality (law, bill, budget line, formal request, statement, social post).
- **Options come from everyone involved**, including official analysts (Legislative Fiscal Office, Legislative
  Revenue Office, Quality Education Commission) and the revenue side, not only from those asking for money. At each
  review we ask who's missing.
- **Benchmarks are labelled as benchmarks.** The Quality Education Model is the state's own estimate of what schools
  need, and it is contested: the Legislature's education funding committee criticizes its method, and some
  legislators want to replace it. Figures are shown as a comparison set (current service level, the adopted
  2025-27 amount, the Governor's budget, the status quo and full Quality Education Model), each with who calculated
  it and when.
- **Promises are rated on outcomes** (what was funded, enacted or voted), with interim and final ratings. Positions
  are recorded, not rated, each with its venue and the actor's role, the way options record formality.

## The model

```
decision ── baseline and options ── positions (who stands where, when)
    │
    └── questions (what a reader needs to know to compare the options)
               │
            evidence (sources, data, derived figures, topics, people profiles, quotes)
```

| Entity | What it is | Example | Where it lives |
|---|---|---|---|
| Decision | A choice, who makes it, by when, its status and outcome | Draw on the Education Stability Fund in 2027-29? | `analysis/decisions.csv` |
| Option | The baseline, a benchmark or a concrete proposal, who proposed it, its formality | PPS: $500M to buy down PERS rates statewide | `analysis/options.csv` |
| Position | One actor's dated, cited stance on a decision or an option | Lieber, May 2026: warned that one-time money for ongoing costs leaves a cliff | `analysis/positions.csv` |
| Actor | A person or body with a role in a decision | Sen. Kate Lieber, Ways and Means co-chair | `analysis/people/people.csv`; `analysis/people/<id>.md` |
| Question | What a reader needs to know to compare options | Could the stability fund pay down districts' PERS costs? | `analysis/questions.csv` |
| Evidence | What sources say, what we calculated, our analysis | Fund rules, balances, PERS rates | `sources/`, `analysis/data/`, `analysis/derived/`, `analysis/topics/`, `analysis/people/` |

### The whole repo

How every kind of file relates. Citations are the links from what we write to what sources say; the site turns
each one into a chip. Keep this diagram current: a new file type or relationship means
editing it (`.claude/rules/code.md`, "Before writing").

```mermaid
erDiagram
    SOURCE {
        file path "sources/PUBLISHER/..., provenance in _manifest.jsonl"
        file queue "sources/_queue.csv until fetched"
    }
    NEWS_RECORD {
        file index "sources/news/index.jsonl: our summary, short quotes"
    }
    CITATION {
        tag form "SRC, VID, NEWS, PPSARCH, DER"
    }
    DATA_ROW {
        file csv "analysis/data/*.csv: values copied from sources"
        column id "where a visual points to the row"
    }
    DERIVED_ROW {
        file csv "analysis/derived/*.csv, by tools/derive_*.py"
        column inputs "the data rows it's calculated from"
    }
    TOPIC {
        file md "analysis/topics/*.md: Analysis, What the sources say, Derived figures"
    }
    DECISION {
        file csv "analysis/decisions.csv; where it stands in decisions.md"
    }
    OPTION {
        file csv "analysis/options.csv: baseline, benchmark or proposal"
    }
    POSITION {
        file csv "analysis/positions.csv: one row per stance"
    }
    QUESTION {
        file csv "analysis/questions.csv"
    }
    PERSON {
        file csv "analysis/people/people.csv; profile in people/*.md"
    }
    QUOTE {
        file jsonl "analysis/people/quotes_all.jsonl"
    }
    PROMISE {
        file csv "analysis/promises.csv"
    }
    GLOSSARY_TERM {
        file csv "analysis/glossary.csv"
    }
    VISUAL {
        file json "analysis/visuals/*.json: bars, pie, line, flow, steps or conditions"
    }
    GUIDE {
        file md "analysis/guides/*.md: steps in order, cited, linking their topics"
    }

    CITATION }o--o| SOURCE : "SRC, VID point to"
    CITATION }o--o| NEWS_RECORD : "NEWS points to"
    CITATION }o--o| DERIVED_ROW : "DER points to"
    TOPIC ||--o{ CITATION : carries
    GUIDE ||--o{ CITATION : "step text"
    DATA_ROW ||--|{ CITATION : "source column"
    OPTION ||--|{ CITATION : "source column"
    POSITION ||--|{ CITATION : "source column"
    PERSON ||--|{ CITATION : "source column"
    QUOTE ||--|{ CITATION : "cite"
    PROMISE ||--|{ CITATION : "source column"
    GLOSSARY_TERM ||--|{ CITATION : "source column"
    VISUAL ||--|{ CITATION : "notes, boxes, arrows"
    DERIVED_ROW }o--|{ DATA_ROW : "inputs"
    VISUAL }o--o{ DATA_ROW : "bars point to by id"
    VISUAL }o--o{ DERIVED_ROW : "bars point to"
    DECISION ||--|{ OPTION : "baseline and options"
    DECISION ||--o{ POSITION : "stances on"
    OPTION |o--o{ POSITION : "stances on (empty: the whole decision)"
    DECISION |o--o{ QUESTION : "raises (empty: standing research)"
    DECISION }o--o{ DECISION : related
    PERSON ||--o{ POSITION : "takes (or an organization)"
    PERSON }o--o{ OPTION : proposes
    PERSON ||--o{ QUOTE : said
    QUESTION }o--o| TOPIC : "answered in (or decisions.md)"
    TOPIC }o--o{ GLOSSARY_TERM : "uses"
    TOPIC }o--o{ VISUAL : embeds
    GUIDE }o--|{ TOPIC : "places summaries of, in order"
    GUIDE }o--o{ VISUAL : embeds
```

**Topics are evidence, organized by subject** (the Education Stability Fund, the Quality Education Model, the
formula, Measures 5 and 50). They keep their three sections and grow slowly. An overview page covers a whole system;
a part page covers one piece in depth and names its overview in `parent`, at most two levels. A run adds to the page
that covers its subject and starts a new one only when `fos-work-issue`'s "Which page" tests are met
(`adr/20261213-2348-overview-and-part-topic-pages.md`). **People profiles are evidence,
organized by person**: what someone has said and done, dated and cited, with their quotes in `quotes_all.jsonl`.
Facts live in one place: a fact lands in a topic, profile or data table first, and a position, option or answer
cites the same source.

### `decisions.csv`

`id, decision, decided_by, due, status, related, outcome, outcome_source, source`

- `id`: a short slug, e.g. `esf-draw-2027-29`, used by the other files and in issues as `Serves: <id>`.
- `decided_by`: anyone who decides, not only the state (school boards, voters).
- `status`: `open`, `decided` (with `outcome` and `outcome_source`) or `implemented` (the money or law is in
  effect; research on what it bought continues).
- `related`: ids of decisions this one changes or depends on (a reserve draw changes the State School Fund amount).

### `options.csv`

`id, decision, kind, option, proposed_by, proposed_on, amount, formality, source`

- `kind`: `baseline` (at least one per decision), `benchmark` (an estimate to compare against, such as the full
  Quality Education Model) or `proposal`.
- `amount`: as the proposer states it, with its unit, or empty.

### `positions.csv`

`decision, option, actor, date, stance, source, venue`

One row per stance. A new stance gets a new row, even from someone already on record. A wrong row is corrected in
place: the PR says what changed and why, and What's new gets a `correction` row; git keeps the history
(`adr/20261201-0646-positions-corrected-in-place.md`). `option` is empty for a stance on the decision as a whole.
`actor` is a `people.csv` id or an organization's name. `date` is when the stance was stated or reported. `stance`
can be `none stated` when someone was asked and declined. Only stances on the record.

- `venue`: where the stance was made, one of `testimony` (written or oral testimony to a legislative committee,
  including letters filed as testimony in OLIS), `letter` (a formal letter to deciders not filed as testimony),
  `official document` (something an office publishes: FAQ, executive order, budget, report), `press release`,
  `remarks` (spoken: press conference, interview, forum, hearing remarks; usually known through a news record),
  `commentary` (op-ed, column, newsletter) or `post` (social media). Every row has one.
- **Which stances count.** Record a stance only if all three hold:
  - (a) it's on the record: in a primary document in the archive, or in a news record that quotes the actor or
    reports what they said, attributed to them (venue `remarks`, or whatever the record shows). A reporter's
    paraphrase counts if the record holds it, and the stance text says it's a paraphrase.
  - (b) it's about this decision, or the same choice in the current budget period (a 2025-27 reserve draw for the
    2027-29 one), with the period named in the stance. It states an amount, a direction such as more, less or no
    new money, a condition, a priority, an objection, or a refusal to commit (`none stated` and "no commitments"
    count). A prediction of what others will do, or a description of a proposal, doesn't.
  - (c) the actor has a role in it: decides (Governor, legislators), formally advises (QEC, LFO, LRO), testifies to
    the deciders, or represents the people affected (districts, school boards, unions, PTA).

  The archive doesn't rank organizations: weight shows through the venue and the actor's role (`office` and
  `role_*` in `people.csv` for people; for organizations, the venue). Why: `adr/20261130-1813-which-stances-count.md`.

### `questions.csv`

`id, question, decision, criterion, asked_by, needed_by, status, answer, issue`

- `asked_by` describes the asker ("a parent volunteer", "the maintainer"), never a member of the public's name.
- `status`: `open`, `answered` (with `answer`: a link to the section of `analysis/decisions.md` or a topic that
  answers it) or `not planned` (closed by the maintainer, with what was found so far in `answer`). An `open` row
  may carry `answer`, a link to what's known so far; the status stays `open` until the question is fully answered.
  An `answer` may give several links, separated by `; `.
- `issue`: the GitHub issue that does the work, if any. The CSV is the record; issues are work tickets.

Readers can send questions by email; the maintainer adds them here. Standing research the analysis names as still
to do gets a row too (`asked_by` the maintainer, no `decision`), so the site's Questions page lists all open research
and the text needn't cite issue numbers (`STYLE.md`, Structure).

## The new model: mechanisms, proposals and bills

Decisions, options and questions are retiring (plan: `adr/20261214-2307-mechanisms-proposals-bills-replace-decisions.md`).
Until the old files are removed, both models are in the repo and the old sections above still apply. The new one
organizes research by topic and issue. Four tables carry what decisions did: **mechanisms** (anything that affects
school funding and that a law, a budget or a public body can change, each with its baseline), **proposals** (every
proposal on record, with its formality), **positions** and **bills**, all keyed to a mechanism. Cost drivers no one
sets, such as inflation or enrollment, stay as data in their topics.

```mermaid
erDiagram
    SOURCE { file any "sources/**, in _manifest.jsonl" }
    NEWS_RECORD { file jsonl "sources/news/*.jsonl" }
    CITATION { tag text "SRC, VID, NEWS or DER" }
    DATA_ROW { file csv "analysis/data/*.csv: values copied from sources" }
    DERIVED_ROW { file csv "analysis/derived/*.csv, by tools/derive_*.py" }
    TOPIC { file md "analysis/topics/*.md; parent: and mechanisms: front matter" }
    GLOSSARY_TERM { file csv "analysis/glossary.csv: defines words" }
    MECHANISM { file csv "analysis/mechanisms.csv: id, name, kind, set_by, baseline, term, page" }
    BILL { file csv "analysis/bills.csv: number, session, sponsors, status, mechanisms" }
    PROPOSAL { file csv "analysis/proposals.csv: every proposal on record, with formality" }
    POSITION { file csv "analysis/positions.csv: one row per stance" }
    PERSON { file csv "analysis/people/people.csv; profile in people/*.md" }
    QUOTE { file jsonl "analysis/people/quotes_all.jsonl: with mechanism and about" }
    VISUAL { file json "analysis/visuals/*.json" }
    GUIDE { file md "analysis/guides/*.md" }

    CITATION }o--o| SOURCE : "SRC, VID point to"
    CITATION }o--o| NEWS_RECORD : "NEWS points to"
    CITATION }o--o| DERIVED_ROW : "DER points to"
    TOPIC ||--o{ CITATION : carries
    GUIDE ||--o{ CITATION : "step text"
    DATA_ROW ||--|{ CITATION : "source column"
    MECHANISM ||--|{ CITATION : "source column"
    BILL ||--|{ CITATION : "source column"
    PROPOSAL ||--|{ CITATION : "source column"
    POSITION ||--|{ CITATION : "source column"
    PERSON ||--|{ CITATION : "source column"
    QUOTE ||--|{ CITATION : cite
    GLOSSARY_TERM ||--|{ CITATION : "source column"
    VISUAL ||--|{ CITATION : "notes, boxes, arrows"
    DERIVED_ROW }o--|{ DATA_ROW : inputs
    VISUAL }o--o{ DATA_ROW : "bars point to by id"
    VISUAL }o--o{ DERIVED_ROW : "bars point to"
    TOPIC |o--o{ TOPIC : "parent of"
    TOPIC }o--o{ MECHANISM : covers
    MECHANISM }o--|| TOPIC : "page (link target)"
    MECHANISM }o--o| GLOSSARY_TERM : "defined by"
    MECHANISM }o--o| DATA_ROW : "baseline"
    BILL }o--o{ MECHANISM : changes
    PROPOSAL }o--|{ MECHANISM : changes
    PROPOSAL }o--o| BILL : "filed as"
    PERSON }o--o{ BILL : sponsors
    PERSON ||--o{ PROPOSAL : "makes (or an organization)"
    PERSON ||--o{ POSITION : "takes (or an organization)"
    POSITION }o--|{ MECHANISM : on
    POSITION }o--o| BILL : about
    POSITION }o--o| PROPOSAL : about
    PERSON ||--o{ QUOTE : said
    QUOTE }o--o| MECHANISM : on
    QUOTE }o--o| BILL : about
    QUOTE }o--o| PROPOSAL : about
    TOPIC }o--o{ GLOSSARY_TERM : uses
    TOPIC }o--o{ VISUAL : embeds
    GUIDE }o--|{ TOPIC : "places summaries of, in order"
    GUIDE }o--o{ VISUAL : embeds
```

Each table has one job. The glossary defines words for readers, mechanisms are the key everything else points at,
and topics explain. On the site the word "mechanism" doesn't appear: a proposal row reads "Changes: State School Fund
formula" and a topic page reads "Covers: Education Stability Fund, Rainy Day Fund".

### `mechanisms.csv`

`id, name, kind, legal_basis, set_by, baseline, baseline_row, baseline_source, term, page, source`

- **A baseline on every row.** `baseline` is a short sentence naming the provision or figure and its period ("current
  law: special education weight capped at 11%", "no draw"); `baseline_source` carries its citation tags;
  `baseline_row` (optional) is `<data file>:<row id>` and is checked to exist. A benchmark such as the 2025-27 State
  School Fund isn't a baseline. `check_citations.py` fails a row with no baseline or no baseline citation.
- `set_by`: who can change it (the Legislature, the Governor's budget, the PERS board, voters). Due dates go in issues' `Needed by:`.
- `term`: the glossary row that defines it, optional. Checked to exist when set.
- **Coverage.** Each topic lists the mechanisms it covers in `mechanisms:` front matter, so one mechanism can appear on
  many topics. `page` is the one topic the mechanism's name links to, and that topic must list it. A mechanism no topic covers fails the check.
- **Coarse rows to start.** A proposal or bill that fits no row adds or splits one in the same PR. The corporate
  kicker sits under `state-revenue`; the personal kicker becomes a mechanism only when an on-record proposal would use it for schools.

### `proposals.csv`

`id, proposal, proposed_by, date, mechanisms, amount, formality, bill, source`

- **Inclusion rule:** any on-record proposal from an actor with a role in it (`adr/20261130-1813-which-stances-count.md`,
  parts (a) and (c)) that would change K-12 funding gets a row, official or not. If no mechanism fits, the same PR adds or
  splits one, so the mechanism list never decides whose ideas appear. Analyses by the Legislative Fiscal Office or
  Revenue Office aren't proposals; what's already law is a mechanism's baseline.
- `formality`: `bill`, `budget`, `request`, `statement` or `post`. It records how the proposal was made and doesn't
  change; a later bill goes in `bill`.
- `proposed_by`: a `people.csv` id, or an organization's name. `mechanisms`: one or more ids, separated by `;`.

### `bills.csv`

`id, session, number, title, sponsors, committee, status, status_date, mechanisms, source`

Ids look like `2025R1-HB2953`. Seeded by hand from the archived sources with the bills existing rows cite; empty
cells mean the archived sources don't show it. `status` and `status_date` come from a cited page. Listed by a fixed
filter once the OLIS refresh lands (#356): referred to the education committees, plus Ways and Means education and
revenue bills that touch a listed mechanism. A bill's mechanisms are optional.

### Positions in the new model

`positions.csv` gains `mechanisms` (one or more ids) and `about` (a proposal or bill id, optional). A stance on a
choice with no bill or proposal yet keeps `about` empty. `decision` and `option` stay until the old files are retired.

### How neutrality is kept

1. **Every mechanism has a baseline**, machine-checked. Any proposal's amount or effect is stated against its
   mechanism's baseline, in reader text as "if nothing changes" naming the measure (current service level, current law)
   (`.claude/rules/analysis.md` rule 12).
2. **Every proposal gets the same treatment**: the strongest case for and against it on record, and the same
   questions. **Benchmarks are labelled as benchmarks**, never as baselines; the Quality Education Model's estimates are
   compared with each other, not with the current service level.
3. **Every proposal on record is listed**, with formality, so the archive doesn't choose whose ideas appear. Options
   come from everyone involved; at each review we ask who's missing.
4. **Positions keep the rule in `adr/20261130-1813-which-stances-count.md`**, with their venue column.
5. **Bills are listed by a fixed filter.**
6. **No reader-facing comparison view yet.** The writing rule puts the baseline next to any proposal a topic
   discusses. A generated per-mechanism view waits until real bills show what readers need.
7. **What's weaker than the decision model:** which issues get researched has no check. The guard is the issue audit
   and the queue order.

### How questions become issues

With `questions.csv` retiring, a research issue is the one place a question lives until its answer lands in a topic.

**Where questions come from**, in order of weight:

1. A reader's emailed question (label `reader-question`, asker described, not named).
2. A proposal or bill on a mechanism: what would a reader need to know to compare it with the baseline and the other proposals?
3. An objection on record to a proposal or bill: each claim made for or against is a question to check.
4. A gap a topic names in its own analysis.

**An issue body holds:**

- **Question:** one sentence a reader could ask.
- **Topic:** the page the answer lands on (`Topic: <slug>`, or `new: <slug>` with the reason under the extend-by-default rule). Required for new issues; `Serves:` is still accepted until the old files are retired.
- **Mechanisms:** the mechanism ids it bears on, if any; none for standing research. A run starts at each mechanism's `page`.
- **Proposals or bills:** the ids it helps compare, if any.
- **Needed by:** a date, only when a budget or session step makes the answer matter by then.
- **Asked by:** described, not named (`CLAUDE.md` rule 7).
- **Expected answers:** the range of answers and what would differ across it.
- **Sources to find,** and **done when:** the topic section or data table that will hold the answer.

**The `next` check** for an issue in the new model: it names its topic; it bears on a listed mechanism or is standing
research; it helps a reader compare proposals on any criterion that matters, not only the deciders'; it can land
before its `Needed by` date; it isn't waiting on a document that doesn't exist yet (the `blocked` label and "Waits
for"); and it is one PR a reviewer can check. Two issues naming the same topic get the overlap check. Checks 3 and 4
above (answer not settled, nobody official answers it) still apply.

## Choosing what to work on

There are two tracks.

**Decision research** serves an open decision. An issue gets `next` when it passes these checks:

1. It serves a decision that's still open (`Serves: <id>` in the issue body), and can land before its due date.
2. It helps a reader understand the options, on any criterion that matters: cost, one-time vs ongoing, who
   qualifies, fairness between districts, results. Not only the criteria the deciders use.
3. Its answer isn't settled already. Before `next`, the issue says what range of answers we expect and what would
   differ across that range. If every answer reads the same, it's background, not research.
4. Nobody official already answers it plainly. If an agency does, archive that document and link to it.
5. It's targeted: it answers one decision's question, or a few closely related ones, in one PR a reviewer can check
   in one pass. Scope is set here, by the maintainer, not by runs: a run that finds an issue too broad proposes a narrower
   scope on the issue and moves on; it doesn't split it.
6. Every checklist item has a source that exists today. An item that waits for a future document (the Governor's
   budget, the next forecast, a session's adopted budget) goes in its own issue labelled `blocked`, with a
   `Waits for: <document>, expected <date>` line; it gets `next` once the document is archived. The same check
   applies to items added in comments after an issue is labelled `next`, and runs move such items out (skill step 2).

**Standing research** has no due date: what the money bought (results, the Student Investment Account, SB 141
accountability), how the formula works, and history such as Measures 5 and 50. It's labelled `standing` and
competes for `next` on how much it would change a reader's understanding, not on a date. It also covers decisions
that are `decided` or `implemented`: what happened afterwards is what the promise ratings rest on.

Housekeeping and tooling issues need neither, but shouldn't crowd out research near a due date. They're labelled
`enhancement` (research issues are labelled `research`) and ordered in their own Enhancements queue (label
`enhancement-queue`), which the nightly run doesn't work.

`next` means an issue is ready; the **Research queue** issue (label `queue`) sets the order. The maintainer adds `next`
issues to it in the order they should run, and agents take the first free one.

**Where questions come from**, in order of weight:

1. **Readers.** "What would you most want to know before talking to a legislator or your school board?"
2. **The options on the table.** What would you need to know to compare them, for and against?
3. **Objections on record.** Each argument made for or against an option, by anyone, is a question to check.
4. **Promises and gaps.** What's been pledged, and what the archive can't answer yet.

## What readers see

| Page | Built from | Job |
|---|---|---|
| Start here (the home page) | `analysis/START.md` | A landing page with no figures: what's being decided, what's new, and which page to read next |
| What's being decided | `decisions.csv`, `options.csv`, `positions.csv`, `questions.csv`, `analysis/decisions.md` | Per decision: who decides and by when, the baseline and options, who stands where and when, what's known, open questions |
| Guides (`/guides/`) | `analysis/guides/*.md`, placing each linked topic's `summary` | Walk a new reader through how the parts fit, step by step, each step linked to the topic with its evidence |
| Topics | `analysis/topics/*.md` | The evidence on one subject |
| People, What they've said, Promises, The numbers, Timeline, Glossary, Sources | as named | Reference |
| Charts and diagrams (`/visuals/`), each with its own page | `analysis/visuals/*.json` | Show a comparison or a flow at a glance, embedded in any page; each visual's page gives its text version, notes and sources |
| About | `website/about.md` | Who runs the site, how to read it, how to send a question |

`analysis/decisions.md` holds the hand-written part of the decisions page: one section per decision with a short
"where it stands" and the answers to questions, cited like any analysis. The tables come from the CSVs.

## Writing so it gets used

Wording rules (voice, verdict words, numbers, names, dates) are in `STYLE.md`; the clarity reviewer checks them.

- **Answer first.** Lead with the answer, then the support (Pyramid Principle, bottom line up front).
- **Always state the baseline**, and which benchmark a gap is measured against. A gap means nothing without its
  reference point.
- **A liftable sentence carries its number, baseline, main caveat and source**, so it survives being pasted alone.
  It links to the depth; it doesn't replace it.
- **Say what it means as if/then**, in an "Analysis:" passage: "If the State School Fund lands at the current
  service level, then ...".
- **Use the language of comparing options**, not of asks: "objections on record", not "pushback"; "this option needs
  a three-fifths vote", not "a weaker ask".
- **Write for an intelligent reader who doesn't know the field.** Plain words, the active voice, terms defined in
  the text the first time they appear on a page (the glossary tooltips don't work on phones).

## How we know it's working

Review at each due date: Dec 1, session start, each revenue forecast, and the end of the session. These are for
steering, **not targets**: a measure chased as a target stops measuring anything.

| Measure | What good looks like |
|---|---|
| Questions answered in time | Most `open` questions answered before `needed_by`; `not planned` closures counted separately |
| Decisions covered | Each open decision has its baseline, options and stated positions recorded before its due date |
| Corrections | Few errors found after merge, counted per claim (each one becomes an `escaped-error` issue) |

`python3 tools/check_citations.py --measures` prints the first two. Use is noted when a reader tells us; there's no
counter for it.

## Practices this draws on

| Practice | What we take from it |
|---|---|
| Decision-driven analytics ([De Langhe and Puntoni](https://www.esade.edu/en/articles/leading-decision-driven-data-analytics)) | Start from the decision and work back to the data, not from the data we happen to have |
| Value of information ([explainer, Resources for the Future](https://www.rff.org/publications/explainers/value-of-science-105-three-principles-of-the-value-of-information/)) | Research is worth doing when its answer isn't already settled |
| [Our World in Data's topic and metric criteria](https://ourworldindata.org/choosing-our-topics-and-metrics) | Written selection criteria; measures that are easy for non-experts and hard to misuse |
| Pyramid Principle and SCQA ([Barbara Minto](https://lethain.com/pyramid-principle/)); bottom line up front | Answer first, support underneath |
| Policy brief guidance ([UVM Gund Institute](https://www.uvm.edu/sites/default/files/Gund-Institute-for-Environment/Gund_Guidance_for_Writing_Policy_Briefs_2020.pdf), [Politico Pro template](https://www.politicopro.com/guides-tools/politico-pro-policy-brief-template.pdf)) | If/then implications, written for an intelligent but uninformed reader |
| [PolitiFact promise ratings](https://www.politifact.com/truth-o-meter/promises/biden-promise-tracker) | Rate promises on verifiable outcomes, with interim and final ratings |
| [Education Law Center, Making the Grade](https://edlawcenter.org/research/making-the-grade/) | Comparisons need stated benchmarks; a national report card can only compare states |
| [Goodhart's law](https://en.wikipedia.org/wiki/Goodhart%27s_law) | Measures for review, not targets |

## How the repo supports the research

None of this is research. It keeps the evidence trustworthy, publishes it and helps people use it; a part that
stops doing one of those jobs should go.

- **Site build** (`site-11ty/`, Eleventy, and `website/about.md`): turns `analysis/` and `sources/` into the reader
  pages above, with citations as links, a preview card for every linked person, topic, document and abbreviation,
  and site search.
- **Workflows** (`.github/workflows/`): `fetch-sources` archives queued documents with provenance and OCR,
  `transcribe` writes machine transcripts for media, `check` blocks a merge when citations, derived figures or the
  What's new row are wrong, and `pages` publishes the site.
- **Tools** (`tools/`): stdlib scripts that search and read the archive (`search`, `doc`, `linkify`), fetch it
  (`fetch_sources`, `ocr_pdfs`), check it (`check_citations`, `check_sources`; each tool's tests are in `tools/tests/`) and calculate it
  (`derive_<topic>`, one per topic).
- **Skills** (`.claude/plugins/fund-oregon-schools/`): `fos-research` answers from the archive with citations;
  `fos-work-issue` takes an issue to a reviewed PR, with an independent fact-check and fairness review;
  `fos-lead` turns a lead into vetted, archived sources and drafted issues, with the maintainer.
- **Volunteer setup** (`SETUP.md`, `setup/`): gets a volunteer's own Claude answering from the archive, read only.
- **ADRs** (`adr/`): why the repo is built the way it is, and when to revisit.
- **Runbook** (`RUNBOOK.md`): how to add and refresh sources.
- **CLAUDE.md** and **`.claude/rules/`**: the rules every agent follows: citation formats, keeping sources, derived figures and analysis
  apart, quotes verbatim.
- **What's new** (`analysis/updates.csv`): one reader-facing line per change, marked research, correction or site. The maintainers' history is the PRs
  and git.
