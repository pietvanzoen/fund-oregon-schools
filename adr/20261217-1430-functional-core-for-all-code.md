# Functional core, imperative shell for all code, not only the site

Status: accepted (2026-12-17, PR #480)

## Context
The site already splits logic from I/O: page scripts over tested cores
(`20261210-0004-node-tests-for-site-functional-cores.md`) and the build behind `load.js`
(`20261212-2130-site-build-functional-core.md`). `tools/` had no such rule. Some tools follow it
(`next_issue.py`: small I/O helpers and a `main()` around pure checks); `check_citations.py` mixes file reads into
its checks. The new code reviewer (`20261217-1406-two-code-reviewers-on-every-code-pr.md`) needs one rule to check.

## Decision
`code.md` states the rule for all code. New or changed logic goes in functions that take data and return data,
and I/O goes in a thin shell. Older code moves only when a change touches that logic. Every file names its pattern
on its first line (functional core, imperative shell, core + shell, or mixed with the functions that mix), and
tests check the labels and that a site file marked functional core uses no I/O. On Dec 17, 25 files were labelled
mixed: the derive scripts, the larger tools, `eleventy.config.js`, `og.11ty.js` and four page scripts. The labelling idea, the
one-question test and the list of excuses come from the ed3dai `howto-functional-vs-imperative` skill and the import
check from athola's `architecture-paradigm-functional-core` skill; the wording here is our own.

## Options weighed
- **One rule for all code, applied to new and changed logic (chosen):** tests reach the logic without fixtures on
  disk, and the reviewer has one rule. Costs passing data through arguments.
- **Refactor existing tools now:** consistent at once, but a large change with no bug to fix.
- **Keep the rule site-only:** no work, but tools keep logic that can only be tested through files.
- **A label on every file (chosen):** the reviewer reads one line, and the mixed files are a visible to-do list;
  costs a line in each of 77 files and a label to keep true.
- **No labels, reviewer infers:** nothing to keep up, but a mixed file looks the same as a clean one.

## Revisit when
A tool needs I/O in the middle of its logic that a shell can't supply up front.
