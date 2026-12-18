# The calculator's cores are type-checked with tsc --checkJs, not converted to TypeScript

Status: accepted (2026-12-18, PR for #485)

## Context
The formula calculator's numbers drive every figure on /tools/formula-calculator/. After #484, `ssf-formula.js` has
JSDoc typedefs for the model, each district and each row. Without a checker, a misspelled field (`d.locl`) or a
string passed where a number is expected passes the tests until a fixture happens to cover it.

## Decision
CI runs `npx tsc -p jsconfig.json` in the site job. `typescript` is pinned (7.1.2) as a dev dependency of
`site-11ty/`. `jsconfig.json` checks only the calculator's functional cores (`ssf-formula.js`,
`calculator-results.js`, `calculator-view.js`, `formula-check.js`) with `strict` on (TypeScript 7's default, kept
explicit) and `noImplicitAny` off: a parameter with a JSDoc type is checked, and one without stays `any`. The page
script and the DOM stay out. TypeScript 7 is the native compiler: npm installs one platform binary (about 30 MB)
beside the 5 MB package.

## Options weighed
- **tsc --checkJs on the cores (chosen)**: one dev dependency, a config file and a CI step. It catches misspelled
  fields, missing arguments and wrong types where the code has JSDoc types, and editors show each field's meaning.
- **Full conversion to TypeScript**: ruled out by the maintainer (Dec 17, 2026). It needs an emit step for the
  browser scripts and 62 renamed files for the same checks.
- **`noImplicitAny` on**: 159 errors today, mostly unannotated parameters. Adding JSDoc to every helper would double
  the files' length for little gain over typing the entry points.
- **Checking the page script too**: DOM lookups return `HTMLElement | null`, so it raises null warnings across the
  shell, which holds no logic to check.

## Revisit when
Another page script grows a tested core worth checking (add it to `files`), or the cores' unannotated helpers start
hiding real bugs (turn `noImplicitAny` on for one file at a time).
