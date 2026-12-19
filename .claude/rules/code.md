---
paths:
  - "tools/**"
  - "site-11ty/**"
  - ".github/**"
  - "Makefile"
  - "ruff.toml"
  - ".gitattributes"
  - "setup/**"
---
# Rules for code: `tools/`, workflows, site build (moved from CLAUDE.md)

## Writing code (tools/, workflows, site build)
Least new code that fully does the job; adapted from the ponytail rules
(github.com/DietrichGebert/ponytail). Lazy about the solution, never about the scope.

- **Before writing:** read the affected code and list everywhere the change must reach: callers, tests, the
  workflows, the site build (`site-11ty/`, mainly `src/_includes/archive/`), the skills (each `SKILL.md` and fos-work-issue's `steps/`), the reviewer prompts, CLAUDE.md and
  `.claude/rules/`, the nightly scheduled tasks' prompts (they call `tools/next_issue.py`; tell the maintainer), README, RUNBOOK,
  the entity diagram in `RESEARCH.md` ("The model": a new file type or relationship), and any record in `adr/`
  that the change touches or reverses.
- **Pick the first option that fully works, in this order:** skip it (say so in one line); reuse what's in
  `tools/` (`common.py`, `check_citations.py`, the existing patterns); the Python standard library; a one-liner a
  reader gets at a glance; otherwise the minimum code. Tools in `tools/` stay stdlib-only (heavier jobs run only in GitHub Actions with pinned versions, like OCR,
  transcripts, the site build, the linters and the Vale style check; `adr/20261122-1551-vale-in-ci-stdlib-in-tools.md`): no new dependencies.
  Standard-library modules are fine, `unittest` included.
- **No unrequested extras:** no abstractions, wrappers, options, config or "for later" code. Deleting beats adding.
  Prefer extending an existing script over a new one.
- **Functional core, imperative shell (site code, `site-11ty/`):** new or changed logic (parsing, money and count
  arithmetic, decisions, text built from data) goes in functions that take data and return data. What touches the
  outside world (files, `git`, the clock, environment variables, the DOM, `localStorage`) goes in a thin shell that
  reads, calls the core and writes: the build's `load.js`, or a page script such as `masthead.js`. Tests target the
  core. Python in `tools/` is left out for now. Why: `adr/20261217-1430-functional-core-for-site-code.md`.
  - **The test:** could this function run with no files, network, environment, page or clock? Then it's core. The
    shell passes in what the core would otherwise fetch: today's date, a file's text, a setting.
  - **Every site file of runtime code says which it is** on its first line (tests and config files are exempt):
    `pattern: functional core`, `imperative shell`, `core + shell` (one file, pure functions plus a shell that
    holds no logic) or `mixed (needs refactoring): <the functions that mix>`. A new file is never `mixed`. Change a
    file's logic and its label moves toward core: split the function you touch. `site-11ty/test/patterns.test.js`
    checks the labels and that a file marked `functional core` uses no I/O.
  - **Excuses that don't hold:** "it's only one file read" (pass the text in); "the date is needed" (pass the
    date in); "it's simpler in one function" (it's harder to test, so the test gets skipped); "I'll split it
    later" (split the part you touched now); "it's only a sum in the page script" (the sum is logic; move it to
    the core and test it).
- **Names (site code, `site-11ty/`):** a module-level function is a `function` declaration (not `const x = () =>`)
  whose name starts with a verb from this list, then a capital letter or nothing:

  | Verb | For |
  |---|---|
  | `compute`, `count` | a derived number (`computeDistrictGrant`, `countSped`) |
  | `format`, `to` | a value as display text, or another type (`formatMoney`, `toSlug`) |
  | `parse` | text to a value |
  | `build` | a data structure, page list or layout (`buildGlossaryPages`, `buildSankeyLayout`) |
  | `render` | an HTML or SVG string (`renderBars`, `renderSwarm`) |
  | `is`, `has`, `can` | a boolean (`isMatch`) |
  | `get`, `find`, `filter`, `sort` | a lookup or a selection (`getRow`, `findBrokenLinks`) |
  | `check` | a validation that throws or reports (`checkFormula`) |
  | `read`, `load`, `write` | files and the network (`readCsv`) |
  | `set`, `show`, `hide`, `update`, `draw`, `add` | changing the page or an object in place (`setTone`, `addBacklinks`) |
  | `escape`, `encode`, `strip`, `truncate`, `patch`, `throw` | what the verb says (`escapeHtml`) |

  A function that fits none: add a verb here and to the regex in `site-11ty/biome.jsonc` in the same PR, and say
  why. Biome checks the list (`useNamingConvention`); `test/patterns.test.js` fails on a module-level arrow
  function. Local callbacks and helpers are free. One-letter names only in a callback or loop body of a few lines
  (Google JS style: a scope of 10 lines or fewer), never `l`, `O` or `I`, never at module level (`$` and `h`, the
  DOM-lookup and hyperscript shorthands, are the exceptions). Abbreviations only for glossary terms (`admw`,
  `ssf`, `gpg`, `sped`). Python in `tools/` follows PEP 8. Why: `adr/20261218-1844-function-names-and-size-limits.md`.
- **Function size:** Biome (`site-11ty/biome.jsonc`) and Ruff (`ruff.toml`) cap complexity, parameters and length at
  today's worst function (tests are exempt). Never raise a cap; when you split the function at a cap, lower it to the next worst. New
  code aims for the tools' defaults (cognitive complexity 15, 4 parameters, 50 lines); more than 4 parameters means
  one options object, as `filterVisibleRows(rows, { query, key, dir })` takes.
- **Comments** say only the why the code can't show, in one line.
- **Bugs:** grep all callers first, then fix the cause in shared code.
- **Keep** validation and error handling when moving or merging code.
- **Tests:** every `tools/<tool>.py` has a `tools/tests/test_<tool>.py` (`unittest`, plain `assert`s in test
  methods, shared setup in `tools/tests/helpers.py`); `test_every_tool_has_a_test.py` fails otherwise. Run them with
  `make test` (CI runs `make check`). A change with branches, loops, parsing or money figures
  gets a test case; trivial changes don't. Write that test first (red, green): run it and see it fail for the
  expected reason (an assertion on the missing behaviour, not an import or syntax error), then write the code until it
  passes, and say in the PR that you saw it fail. A bug fix gets a test that fails without the fix. Expected values are
  worked out by hand from a small fake fixture, never copied from the code's output (a copied value only confirms
  what the code does now). Tools that shell out to programs available only in GitHub Actions (`ocr_pdfs.py`,
  `save_youtube.py`) test their pure helpers; the main flow stays untested. Derive scripts (`tools/derive_*.py`)
  are tested against inline fixtures with hand-worked values, plus invariants (a bound, a total) for rows too
  costly to work out by hand; each new row gets a value or an invariant. CI's rerun of the scripts on the real data
  stays the regression check. Site code (`site-11ty/`) is tested where it's a functional core: a page script's logic with no DOM access
  (`src/assets/ssf-formula.js`, `src/assets/calculator-results.js`, `src/assets/calculator-view.js`, `src/assets/calculator-csv.js`; adding a weight: `site-11ty/README.md`, "Changing the formula calculator") and the build's modules in `src/_includes/archive/`
  get `node:test` cases in `site-11ty/test/` (no test dependencies; `make test` runs them, after `npm ci` in
  `site-11ty/` since the build's modules import the site's). A page script stays a thin
  shell that reads and writes the page (`adr/20261210-0004-node-tests-for-site-functional-cores.md`). The build's
  shell is `load.js`, the only build module that reads files, runs `git` or reads the clock (`eleventy.config.js` reads the built site and runs the pure checks in `src/_includes/site-checks.js`); the build's modules are tested
  (`adr/20261212-2130-site-build-functional-core.md`). The rest of the site is covered by CI's site build (`cd site-11ty && npm ci &&
  npx eleventy`), failing on a broken internal link, a link to a `#section` the page has no id for, a calculator CSV or data column with no description (or a description with no column; `calculator-columns.js`), an unknown `[[id]]` or an indexable page with no meta
  description or with a title or description another page uses. Why: `adr/20261126-1944-tests-per-tool-with-unittest.md`.
- **Linters (CI, blocking):** Ruff checks and formats `tools/` (`ruff.toml`), Biome lints and formats `site-11ty/`
  JS and lints its CSS (`site-11ty/biome.jsonc`), `site-11ty/unused-css.js` (PurgeCSS) fails on a selector no built
  page or site script uses, actionlint checks the workflows, html-validate checks the built pages' markup and
  accessibility (`site-11ty/.htmlvalidate.mjs`), and `tsc -p jsconfig.json` type-checks the calculator's cores from their
  JSDoc types (`adr/20261218-0435-type-check-calculator-with-checkjs.md`). Fix the code, not the rule; turn a rule off only with a one-line
  why in its config. Why: `adr/20261124-2226-linters-in-ci.md`, `adr/20261217-1419-css-lint-and-unused-css-check.md`.
- **Known limits** go in a comment: `shortcut: <the limit>, <when to upgrade>`.
- **Review:** a PR that changes code gets the two independent code reviewers before it opens (CLAUDE.md rule 14;
  how: `fos-work-enhancement` step 5).
- **Never cut:** the rules in CLAUDE.md and `.claude/rules/` about `sources/` (keep originals, provenance), citation and quote checks,
  secrets and access handling, accessibility of the site, or anything the maintainer asked for.
- **PR description ends with** one or two lines: what was skipped or left unchecked, and any risk to know about.

## Key files
- `.gitattributes` — our CSVs (`analysis/**/*.csv`, `sources/_*.csv`) are stored with LF endings; archived files
  aren't touched (`adr/20261123-2131-csv-line-endings-via-gitattributes.md`)
- `adr/YYYYMMDD-HHMM-<slug>.md` — architecture decision records, named by the UTC time they're created: context,
  decision, options weighed, when to revisit
- Tools: `tools/search.py` (scored by `tools/eval_search.py` on the frozen sets in `tools/tests/search_eval/`;
  `tools/search_misses.py` collects the misses research PRs report), `tools/doc.py`, `tools/linkify.py`, `tools/check_citations.py`, `tools/check_sources.py`, `tools/source_pr_gate.py` (which sources PRs merge without the maintainer), `tools/fetch_sources.py`, `tools/ocr_pdfs.py`, `tools/save_youtube.py`, `tools/next_issue.py`, `tools/watch_sources.py` (with `watch/`: the feeds and the seen-list), `tools/olis_calendar.py` (timeline rows for upcoming committee meetings, run weekly by the `olis-calendar` Action), `tools/hearing_prompt.py` (spelling hints for hearing transcripts), `tools/parse_ssf_districts.py` (the formula calculator's district data from ODE's estimate pages and ADMw breakouts), `tools/parse_district_ids.py` (each district's NCES number and Census boundary, for a map), `tools/derive_<topic>.py`,
  `tools/tests/` (one `test_<tool>.py` per tool, `helpers.py`)
- `Makefile` — the common commands (`make` lists them); CI's check job runs `make citations sources test derive-check`.
  Why: `adr/20261126-2010-makefile-for-common-commands.md`
- Site: `site-11ty/` builds oregonedtrail.org with Eleventy (`make serve`);
  every page but About (`website/about.md`) is generated from `analysis/` and `sources/` by `src/_includes/archive/` (entry: `src/_data/archive.js`; module map in `site-11ty/README.md`),
  guides included (`/guides/`, `adr/20261128-0005-guides-built-from-topic-summaries.md`).
  Why Eleventy: `adr/20261124-0837-site-built-with-eleventy.md`
- Citation chips (`Page.render`, `card.js`): each chip is only its icon, named by `aria-label`. A run of back-to-back
  tags becomes one chip; with several sources it's a button with a count (the stack icon when the kinds differ) whose card lists each source (pages of one
  document share an entry, our figures start "Sum:" or "Estimate:"). The source text keeps one tag per page. Punctuation right after a chip is wrapped with it (`.cite-w`, no wrap), so a
  comma never starts a line. `.cite-num` (print note numbers) shows only in print.
