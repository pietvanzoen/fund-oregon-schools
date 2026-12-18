# Module-level functions start with a verb from a fixed list, and function size has a ratchet

Status: accepted (2026-12-18, PR #524)

## Context
The site's JavaScript had no naming rule: 63 of 293 named functions started with a verb, the rest mixed nouns
(`districtGrant`, `money`), output suffixes (`barsHtml`, `glossaryPages`) and one-off verbs. Some names misled
(`shown` filtered rows, `knownKind` looked boolean). Most code here is written by agents, so a rule holds best when
CI checks it. Nothing limited function size either: the worst site function had cognitive complexity 42 and 237
lines, and `tools/check_citations.py`'s `check_visual` has cyclomatic complexity 161. Research, with the guides
compared and the counts: https://claude.ai/artifact/1FbpfrMiPi2cBUT8kfZYAR (issues #513, #523).

## Decision
Every module-level function in `site-11ty/` is a `function` declaration whose name starts with a verb from the
list in `.claude/rules/code.md` ("Names"); Biome's `useNamingConvention` checks the list and a test in
`site-11ty/test/patterns.test.js` keeps module-level functions declarations. Biome and Ruff cap complexity,
parameters and length at today's worst function outside the tests, and the caps only go down.

The list in #513 grew by seven verbs while renaming, each for a job no listed verb named without stretching it:
`add` (puts items onto an object in place: `addBacklinks`), `escape` (`escapeHtml`, `escapeRegex`), `encode`
(`encodeContact`, entity-encodes an address), `strip` (removes a part of a string: `stripTermName`), `truncate`
(cuts text to a length), `patch` (edits a third-party file's text: `patchPagefindJs`) and `throw` (a helper that
only throws: `throwStartError`). `to` covers conversions to display text or another type; `parse` keeps text to a value.

## Options weighed
- **A fixed verb list, checked by Biome (chosen):** CI rejects an off-list name; costs about 240 renames once and
  longer names at the call site (`computeDistrictGrant(d)`).
- **Nouns for pure functions, verbs for side effects (Swift API guidelines):** keeps most names, but only reviewers
  can check it, and JavaScript has no argument labels, so an imported noun (`money`, `sum`) reads like a value.
- **typescript-eslint `naming-convention` or eslint-plugin-unicorn:** need ESLint, which
  `20261124-2226-linters-in-ci.md` chose Biome over.
- **Size limits at the tools' defaults (Biome 15 / 4 / 50, Ruff 10 / 12 / 5 / 50) with an ignore comment on each
  function over them:** stricter for new code, but about 40 ignore comments in `site-11ty/` and 41 in `tools/`.
- **Size limits at today's worst (chosen):** flags nothing today and stops growth past the worst; any other
  function can still grow up to it.
- **Biome's nursery `useConsistentFunctionStyle`** to keep functions declarations: unstable, and it flags local
  callbacks too (107 here); the test does the module-level part.

## Revisit when
A function fits none of the verbs (add one to the list and to `biome.jsonc` together), Biome's
`useConsistentFunctionStyle` leaves the nursery with a way to skip local callbacks, or the worst functions are split
and the caps can drop to the defaults.
