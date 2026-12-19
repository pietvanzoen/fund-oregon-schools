# Architecture decision records (ADRs)

Why the archive works the way it does, when there was a real choice: the options weighed, what was picked, and
when to look again. PR descriptions say *what* changed; CLAUDE.md and RUNBOOK say *what to do*; these say *why*,
including choices **not** to do something, so a later session doesn't redo work that was ruled out.

- **Read** the relevant records before changing `tools/`, the workflows, or how `sources/` is stored.
- **Add** one when you weighed options and picked one, especially when you decided not to act. Routine changes
  need no record.
- **Revisiting** a decision: write a new record that supersedes the old one, and add a link to it by file name to
  the old one's status line, e.g. `Superseded by [20261201-0930-new-slug.md](20261201-0930-new-slug.md)`. Don't
  rewrite history.

One file per decision, `YYYYMMDD-HHMM-short-slug.md`, named by the UTC time you create it (`date -u +%Y%m%d-%H%M`),
so two sessions writing records at once can't pick the same name. Refer to a record by its file name, not a number.
Template:

```markdown
# <Decision, stated as what we do>

Status: accepted (YYYY-MM-DD, PR #N)

## Context
Two or three lines: the problem and the facts that shaped the choice.

## Decision
What we do, in a sentence or two.

## Options weighed
- **<Option>**: what it gives, what it costs. (Mark the chosen one.)

## Revisit when
The concrete signal that should reopen this.
```

| Date | Decision |
|---|---|
| [2026-11-21](20261121-1522-ocr-appends-not-replaces.md) | OCR text is added below the page text, not swapped in |
| [2026-11-21](20261121-1523-embedded-attachments-not-extracted.md) | Files embedded in archived PDFs aren't extracted |
| [2026-11-21](20261121-1524-one-derive-script-per-topic.md) | Calculated values live in their own files, one plain derive script per topic |
| [2026-11-21](20261121-1525-fetch-bot-pushes-with-deploy-key.md) | The fetch-sources bot pushes with a deploy key |
| [2026-11-21](20261121-1526-no-test-framework-for-now.md) | Tests are plain asserts in one script, no framework, for now (superseded) |
| [2026-11-21](20261121-1646-whats-new-from-a-csv.md) | What's new is a CSV with a PR column, checked in CI, not built from commits |
| [2026-11-21](20261121-2205-research-organized-around-decisions.md) | Research is organized around decisions, with questions in a CSV (superseded by mechanisms, proposals and bills) |
| [2026-11-22](20261122-1551-vale-in-ci-stdlib-in-tools.md) | Python tools stay stdlib-only; heavier checks run in GitHub Actions |
| [2026-11-22](20261122-1607-house-style.md) | Reader-facing text follows a short house style, checked by a clarity reviewer |
| [2026-11-22](20261122-1635-runs-do-not-split-issues.md) | Runs don't split issues; scope is set when an issue is labelled `next` |
| [2026-11-22](20261122-1718-correcting-append-only-rows.md) | A wrong append-only row is corrected by a new row that names the line it replaces (superseded) |
| [2026-11-22](20261122-2302-analysis-first-in-topic-files.md) | Topic files put the Analysis section first |
| [2026-11-22](20261123-0249-correcting-news-records.md) | A wrong news record is corrected in place, with a dated note |
| [2026-11-23](20261123-1927-vale-review-comments.md) | Vale findings are review comments on the PR, not a separate check run |
| [2026-11-23](20261123-2131-csv-line-endings-via-gitattributes.md) | Our CSVs are stored with LF endings through `.gitattributes`, not a linter |
| [2026-11-23](20261123-2132-blocked-label-for-future-documents.md) | Research waiting for a future document is labelled `blocked`, not started |
| [2026-11-24](20261124-0038-licenses.md) | Analysis is CC BY 4.0, code is MIT, archived sources are excluded |
| [2026-11-24](20261124-0049-site-name-oregon-ed-trail.md) | The site is called Oregon Ed Trail, at oregonedtrail.org |
| [2026-11-24](20261124-0555-topic-summaries-in-front-matter.md) | A topic's plain-language summary lives in its own file's front matter |
| [2026-11-24](20261124-0837-site-built-with-eleventy.md) | The site is built with Eleventy, not MkDocs and Material |
| [2026-11-24](20261124-1751-page-titles-and-descriptions-in-front-matter.md) | Each page's search title and description live in its file's front matter, or are built from its data |
| [2026-11-24](20261124-2151-terms-on-this-page.md) | Pages list the glossary terms they use in the side column; term pages get backlinks |
| [2026-11-24](20261124-1755-agency-email-replies-as-text.md) | Email replies are archived as reply text, and only when nothing else can be cited |
| [2026-11-24](20261124-2210-whats-new-kinds.md) | What's new rows have a kind; site changes stay off the overview |
| [2026-11-24](20261124-2326-glossary-labels-not-linked-in-text.md) | Words the site gives its own meaning are glossary labels, not linked in running text |
| [2026-11-24](20261124-2226-linters-in-ci.md) | Code is linted and the built HTML validated in CI, with pinned tools; no browser checks yet |
| [2026-11-24](20261124-2349-leads-archived-on-their-own-pr.md) | Leads are triaged in a session; their sources merge on their own PR once vetted |
| [2026-11-25](20261125-0411-visuals-as-derived-entities.md) | Charts and diagrams are their own files, checked once and embedded by id |
| [2026-11-25](20261125-1807-youtube-audio-saved-and-transcribed-locally.md) | YouTube recordings are saved and transcribed on the maintainer's Mac |
| [2026-11-25](20261125-1901-search-labels-what-each-hit-is.md) | Search labels each hit of the archive's own files as cited, analysis, derived or summary |
| [2026-11-26](20261126-0046-agent-rules-split-by-area.md) | Agent rules are split by area: a short CLAUDE.md, rule files, and one file per work step |
| [2026-11-26](20261126-1944-tests-per-tool-with-unittest.md) | Every tool has its own test file, run with unittest; derive scripts are tested against hand-worked fixtures |
| [2026-11-26](20261126-2010-makefile-for-common-commands.md) | Common commands live in a Makefile, and CI's check job runs its targets |
| [2026-11-26](20261126-2036-partial-answers-on-open-questions.md) | An open question can link to what's known so far; there's no "partly answered" status (superseded) |
| [2026-11-27](20261127-0051-analysis-subheadings-and-lists.md) | Long Analysis sections get specific subheadings, short paragraphs and lists only for parallel items |
| [2026-11-28](20261128-0005-guides-built-from-topic-summaries.md) | Guides walk through topics in order, built from each topic's summary plus cited joining sentences |
| [2026-11-30](20261130-1813-which-stances-count.md) | A stance counts only if it's on the record, about this mechanism and from an actor with a role in it; each records its venue |
| [2026-12-01](20261201-0646-positions-corrected-in-place.md) | A wrong positions row is corrected in place; git keeps the history |
| [2026-12-01](20261201-2302-bars-in-panels-without-charts-css.md) | Bar charts are drawn with our own CSS, in panels, with styles, stacked parts, a line, notes and annotations filled from rows (superseded) |
| [2026-12-02](20261202-1858-acronym-full-names-get-the-card.md) | An abbreviation's full name gets its glossary card too |
| [2026-12-02](20261202-1905-short-der-chips.md) | Calculation chips say "sum" or "estimate"; "our" is read aloud only |
| [2026-12-02](20261202-1937-analysis-points-to-sources-per-subsection.md) | "Our analysis" cites only our own figures inline and points to its sources once per subsection (superseded) |
| [2026-12-02](20261202-2103-pps-documents-archived-here.md) | PPS documents are archived here like any other source; the PPS archive is a finding aid |
| [2026-12-02](20261202-2144-simpler-bar-charts.md) | Bar charts show one comparison: labels say what each figure is, notes and text version in one collapsed list, no key, panels or annotations |
| [2026-12-02](20261203-0019-topic-urls-under-topics.md) | Topic pages live at /topics/<slug>/; old URLs get the 404 page, no redirects |
| [2026-12-04](20261204-0600-stacked-bar-parts.md) | Stacked bars: neutral part styles, no `ref` when there is no printed total, parts in the text version |
| [2026-12-04](20261204-1509-pie-charts-with-our-own-css.md) | A share of a whole is a two-ring pie drawn with our own CSS, with a labelled list as its key |
| [2026-12-04](20261204-1511-per-bar-column.md) | A bar in a chart may name its own data column, so one wide data row can feed several bars |
| [2026-12-05](20261205-0510-print-stylesheet.md) | Printed pages drop the site's controls, keep chart fills and list their sources as numbered notes |
| [2026-12-05](20261205-0547-worked-example-steps-from-data-rows.md) | A worked example is a steps visual: HTML calculation tables filled from data rows |
| [2026-12-05](20261205-1430-line-charts.md) | A trend over time is a line chart: SVG lines, HTML labels, each line named at its end, gaps for missing figures |
| [2026-12-05](20261205-2215-analysis-cites-sources-inline.md) | "Our analysis" cites its source facts inline again, one icon chip per run |
| [2026-12-05](20261205-2225-short-durable-topic-summaries.md) | Topic summaries are about 35 words on one question, with nothing that dates and no positions; the checker warns past 40 (now fails) |
| [2026-12-05](20261205-2242-guides-write-their-own-step-text.md) | Guides write their own cited step text and link the topic page; three checks catch drift from the topics |
| [2026-12-06](20261206-0048-summary-length-rules-fail-the-check.md) | The checker fails a topic or guide summary that breaks the In short length rules |
| [2026-12-06](20261206-0452-copilot-review-on-code-prs-only.md) | Copilot reviews only PRs that change code, requested by a path-filtered workflow (superseded) |
| [2026-12-06](20261206-0524-watch-feeds-with-an-action-and-a-digest-issue.md) | Watched feeds are read by a daily Action that writes a digest issue; triage is separate |
| [2026-12-06](20261206-0527-watch-digest-triaged-by-an-unattended-weekly-session.md) | The watch digest is triaged by an unattended weekly session that never merges |
| [2026-12-06](20261206-1344-copilot-review-on-topic-pages-too.md) | Copilot also reviews PRs that change topic pages or guides |
| [2026-12-06](20261206-2223-line-chart-event-markers.md) | Line charts may mark up to three events on the x axis |
| [2026-12-09](20261209-0709-nightly-run-for-the-enhancements-queue.md) | The second nightly run works the Enhancements queue, building only issues that leave no open choice |
| [2026-12-09](20261209-1246-tools-pages-for-calculators.md) | Calculators are tool pages at /tools/, with the formula in one module the build checks |
| [2026-12-09](20261209-2137-wider-column-for-tables.md) | The page column is 1320px wide with text lines kept at 46rem; decision and position tables stack on phones |
| [2026-12-10](20261210-0004-node-tests-for-site-functional-cores.md) | A page script's functional core gets node:test cases in site-11ty/test/; the page script stays a thin shell |
| [2026-12-10](20261210-1924-one-icon-per-meaning.md) | One icon per meaning, beside its word; none for stances, ratings or judgements; option kinds and status are text pills |
| [2026-12-10](20261210-2213-link-preview-cards-at-build-time.md) | Every page gets its own link-preview card (kind and title), drawn at build time with Satori and resvg |
| [2026-12-10](20261210-2250-list-pages-grouped-and-jump-links.md) | Topics are grouped by the home page's three questions, the glossary by letter, and long list pages get jump links; sources get a text filter |
| [2026-12-12](20261212-0730-nightly-run-for-the-visuals-queue.md) | A third nightly run works the Visuals queue and skips while one of its PRs is open |
| [2026-12-12](20261212-0739-conditions-visuals.md) | A rule's conditions are a `conditions` visual in HTML, with plain-CSS seat grids and no icons |
| [2026-12-12](20261212-2030-search-query-modes-and-frozen-eval.md) | Search reads queries as typed (AND first, then OR); a frozen eval measures it and gates search PRs |
| [2026-12-12](20261212-2130-site-build-functional-core.md) | The site build is a tested functional core behind one I/O module, `load.js` |
| [2026-12-13](20261213-2330-search-groups-by-document-and-windows-transcripts.md) | Search groups hits by document and indexes transcripts in runs of lines; doc.py opens transcripts |
| [2026-12-13](20261213-2348-overview-and-part-topic-pages.md) | Topic pages are overview pages and part pages (`parent`, two levels); runs extend a page by default and explain each thing once |
| [2026-12-14](20261214-1330-no-semantic-search-yet.md) | Semantic (embedding) search tested on the eval; not adopted until misses show wording gaps |
| [2026-12-14](20261214-2307-mechanisms-proposals-bills-replace-decisions.md) | Mechanisms, proposals and bills replace decisions and options |
| [2026-12-15](20261215-0649-calendar-visuals.md) | Dated steps are a `calendar` visual: lanes of events across months in HTML, a dated list on phones |
| [2026-12-15](20261215-1757-repo-renamed-oregon-ed-trail.md) | The repository is called oregon-ed-trail; the Claude plugin keeps the name fund-oregon-schools |
| [2026-12-15](20261215-1836-glossary-pages-point-to-topics.md) | Glossary pages point readers to the topic pages that explain each term (`topics` column), with whole-sentence snippets |
| [2026-12-16](20261216-1241-glossary-tooltip-every-row.md) | Every glossary row has a tooltip that doesn't repeat its name; `check_citations.py` enforces it |
| [2026-12-16](20261216-2324-sankey-visuals.md) | Money between budget accounts is a sankey (cash flow) diagram drawn with our own SVG; the flow diagram keeps fixed arrows |
| [2026-12-16](20261216-2333-copilot-review-at-most-two-requests.md) | Copilot is asked to review a PR at most twice: the workflow once, an agent once after fixes |
| [2026-12-17](20261217-0619-visuals-reviewer-and-checklist.md) | Visuals get their own reviewer, running a checklist adapted from the Data to Viz caveat cards, on visuals PRs only |
| [2026-12-17](20261217-1406-two-code-reviewers-on-every-code-pr.md) | Every code PR gets two independent code reviewers: the built-in /code-review for bugs and a repo-rules prompt |
| [2026-12-17](20261217-1419-css-lint-and-unused-css-check.md) | Site CSS is linted by Biome and checked for unused selectors by PurgeCSS in CI |
| [2026-12-17](20261217-1425-copilot-asked-once.md) | Copilot is asked to review a PR once, by the workflow; agents never ask (supersedes at most twice) |
| [2026-12-17](20261217-1430-functional-core-for-site-code.md) | Site code names its functional core and imperative shell on each file; Python tools are left out for now |
| [2026-12-17](20261217-1818-line-chart-table-columns.md) | A line chart may list values in its table that it doesn't draw (`table_columns`) |
| [2026-12-18](20261218-0435-type-check-calculator-with-checkjs.md) | The calculator's cores are type-checked with tsc --checkJs, not converted to TypeScript |
| [2026-12-18](20261218-0636-build-written-files.md) | Files that are not pages are written by the build from `ctx.files` (`src/files.11ty.js`), not in `load.js` or by a passthrough copy |
| [2026-12-18](20261218-0650-calculator-column-descriptions-in-the-build.md) | The calculator's column descriptions live in the site build, and the build fails on a column with none |
| [2026-12-18](20261218-1246-olis-calendar-action.md) | Upcoming committee meetings are timeline rows, marked key or minor, written weekly by an Action that opens a PR, with a calendar feed of key rows |
| [2026-12-18](20261218-1704-auto-merge-vetted-source-prs.md) | A vetted sources PR that only adds documents from official hosts is approved and merged by a workflow |
| [2026-12-18](20261218-1844-function-names-and-size-limits.md) | Module-level site functions start with a verb from a fixed list; function size limits only go down |
| [2026-12-19](20261219-0110-timeline-event-types.md) | Timeline rows carry a type chosen for parents (Money, Public meeting, Rules for schools, Statements, Leadership, Districts, Key dates); committee meetings are listed before their agenda, with their own feed |
