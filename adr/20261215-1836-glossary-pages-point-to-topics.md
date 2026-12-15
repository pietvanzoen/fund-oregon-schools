# Glossary pages point readers to the topic pages that explain each term

Status: accepted (2026-12-15, PR pending)

## Context
In Search Console (Nov. 23 to Dec. 12, 2026), most of the site's impressions went to glossary pages, often at
positions 1 or 2, with no clicks. Search makes them landing pages, but a term's page showed only its definition and an
alphabetical list of every page that mentions it. Its search snippet was the definition cut off at 160 characters,
mid-sentence for 101 of 124 terms.

## Decision
`analysis/glossary.csv` gets an optional `topics` column: the topic pages that explain the term, `;`-separated, main
one first. `check_citations.py` and the build reject a name that isn't a topic. A term's page shows a Read more box
under the definition (the main topic with its description, the others, and the first guide) and groups its related
pages by kind, topics first. Its snippet is "<name>: " followed by the tooltip, else the definition's whole first
sentences, up to 160 characters (STYLE.md).

## Options weighed
- **A curated `topics` column, filled in once by counting mentions and then checked by hand (chosen)**: the count gets
  most terms right, and the column fixes the ones it gets wrong. It costs one cell for each new term, and an empty cell
  is fine.
- **Pick the topic at build time by counting mentions**: needs no upkeep, but some picks are wrong. ADMw would point
  to the online charters page instead of the formula, and site-wide words (SB, ODE, biennium) would point to an
  arbitrary page.
- **Only group the sidebar**: the smallest change, but readers still have to find the right page in a long list.

## Revisit when
Search Console still shows glossary pages with impressions and no clicks a few months after this ships, or topic pages
are renamed often enough that keeping the column current costs real time.
