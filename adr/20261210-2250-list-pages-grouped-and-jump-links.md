# List pages: topics grouped by question, the glossary by letter, jump links on long pages

Status: accepted (2026-12-10, issue #411). Topic sort order superseded by [20261213-2348-overview-and-part-topic-pages.md](20261213-2348-overview-and-part-topic-pages.md)

## Context
The list pages were hard to navigate (#411). Topics and charts were listed in file-name order, the glossary was one
flat list of 118 terms, and /sources/ (about 500 entries, 48 laptop screens), /decisions/ (27) and /updates/ (17)
had no jump links. Site search covers guides, topics, people and terms only. The maintainer picked the options on
Dec. 10, 2026, from a proposal with mockups.

## Decision
- Topics are grouped under the home page's three questions (How much, How it's shared, What it buys) by a `group`
  key in each topic's front matter; `check_citations.py` and the site build fail on a missing or unknown group. Within a group, topics
  sort by title without a leading "The".
- The glossary is grouped by first letter, with an A-Z bar at the top; letters with no terms are greyed, not links.
- Long list pages (decisions, sources, questions, timeline, updates) get the "On this page" box topics already have;
  What's new gets month headings.
- Sources lists dated documents newest first within each publisher and has a text filter: the box ships hidden and a
  small script shows it, so the page works without JavaScript; the match count is announced, not the list.
- Charts and diagrams are grouped under the first page that shows or links to each (its backlinks): topics in list
  order, then guides, then other pages.

## Options weighed
- **Topics A-Z with a filter**: no upkeep, but 13 long titles, six starting "The", still read oddly, and a filter
  hides little (9 of 13 match "fund").
- **Topics grouped by a `group` key** (chosen): matches how the home page frames the site; costs a field every new
  topic must carry.
- **Grouping topics by the guide's order**: no new field, but the one guide links 6 of the 13 topics.
- **Glossary filter and a sticky letter bar**: faster for a known term, but a script and about 60 px of a phone
  screen while scrolling; letters alone fix the length.
- **Reusing Pagefind for list filters**: loads its WebAssembly index on first keystroke, matches pages not list
  rows, and doesn't index sources, decisions or charts. A 25-line script reading the page's own text is enough.

## Revisit when
A topic fits none of the three questions, the glossary passes about 250 terms (add the filter), or archived
documents are indexed in site search (#164), which may make the sources filter redundant.
