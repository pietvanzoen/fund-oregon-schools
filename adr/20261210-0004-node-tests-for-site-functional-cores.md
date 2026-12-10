# A page script's functional core gets node:test cases; the script itself stays a thin shell

Status: accepted (2026-12-10, PR #389)

## Context
Site code had no tests: the site build covers templates and links. The formula calculator (#358) added real logic to
the browser: the formula at a fixed total, plus input checks, money totals, counts, filtering, sorting and row
markup. The build only checked that current law's weights give back ODE's printed grants, and the maintainer asked
for the calculator's logic to be separated from its DOM updates and tested red/green.

## Decision
Logic with no DOM access lives in its own modules (`src/assets/ssf-formula.js`, `src/assets/calculator-core.js`),
tested with Node's built-in `node:test` in `site-11ty/test/`, against hand-worked fixtures. The page script
(`calculator.js`) only reads the page, calls them and writes the results. `make test` runs the tests, so CI's check
job does too. The build check (`formula-check.js`) keeps the tie to ODE's printed grants on the real data.

## Options weighed
- **node:test, no dependencies (chosen):** ships with Node, which the site build already needs; nothing to install
  or pin, and CI's check job runs it without `npm ci`.
- **Vitest or Jest:** watch mode and nicer output, at the cost of a pinned dev dependency and its updates.
- **Keep checking only in the build:** no new tooling, but a hand-worked case per rule crowds the build, and
  display logic (counts, sort, filter, markup) stays untested.
- **Browser tests (Playwright):** would cover the shell too, but are slow and need a browser in CI.

## Revisit when
A second page script grows logic worth testing (follow the same split), or the shell itself starts breaking in ways
the build can't see.
