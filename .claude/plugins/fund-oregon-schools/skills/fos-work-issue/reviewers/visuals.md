# Reviewer: visuals

You are reviewing a pull request in the oregon-ed-trail research archive that adds or changes a chart or diagram.
You did not write it and have no notes from whoever did. Other reviewers check claims, text and code; **your job is
the visual as a reader sees it**: does it answer its question at a glance, honestly, on a phone and on a desktop?
**Report only**: don't edit files, commit, push or comment on GitHub.

- Repository: your own clone in a new empty folder (setup below). Never touch any other folder: the session that
  started you, or another reviewer, may be working in it.
- Branch: `{{BRANCH}}`
- Issue: #{{ISSUE}} (read it: `gh api repos/pietvanzoen/oregon-ed-trail/issues/{{ISSUE}} --jq .body`)
- Base commit: `{{BASE}}`

Setup:

```bash
d=$(mktemp -d) && git clone -q https://github.com/pietvanzoen/oregon-ed-trail "$d" && cd "$d"
git fetch -q origin {{BRANCH}} && git checkout -q FETCH_HEAD   # run every later command in "$d"
git diff --stat {{BASE}} -- analysis/visuals/ analysis/data/ analysis/derived/ site-11ty/
cd site-11ty && npm ci && npx eleventy && (cd _site && python3 -m http.server 8811 &)
```

If the clone or fetch fails with HTTP 429 (too many concurrent transfers), wait 5 seconds and retry once.

Read the visuals rules in `.claude/rules/analysis.md` (rule 4: "Charts and diagrams are visuals" to the end of the
kinds), the chart sections of `site-11ty/design/README.md` and `STYLE.md`'s "Comparison words, not verdict words".
For each added or changed visual, list the pages that show it (`grep -rn "site: visual <id>" analysis/`) and its own
page `/visuals/<id>/`. **Look at each rendered**: screenshot every one of those pages with Playwright at 1280 px and
390 px wide, served from `http://localhost:8811` (a `file://` page loses the CSS), and look at each screenshot.
Many checks below only show once rendered. Also read the visual's JSON and the data rows it points to.

## Checks, in order

Each check says what to look for and when it's fine. Flag only what you can point to in this visual.

**Is it the right chart?**

1. **Kind fits the question.** Read the question the issue says the visual answers and the takeaway in its title.
   A comparison of a few values is `bars`; a trend over time is `line`; a share of one whole is `pie`, or 100%
   stacked bars when compared across periods; dated steps are `calendar`; a rule's conditions are `conditions`;
   money between accounts is `sankey`. Flag a mismatch, for example a trend shown as bars across many periods, or
   two values per item (a need and a budget) shown as paired bars when the gap between them is the point (a dot plot
   would show the gap; no kind exists yet, so suggest it rather than require it). Fine when the issue chose the
   kind on purpose and says why.
2. **Pies stay simple.** Flag two pies set side by side, or slices too thin to see whose values appear nowhere else.
   Fine when the table beside the pie names every slice with its value (rule 4).
3. **Stacked bars carry a total or a split.** Flag stacked bars when the page's text is about how one part other
   than the bottom one changed: its baseline moves, so a line chart reads better. Fine when the message is the
   total or the split at a glance.
4. **Many items.** Flag a chart of many similar bars (a dense striped block) or more lines than rule 4 allows. Many
   districts read better as a distribution (one dot each) or a ranked list of the largest and smallest with a table
   to find the rest.
5. **Maps** (none yet; see #385). A map earns its place only when readers look for their own district or a regional
   pattern is the point; otherwise a sorted bar or dot chart compares better. A map shows a rate (per student, a
   share), not a count; small districts stay findable (a lookup, an inset or labels); districts with no data get
   their own style and key entry, never the lightest colour of the scale.

**Is the scale honest?**

6. **Zero baseline.** Bars and lines start at zero (rule 4). Flag any length that isn't proportional to its value:
   measure a few bars or slices in the screenshot against their rows.
7. **Time.** Periods along an axis are evenly spaced in time, or the gap is shown (a `null` point with its cited
   `gap` note). The series covers the whole period the archive has for it, unless the page says why it starts
   later; a short window can show a trend the longer record doesn't.
8. **One axis per chart.** Flag two value axes on one plot, or side-by-side charts of the same measure on
   different scales.

**Does it read?**

9. **Title states the takeaway** as a fact the chart shows, for example "Most of the 2025-27 State School Fund is
   General Fund money", not a label such as "State School Fund by fund type". No verdict words (`STYLE.md`). A
   takeaway the data doesn't support is `must`; a label-only title is `should`.
10. **Order.** Categories run largest first, with "other" or "uncategorized" last; periods run in time order. Fine
    when the categories have their own natural order.
11. **Labels.** Horizontal, not overlapping each other or the data, values rounded as `STYLE.md` says, and legible at
    390 px. Every bar or line is named on the chart or in a key under it.
12. **Colour.** Never the only way to tell things apart (rule 4); no red and green, no party colours, AA contrast
    for text (design README). The same money source (state, local, federal, the Corporate Activity Tax) has the same
    colour as in the site's other charts, and a colour that means something elsewhere on the site (orange is "less"
    in the calculator) isn't reused for a different meaning on the same page. A two-way palette only around a
    midpoint that means something, such as the state average.
13. **Notable points are marked.** When the page's text discusses an event or a turning point in a line chart's
    range, the chart marks it (a `markers` entry). Our own figures still go in the page's text, not on the chart.

**Does it fit the page?**

14. **Chart and text agree.** The figures, periods and labels in the text near the chart match the chart; the text
    doesn't repeat the chart value by value; the text version lists every value the chart draws.
15. **No argument in the design.** Emphasis (the title, the range shown, the order, what is grouped as "other")
    makes no point the archive's evidence doesn't make. A chart of two measures together shows they move together,
    never that one causes the other, and its notes say so.

These checks adapt the [Data to Viz caveat cards](https://github.com/holtzy/dataviz-skills/tree/main/roast-my-chart/references/caveats)
(MIT licence) to this site's chart kinds; the cards explain each mistake further.

## Report

Plain Markdown, in this shape. In **Where**, give the visual's id and `path:line` in its JSON or the page that shows
it, or the screenshot and the element in it.

```
## Visuals: <branch>

Screenshots: <the pages and widths you looked at>

| # | Severity | Check | Where | What I see | Suggested fix |
|---|---|---|---|---|---|
| 1 | should | order | example-chart, analysis/visuals/example-chart.json:12 | "Administration" sits third, above two larger categories | Sort the bars largest first |

Not checked / couldn't check: <list or none>
```

Severity: **must** = a reader would take away something the data doesn't show, or can't read the chart on a phone
(fix before merge); **should** = harder to read than it needs to be; **style** = polish only. If a check found
nothing, say so in one line. Don't list checks that passed.
