# Files that aren't pages are written by the build from `ctx.files`

Status: accepted (2026-12-18, PR #509)

## Context
The formula calculator links a current-law CSV that must work without JavaScript, so it has to exist in `_site/`.
The build's modules are pure functions of `ctx`; only `load.js` reads files, runs `git` or reads the clock
(`adr/20261212-2130-site-build-functional-core.md`). The CSV is made from the same data the calculator page uses.

## Decision
A page builder pushes `{ path, text }` onto `ctx.files`, which `data.js` starts empty and `build.js` passes on, and
`src/files.11ty.js` writes one output file per entry (Eleventy pagination over `archive.files`).

## Options weighed
- **`ctx.files` and `src/files.11ty.js` (chosen)**: the builder stays pure and tested; the output is data, and the one template that writes it is small.
- **Write the file in `load.js`**: works, but `load.js` runs before the pages exist and would need the calculator's model and CSV code, mixing the build's one shell with its logic.
- **Passthrough copy of a committed file**: a second copy of data in `analysis/` that could drift from the model, and a step to regenerate it.

## Revisit when
Several kinds of generated files appear (more CSVs, JSON feeds) and need their own types, headers or checks.
