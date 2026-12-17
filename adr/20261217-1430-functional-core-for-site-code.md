# Site code names its functional core and imperative shell; Python tools are left out for now

Status: accepted (2026-12-17, PR #480)

## Context
The site already splits logic from I/O: page scripts over tested cores
(`20261210-0004-node-tests-for-site-functional-cores.md`) and the build behind `load.js`
(`20261212-2130-site-build-functional-core.md`). The new code reviewer
(`20261217-1406-two-code-reviewers-on-every-code-pr.md`) needs a rule it can check. A first version of this PR
applied the rule and file labels to `tools/` too: 18 of 27 tools came out mixed, including every derive script.
The maintainer asked to leave Python out for now.

## Decision
`code.md` states the rule for site code. Every site file of runtime code names its pattern on its first line
(functional core, imperative shell, core + shell, or mixed with the functions that mix), and
`site-11ty/test/patterns.test.js` checks the labels and that a file marked functional core uses no I/O. On Dec 17, 6
of 50 site files were labelled mixed: `eleventy.config.js`, `og.11ty.js` and four page scripts. The labelling idea,
the one-question test and the list of excuses come from the ed3dai `howto-functional-vs-imperative` skill and the
import check from athola's `architecture-paradigm-functional-core` skill; the wording here is our own.

## Options weighed
- **Site code only, for now (chosen):** the rule and labels sit where the code already follows them and tests run
  in `node:test`. Tools keep logic that can only be tested through files.
- **All code, tools included:** one rule everywhere, but 18 tools labelled mixed with no plan to split them yet.
- **A label on every site file (chosen):** the reviewer reads one line, and the mixed files are a visible to-do
  list; costs a line per file and a label to keep true.
- **No labels, reviewer infers:** nothing to keep up, but a mixed file looks the same as a clean one.

## Revisit when
A tool change needs a test that the tool's file reads make hard, or the maintainer asks to bring `tools/` in.
