# The website (oregonedtrail.org)

Eleventy builds every page from the archive's own files: `analysis/` and `sources/`, plus the hand-written About page
in `website/about.md`. Nothing here repeats the research. Why Eleventy: `adr/20261124-0837-site-built-with-eleventy.md`.

    cd site-11ty && npm ci && npx eleventy --serve      # http://localhost:8080
    PREVIEW=1 npx eleventy                              # relative links, for hosting from any folder

- `src/_data/archive.js` is the only data file; it runs `build(load())` from `src/_includes/archive/`, which turns the files into pages: citation pills, "Our analysis" boxes (the files' "Analysis:"
  marker), backticked file references as links, first-mention links to people and dotted links from glossary terms to their pages, backlinks,
  generated person pages (a stub for everyone in `people.csv` without a profile, with each person's positions and proposals from the
  model CSVs), the list pages (numbers, quotes, timeline, sources, What's new, glossary) and `noindex` stubs for the retired
  `/decisions/`, `/questions/` and `/promises/`.
- `src/_includes/archive/` holds the build's modules (outside `_data/`, where every `.js` file becomes a data key):
  `load.js` is the only module that reads files, runs `git` (one `git log` for every "Last updated" date) or reads
  the clock; `data.js` (`buildIndex`) indexes what it returns (and `parseGitLog`/`findNewestDate` turn its git log into dates) and `entities.js` (`buildRegistry`) builds the entities from that, so every other module is a function of the one `ctx` they make (`build(archive)` in `build.js`); `format.js` formats dates and numbers (one `formatAmount` for money) and holds `TAG_RE` and `escapeRegex`, `entities.js` also holds `LINKS`, the files with a page of their own, `cite.js` builds citation cards, `timeline.js` reads `timeline.md`'s rows (key or minor, typed) and builds the calendar feeds `/timeline.ics` and `/meetings.ics`, `visuals/` draws each kind
  of visual (`visuals/layout.js` places the marks and labels as toPlainText numbers; the renderers turn them into markup), `page.js` is the `Page` class and its Markdown rendering, `pages/*.js` build each kind of page,
  `finish.js` adds backlinks, side boxes and "Last updated", and `build.js` runs them in order. A page builder that needs a file that isn't a page (the calculator's CSV, the timeline's `/timeline.ics` and `/meetings.ics`) pushes `{ path, text }` onto `ctx.files` (set up in `data.js`, passed on by `build.js`), and `src/files.11ty.js` writes each one (`adr/20261218-0636-build-written-files.md`).
  `src/assets/html.js` holds the HTML escaping and table wrappers, which page scripts import too (`search.js` and
  `calculator.js` load as modules). The page scripts that hold logic load as modules and are thin shells over tested cores: `card.js` over `card-core.js`, `search.js` over `search-core.js` (which also holds the search kinds the build uses) and `list-filter.js` and `quotes.js` over `list-core.js`, each tested in `test/<core>.test.js`, and `calculator.js` over `calculator-results.js`, `calculator-view.js` (tested in `test/calculator-core.test.js`) and `calculator-csv.js` (the calculation's CSV, tested in `test/calculator-csv.test.js`). `jsconfig.json` type-checks the calculator's cores from their JSDoc types
  (`npx tsc -p jsconfig.json`, run in CI). `src/_includes/site.js` holds the site's addresses and tagline. They are a tested functional core behind
  `load.js` (`test/archive-*.test.js`, `adr/20261212-2130-site-build-functional-core.md`).
- `test/build-smoke.test.js` builds the real archive and names every page builder or visual that throws and every
  page without a description; `make test` runs it (after `npm ci`).
- `src/_includes/layout.js` is the frame of every page: masthead, search panel, footer, preview card, page metadata (title and description from a file's front matter, or set or built in `src/_includes/archive/`)
  and Umami analytics. `src/*.11ty.js` are the templates; `src/assets/` the CSS and scripts.
- The build fails on a broken internal link, a link to a `#section` its page doesn't have (`findBrokenAnchors`), an unknown `[[id]]` or an indexable page with no meta description or with a title or description another page uses (`eleventy.config.js` reads the built pages and runs the checks in `src/_includes/site-checks.js`), then Pagefind indexes
  topic, person and glossary pages for search.
- Calculators are at `/tools/<slug>/` (`adr/20261209-1246-tools-pages-for-calculators.md`): the formula calculator's
  math is `src/assets/ssf-formula.js`, which its page script `calculator.js` and the build check
  `src/_includes/formula-check.js` both import, so the build fails if it stops giving back ODE's printed grants, General Purpose Grants, ADMw and transportation
  total, or a model number is missing (`test/formula-check.test.js`; golden cases in `test/golden-cases.test.js`).
  What the page shows comes from `src/assets/calculator-results.js` (input checks, and totals, groups and the chart's
  layout from `computeResults()`'s results, and `computeWeightEffects()`, each weight raised by 0.1 for the "which weight moves the most money" table on the calculator and the method page: data in, data out) and `src/assets/calculator-view.js` (text and HTML from
  those, and the table's filter, sort and columns); `calculator.js`
  only reads and writes the page. Both modules have `node:test` cases in `test/` (`make test`,
  `adr/20261210-0004-node-tests-for-site-functional-cores.md`). The method page
  (`/tools/formula-calculator/method/`) is built in `src/_includes/archive/pages/calculator-method.js` (its text, the
  Changes list from `analysis/updates.csv` and the check that every column of the data files and the CSV has a
  description) from the descriptions in `calculator-columns.js`
  (`adr/20261218-0650-calculator-column-descriptions-in-the-build.md`).

- Topic pages are at `/topics/<slug>/`. The old root URLs (`/<slug>/`) aren't redirected; they get the 404 page, which links to the topic list.
- `.github/workflows/pages.yml` runs the build on every PR and deploys `_site/` to GitHub Pages from `main`.
- The design spec is `design/README.md` (direction C, #155); it links to the commit that holds the mockups.
- CI also runs Biome on the JS and CSS (`npx biome check --write` fixes most of it locally), html-validate on `_site/`
  (`npx html-validate _site` after a build) and `node unused-css.js` after a build, which fails on a selector in
  `site.css` that no page or script uses. Why: `adr/20261124-2226-linters-in-ci.md`,
  `adr/20261217-1419-css-lint-and-unused-css-check.md`.
- Pinned: `@11ty/eleventy`, `@11ty/gray-matter`, `@biomejs/biome`, `csv-parse`, `html-validate`,
  `markdown-it`, `pagefind` and `purgecss` (`package.json`).

## Changing the formula calculator

Run `node --test test/calculator-keys.test.js` first; it names every place a weight (a key of `KEYS`) hasn't reached yet.
There are two kinds of new weight:

1. **One the law already has and the department's ADMw breakout prints, but the page doesn't edit**: post-graduate
   scholars at −0.25, or poverty split from foster care and neglected and delinquent. The data exists; the work is plumbing.
   Post-graduate scholars are a fixed term today (`POSTGRAD` in `ssf-formula.js`, added outside `KEYS` in
   `formula-check.js` and `computeAdmwFromCounts`): making them editable means moving them into `KEYS` and removing that term,
   or they are counted twice.
2. **A new category a bill proposes**, such as a count the department doesn't print. Open a research issue for the
   data first (sources, maybe a records request: `RESEARCH.md`, `RUNBOOK.md`), and do the plumbing last.

Where a key `k` must reach, in order:

1. `tools/parse_ssf_districts.py`: the data columns (`CATEGORIES`), then rerun it to rewrite the data file; a weight's own value goes in `ssf_statewide_2026-27.csv`.
2. `src/_includes/archive/pages/tools.js`: `buildFormulaModel` (`counts()` and `weights`), and `FIELDS` for the page's weight box.
3. `src/assets/ssf-formula.js`: `KEYS` (everything else in the math reads it).
4. `src/assets/calculator-view.js`: `LABELS` (the name in chips, the students table and the box).
5. `src/_includes/archive/pages/calculator-columns.js`: `BY`, `GROUP` and `COUNTED`, the CSV's column descriptions.
6. `src/assets/calculator-csv.js`: `SHORT` if the file name needs a short form; the columns come from `KEYS`.
7. `src/assets/calculator-results.js`: `getWeightBounds` if the weight's range isn't 0 to 3 (a negative weight needs a
   negative lower bound); the page's boxes and `readWeights` take their range from it.

The test can't check these: the method page's step text (`calculator-method.js`), the worked example's and students
table's wording, the golden fixtures in `test/fixtures/golden/` (a frozen copy of the data; re-freeze it and its
cases together), a changed-weight case for it in `formula-check.js`'s invariant checks, a row in `analysis/updates.csv` and an ADR if the change rests on a reading of the law. Why the
calculator is built this way, and the checks it runs: `adr/20261209-1246-tools-pages-for-calculators.md`,
`adr/20261218-0435-type-check-calculator-with-checkjs.md`, `adr/20261218-0636-build-written-files.md`,
`adr/20261218-0650-calculator-column-descriptions-in-the-build.md` and the method page.
