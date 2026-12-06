# "Our analysis" cites only our own figures inline and points to its sources once per subsection

Status: accepted (2026-12-02, PR #253). Superseded by [20261205-2215-analysis-cites-sources-inline.md](20261205-2215-analysis-cites-sources-inline.md)

## Context
The 2027-29 budget page's "Our analysis" grew to 27 citation chips in about 700 words, and the text read as
cluttered. The same facts are cited in "What the sources say" below it, and the inline pointers in between
("(see … below)") broke up the sentences.

## Decision
In a topic's `## Analysis`, the only inline citations are `[DER:…]` tags. Each `###` subsection starts with one
muted line, `Sources: [Section ↓](#anchor)`, naming the "What the sources say" subsections it draws on, and every
fact the analysis states has a cited line there. A list item that draws on a different section ends with
`([Section ↓](#anchor))`.

## Options weighed
- **One "Sources" line per subsection (chosen):** no code beyond a CSS class; the prose has no interruptions;
  less precise when a subsection draws on several sections.
- **Footnotes (`markdown-it-footnote`):** clean prose, but a new dependency, a second evidence list at the foot
  of a page that already has one, superscripts that don't say where they go, and every text tool would need to
  handle `[^n]`.
- **A section chip (`[SEE:anchor]`):** names its target next to the claim, but brings back one chip per paragraph.
- **Inline "(see … below)":** plain and specific, but the interruption this replaces.
- **SRC chips in the analysis:** each claim checkable in place, but the clutter this replaces.

## Revisit when
A reviewer or reader can't tell which line below supports a claim, or a subsection needs more than two sections in
its "Sources" line.
