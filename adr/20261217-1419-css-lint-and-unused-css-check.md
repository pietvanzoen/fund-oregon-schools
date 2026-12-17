# Site CSS is linted by Biome and checked for unused selectors by PurgeCSS in CI

Status: accepted (2026-12-17, PR #480)

## Context
Nothing checked `site-11ty/src/assets/site.css` (about 640 lines). Reviewers found dead CSS by hand (PR #470), and
on Dec 17 PurgeCSS found 24 unused selectors on main (an old home grid, person and promise lists, notes). The
linters ADR (`20261124-2226-linters-in-ci.md`) covers JS, Python, workflows and HTML only.

## Decision
- **Biome** (already pinned) also lints `src/**/*.css`: unknown properties, duplicates, invalid syntax. Its CSS
  formatter is off, because `site.css` keeps one rule per line, grouped by component. `noDescendingSpecificity`
  (100 hits from that grouping) and `noImportantStyles` (deliberate print and `[hidden]` rules) are off, with the
  why in `biome.jsonc`, which replaces `biome.json` so the config can hold comments.
- **PurgeCSS** (new pinned dev dependency, `site-11ty/unused-css.js`) runs after the build in `pages.yml` and in
  `make site`. It fails on a selector that no built page and no site script uses. Style names a visual's YAML may
  pick are safelisted by pattern. The 24 unused selectors are deleted.

## Options weighed
- **Biome for lint (chosen):** no new dependency. Fewer CSS rules than Stylelint.
- **Stylelint:** the most CSS rules, but a new dependency and config for what Biome already covers.
- **PurgeCSS for dead CSS (chosen):** reads the built pages and scripts, so it sees classes the build and page
  scripts write. It can't see a class built from a variable, hence the safelist.
- **Chrome coverage in a browser test:** exact for one page state, but needs a browser in CI and every state of
  every page.
- **A grep script of our own:** no dependency, but it would reimplement selector parsing.

## Revisit when
The safelist grows past a few patterns, or a deleted selector turns out to have been used.
