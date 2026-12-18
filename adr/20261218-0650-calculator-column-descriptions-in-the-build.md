# The calculator's column descriptions live in the site build, and the build fails on a gap

Status: accepted (2026-12-18, PR #509 part 2)

## Context
The method page for the formula calculator lists every column of the three data files and the calculation's CSV, so a
reader can follow the steps in a spreadsheet. The descriptions need a home, and a column added later must not go
undescribed.

## Decision
The descriptions are a JavaScript object in `site-11ty/src/_includes/archive/pages/calculator-columns.js`. The build
compares them with each file's header (`columnProblems` in `calculator-method.js`) and fails on a header with no
description or a description with no header.

## Options weighed
- **A JavaScript object beside the page builder (chosen)**: no new file type, tested like the rest of the build, and the
  calculation's CSV columns sit next to the code that writes them. Costs: a maintainer edits JavaScript to reword one.
- **`analysis/data/columns.csv`**: easy to edit, but that folder holds only values copied from sources, and
  `tools/check_citations.py` requires a `source` column and a source on every row. A description is not a sourced fact.
- **Descriptions in the CSV's own header row or a second file next to each CSV**: changes the files the calculator and
  the checker read, and the department-derived files are written by `tools/parse_*.py`.

## Revisit when
Staff outside the repo want to edit descriptions without touching code, or another tool needs the same list.
