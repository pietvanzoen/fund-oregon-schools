# Site design: direction C, "Kitchen table"

The maintainer picked direction C (Nov 23, 2026) from three drawn options. The mockups (exports from the design canvas; open
them in a browser) and the screenshots are no longer in the tree: they're at [commit 2288eb1](https://github.com/pietvanzoen/oregon-ed-trail/tree/2288eb1/site-11ty/design), the last commit that has them
(`direction-c/`, `chrome/`, `home/`, `search/`, `screenshots/`). This file is the spec; the mockups win where they show
something this file doesn't.

Work happens on `site-11ty/` (#155). Light only, no dark mode for now.

## Tokens

| Token | Value | Use |
|---|---|---|
| Blue | `#005eb8` | masthead, In short header, primary buttons, links |
| Deep blue | `#003087` | link hover, figures in number tiles, kind labels on cards |
| Ink | `#212b32` | body text |
| Muted | `#4c6272` | secondary text ("Our interpretation, not a source", dates) |
| Ground | `#f0f4f5` | page background, number tiles, secondary buttons |
| White | `#ffffff` | cards |
| Analysis | `#fff4cc` | "Our analysis" card and inline "Our analysis:" highlight |
| Accent | `#ffb81c` | the logo mark's dot only (decorative; never carries text) |
| Focus | `#ffeb3b` with `#212b32` border | keyboard focus and the pill being previewed |

Pie charts (`.viz-pie-wrap`): the first group's slices in Deep blue, Blue, `#5f93cc`, `#9dc1e8` and `#cfe1f4`, its inner ring `#d3e4f5`;
the second group's in Muted, `#9aabb7`, `#c9d2d8`, `#e1e6e9` and `#eef1f3`, its inner ring `#d5dde2`. Every slice is named in the list
beside the pie, so colour is a second cue.

Line charts (`.viz-line-wrap`): lines in Deep blue (solid), `#5f93cc` (solid), Muted (dashed) and Deep blue (dotted), in
series order. Each line is named at its end, so the dash pattern is the second cue and colour the third. Gridlines in
`--line` (`#d8dde0`), the $0 line in Muted. Hover values (wide plots only) are white on Ink.

Pills by kind (background / border / text). Kinds differ by icon and word first; colour is a second cue:
- Document: `#e8f1fa` / `#b9d3ee` / `#003087`, page icon
- News: `#f3ecfa` / `#d6c3ea` / `#4a2a7a`, newspaper icon
- Our sum or estimate: `#fff4cc` / `#e8d48a` / `#4d3d00`, calculator icon
- Recording: same as document, video icon
- Other archive: same as document, box icon
- Several sources of different kinds: same as document, stacked-pages icon, with the count

Label pills (`.pill`): option kinds (baseline, benchmark, proposal) and status (Open, Answered, Decided, Not planned) are grey
text pills, capitalised, with no icon and no colour: the word is the cue.

Type: Lexend (Google Fonts), weights 400/500/600/700. Sizes: title 40 desktop / 30 phone, section heading 25,
body 19 desktop / 17 phone, small 15, pills and labels 14. Line height 1.6 body, 1.15 titles.

Masthead: the mark, the site name and under it the tagline **Following the money behind Oregon's schools** in light
blue `#e8f1fa` on the masthead blue, 15px desktop / 13px phone, on every page.

Shape: cards radius 12, number tiles 10, pills full round, bottom sheet 16 with a drag handle. Card shadow
`0 10px 30px rgba(33,43,50,.2)`. Touch targets at least 44px (48 for sheet buttons).

Icons: inline stroke SVG (24 grid, stroke 2, `currentColor`), never emoji, in `src/_includes/icons.js`. The mark: a
white rounded square with a dotted trail in blue ending in a gold dot (see the mockups' masthead, or
`src/_includes/layout.js`). Why these rules: `adr/20261210-1924-one-icon-per-meaning.md`.
- **One icon per meaning, one meaning per icon**, always beside its word (citation chips name theirs with
  `aria-label`, the card and the footer legend). Decorative, so `aria-hidden`.
- **The set:** doc (a document), news (a news report), video (a recording), archive (another research archive),
  stack (several sources of different kinds), calc (our calculation or estimate), think (our analysis), topic,
  guide, question, term (glossary), person, chart, diagram (pages without a kind of their own, such as the
  timeline or What's new, keep the topic bookmark); the home page's four entry points decision, dollar,
  share and school; calendar (coming-up date); capitol (an act or vote of the Legislature), signed (an official's signed declaration
  or order) and trigger (an economic trigger), first on the Education Stability Fund diagram; up, down, diff and divide (calculator only, always with a signed
  number and its word); search, chevron and close (controls).
- **No icon marks a stance, a rating or a judgement**: no ticks, crosses, warning signs, stars, scales or targets,
  and never red and green. Direction arrows are blue (more) and orange (less).
- **Not icons:** navigation, units ($ and % are their own symbols), venues, stances and promise ratings stay text;
  option kinds and status are label pills.
- From here on, a new icon is added only for a meaning that recurs on three or more pages. The current drawings are placeholders
  for a commissioned set; swap the paths in `icons.js` and keep the names.

Conditions (`.cond-*`, `kind: conditions`; `adr/20261212-0739-conditions-visuals.md`): groups with a solid 1px Muted border (radius 12),
headed "All of these" or "At least one of these" and joined by "and"; cards Blue 2px border, `#e8f1fa` fill, Deep blue 14px labels
(500), "or" between the cards of an "any" group, a Ground result box. Dashed borders mean `open` only. No icons: the label carries
the meaning. The seat figure is plain HTML and CSS, not icons: one `<span>` per seat, a 16px circle outlined in Muted, filled for the votes needed,
10 columns with a 2px gap in every chamber so the Senate reads as half the House; the grid is one `role="img"` with a generated
label and the seats are `aria-hidden`. Slate, never Blue or a party colour; the key says "Votes needed (not any party's seats)".

Calendar (`.cal-*`, `kind: calendar`; `adr/20261215-0649-calendar-visuals.md`): lanes with a 132px name column and 1px Line
borders, months across with Line gridlines. A one-day event is an 11px Deep blue diamond (white fill when tentative) with a
13px label and a 12px Muted date under it; a span is a 26px Blue bar with white text; an expected span is a 12px hatched bar
with a dashed Muted border and its label under it. The `rule` is a 2px dashed Ink line; labels sit on a white ground so
it never runs through text. A key under the plot names the shapes. Below 720px of figure width the plot gives way to the
dated list (tentative and expected items get a dashed left edge).

Sankey (`.sk-*`, `kind: sankey`; `adr/20261216-2324-sankey-visuals.md`): Deep blue 12px nodes, bands in Deep blue at 28%
opacity, widths to one scale with a 1px minimum; 14px labels (600) with the amount (400) under them, on a Ground halo.
With `streams`, each band takes its source node's stream colour at 38% opacity, in order Deep blue, `#7a3f9d`,
`#8a5a00`, `#c05600` and Muted (no green or red), and a key above the plot names them; the labels and the text version name every
source, so colour is a second cue.

## Link-preview cards

Every indexable page names a 1200x630 PNG in `og:image`, laid out in `src/_includes/og-layout.js` and drawn at build time by `src/_includes/og-card.js`
(`adr/20261210-2213-link-preview-cards-at-build-time.md`). Home: the mark, site name, tagline and the home description
on Blue. Other pages: a Blue masthead bar (mark, name, tagline), the page's kind as a pill (Topic, Guide, Chart,
Diagram, Term, Person, Tool), the title in Ink at 64, 54 or 46px by length (three lines at most), and the page's
address in Muted at the foot, on Ground. No figures or stances on cards. The fonts in `src/_includes/fonts/` are Lexend v26 static TTFs from Google Fonts (`fonts.gstatic.com/s/lexend/v26/`, SIL Open Font License in `OFL.txt`). Cards are drawn only in CI; preview them locally with `CI=1 npx eleventy`. Check a change at 400px wide, about the size
Slack and iMessage show them.

## Page structure

Topic page, top to bottom: breadcrumbs; title; **In short** card (blue header bar, white body, 21px text) from the
topic file's front matter `summary`; **Our analysis** card (the `## Analysis` section, yellow, with
"Our interpretation, not a source"); **What the documents say** card; **Our calculations** (`## Derived figures`)
as tiles when there are at most 4 rows with short values, otherwise a plain table in the card. Side column: "On this
page", "Related pages" (backlinks, each with its kind's icon, see Icons) and "Terms on this page" (every `glossary.csv` row the page uses, each linking
to its term page with a preview card; past 10, the rest behind "See N more") cards; on phones, "On this page" goes
above the article and the other two below it. A topic without a `summary` shows no In short card.

Term page (`/glossary/<slug>/`, often where a search lands): title, the cited definition, then a **Read more** card
(`.readmore`, blue left border): the term's main topic page (the first of its `glossary.csv` `topics`) with that
page's description, the others under "Also explained in", and a line pointing to a guide (the one that walks through
the main topic, else the first). Its "Related pages" card is grouped by kind under small uppercase labels (`.side-k`):
Topics, Guides, Charts and diagrams, People, Terms, Other pages.

Person page: back link, name, a white summary card built from `people.csv` (office and district, party, area, the
2027 role with a "2027" tag), then the profile. People get no prose summary: their card stays factual. Without a
profile: "The archive has no profile of this person yet. Here's their role and the pages that mention them." (STYLE.md: never a bare "we")

Preview card: kind label with icon, title, one or two lines, actions. Desktop: a floating card on hover or focus.
Phone: a bottom sheet on first tap, with a full-width "Open document" / "Open page" button, "Close", and "Archived
copy" as a text link below when there is one. Topic cards show the topic's `summary`; every other kind is built from
its data row.

Inline analysis in a list of facts: a yellow highlight starting with **Our analysis:**. (STYLE.md: "our analysis", never a bare "we".)

Menu and footer (`chrome/`): on screens up to 880px wide (where the links no longer fit on one row) the four nav links go behind a
**Menu** button in the masthead (white tab with an up chevron when open, `aria-expanded`, `aria-controls`), opening a
white list under the masthead: Guides, Topics, Who decides, Tools, a divider, then **About this site**. Desktop keeps the nav links inline, with no
About link. Without JavaScript the list stays open. The footer has a row of links (About this site, What's new,
Contact: hello@oregonedtrail.org with the address shown as text, Research archive on GitHub), the one-line explainer
with pills, and "Run by Oregon public school parents. Analysis licensed CC BY 4.0."

Home page (`home/`), built from `analysis/START.md`: a white top band (title, description, two buttons from START.md's
paragraph of links, the first one blue; an image paragraph
in START.md, `![alt](/assets/...)`, becomes an illustration to the right of the text, above it on phones); a
**Coming up** banner for the next dated row of `timeline.md`; **Start with a guide**, a card per guide with its step
count, reading time (200 words a minute), description and numbered steps; **Go deeper** as four cards from START.md's
entry points, with line icons, and an All topics link; **What's new** (latest three from `updates.csv`). Search is in the masthead. Text the
layout needs goes in START.md, cited, never in the template.

Search (`search/`, #159): the GOV.UK pattern. A search icon button at the right of the masthead, after a thin divider
(phones: next to Menu) opens a white panel under the masthead: "Search Oregon Ed Trail", a large field, a blue button
and the hint line. The button becomes a white Close tab with an X (`aria-expanded="true"`), focus moves to the field,
and Escape or Close shuts it. Without JavaScript it's a link to the search page. The search page has its own field,
the count in a live region, filter pills by kind with counts (All, Topics, People, Terms; the mockup's Documents pill waits until documents are indexed; `aria-current` on the active one; on phones they scroll
sideways), and one white card per result: kind label with icon, title link, one line (a topic's `summary`, a
person's office and area, a term's tooltip, else the matching passage with the term highlighted in `#fff4cc`). With no
results it says so and points to the topic list and Who decides.

Bars (`.viz-*` in `site.css`): `budgeted` is slate, `proposed` blue, `estimate` a pale fill with a deep-blue outline, `broad`
hatched and `added` dotted; each means something (STYLE.md names the figure kind in the label). `part-1` to `part-4`
only tell a stacked bar's parts apart: slate, pale grey, diagonal stripes, dots, each stacked bar outlined in deep blue
and its parts listed under it, so colour is never the only cue. No green, red or party colours.

Every sentence must still read without the cards, pills and colours (STYLE.md). AA contrast for all text.
