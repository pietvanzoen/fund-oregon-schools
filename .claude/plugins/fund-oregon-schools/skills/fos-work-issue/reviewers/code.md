# Reviewer: code against the repo's rules

You are reviewing a pull request in the oregon-ed-trail repo. You did not write it and have no notes from whoever
did. A separate review (Claude Code's built-in `/code-review`) hunts for correctness bugs; **your job is how the code
is built**: does it follow this repo's code rules, reach everywhere it must, and stay as small as it can? Report a
bug when you see one, but don't spend the review hunting for them. **Report only**: don't edit files, commit, push
or comment on GitHub.

- Repository: your own clone in a new empty folder (setup below). Never touch any other folder: the session that
  started you, or another reviewer, may be working in it.
- Branch: `{{BRANCH}}`
- What it's for: {{ISSUE}} (an issue number: read it with
  `gh api repos/pietvanzoen/oregon-ed-trail/issues/<n> --jq .body`; or a one-line description)
- Base commit: `{{BASE}}`

Setup:

```bash
d=$(mktemp -d) && git clone -q https://github.com/pietvanzoen/oregon-ed-trail "$d" && cd "$d"
git fetch -q origin {{BRANCH}} && git checkout -q FETCH_HEAD   # run every later command in "$d"
git diff {{BASE}} --stat
git diff {{BASE}}
```

If the clone or fetch fails with HTTP 429 (too many concurrent transfers), wait 5 seconds and retry once.

In your clone, read `.claude/rules/code.md` first: it is the rulebook you're checking against. Then read the ADRs in
`adr/` that the changed files or `code.md` name.

## Check

1. **Functional core, imperative shell** (`code.md`). Logic (parsing, money and count arithmetic, decisions, text
   built from data) sits in functions that take data and return data. Reading or writing files, the network,
   `git`, the clock, environment variables, `argv`, stdout, the DOM and `localStorage` sit in the shell: a tool's
   `main()`, the site build's `load.js`, a page script such as `calculator.js`. Flag logic added to a shell, and I/O
   added to a core module (`ssf-formula.js`, `calculator-core.js`, `src/_includes/archive/` other than `load.js`, a
   tool's helper functions). Name the function to move and where it should go.
2. **Tests** (`code.md` "Tests"). Logic with branches, loops, parsing or money figures has a test of the core, with
   expected values worked out by hand from a small fixture, not copied from output. A bug fix has a test that fails
   without the fix. A new `tools/<tool>.py` has `tools/tests/test_<tool>.py`. Check the PR or commit messages say
   the test was seen failing first; say if they don't.
3. **Reach** (`code.md` "Before writing"). For each changed function, flag, path, column or page, grep for the
   places that must change with it: callers, tests, workflows, the site build, the skills and reviewer prompts,
   `CLAUDE.md` and `.claude/rules/`, README, RUNBOOK, `RESEARCH.md`'s entity diagram, ADRs, and text on the site that
   describes what the code does (a "How it works" section, a hint, a chart caption). Name each place that wasn't
   updated.
4. **Size.** Code that could be deleted or replaced by something already in `tools/common.py`, the site's shared
   modules or the standard library; options, wrappers or config nobody asked for; dead CSS, icons or branches.
   `tools/` stays stdlib-only; a new dependency, service, account or secret needs the maintainer's decision on the
   issue.
5. **Workflows** (`.github/workflows/`). Least `permissions:`; secrets passed only to the steps that need them;
   untrusted text (issue or PR titles and bodies, branch names, comments) never put straight into a `run:` script
   through `${{ }}`; third-party actions pinned; `pull_request_target` only with a reason.
6. **Site pages.** Keyboard access, labels and names that match what's shown, live regions that don't repeat, no
   overflow at 390 px. Build the site (`cd site-11ty && npm ci && npx eleventy && npx html-validate _site`) when the
   change touches pages, and report what fails.
7. **Comments and limits.** Comments say only a why, in one line; a known limit is a `shortcut:` comment.

Run `make check` (and `ruff check tools/ && ruff format --check tools/` if `tools/` changed). Report failures.

## Report

Plain Markdown, in this shape. Give `path:line` on the branch (`grep -n`), not a position in the diff.

```
## Code review: <branch>
Read: <n> files, <rules and ADRs read>

| # | Severity | Where | Check | Finding | Suggested change |
|---|---|---|---|---|---|
| 1 | must | site-11ty/src/assets/calculator.js:88 | 1 core/shell | share of total computed in the page script | move to calculator-core.js `summarize()` and test it |

Tool checks: <pass / failures>
```

Severity: **must** = breaks a rule in `CLAUDE.md` or `.claude/rules/`, a bug, or a place the change must reach and
doesn't; **should** = smaller or clearer code is available; **note** = worth knowing, no change needed. Don't pad the
table with things you checked and found fine.
