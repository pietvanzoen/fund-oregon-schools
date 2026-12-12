# The site build is a tested functional core behind one I/O module

Status: accepted (2026-12-12, PR #434)

## Context
`site-11ty/src/_data/archive.js` had grown to 2,679 lines: file reads, `git log` calls, the clock and every page's
markup in one module, with no tests. Only the site build checked it, so a change to a renderer or to citation chips
could only be checked by reading built pages. Page scripts already split pure logic from the page and test it with
`node:test` (`adr/20261210-0004-node-tests-for-site-functional-cores.md`). Issue #433 holds the plan.

## Decision
The build is split into modules under `site-11ty/src/_includes/archive/` (outside `_data/`, where every `.js` file
would become a global data key). One shell module, `load.js`, does every file read, the `git log` for "Last updated"
dates and reads the clock; everything else is functions of the data it returns. `_data/archive.js` stays the only
data file and keeps its export (`{ pages, nav, home }`), so the templates don't change. The core gets `node:test`
cases in `site-11ty/test/` like the page scripts, against hand-worked fixtures; local mutation inside the build
(filling entities, pushing pages, backlinks) stays. The split lands as pure moves first, checked by an unchanged
`_site/` (two builds of one commit are byte-identical), and behaviour changes last. Because the build's tests import
the site's pinned dependencies (Markdown, CSV, front matter), CI's check job now runs `npm ci` before `make test`.

## Options weighed
- **Functional core, imperative shell, tested with node:test (chosen):** the build's logic becomes testable without
  the real archive, and I/O sits in one place, at the cost of passing data through function arguments.
- **Split into modules, no tests:** smaller files, but the build stays the only check and modules keep reading files
  at import time.
- **Keep one file:** no work, but every change means reading a 2,700-line module, and nothing below the full build
  can be tested.
- **Snapshot tests of built pages:** cheap to write, but a snapshot copies the code's output instead of checking a
  hand-worked value, which the test rules rule out.

## Revisit when
A module needs I/O that doesn't fit `load.js`, or the tests start costing more to keep up than the bugs they catch.
