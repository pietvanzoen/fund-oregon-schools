# Every page gets its own link-preview card, drawn at build time

Status: accepted (2026-12-10, PR #410)

## Context
No page sent an `og:image`, so links shared in Slack, iMessage, WhatsApp, Bluesky or X unfurled as text only, and X
showed a small card. The platforms' common ground is one 1200x630 PNG (1.91:1) under 300 KB, named in server-rendered
`og:image` tags, with `twitter:card` set to `summary_large_image`. X shows the page title over the image's lower part,
so the image carries most of the message there. The maintainer picked per-page cards (Dec 10, 2026).

## Decision
`src/og.11ty.js` writes one card per page to `/og/<path>.png` during the Eleventy build, from `src/_includes/og-card.js`:
the masthead, the page's kind (Topic, Guide, Chart, Diagram, Term, Person, Tool; none for lists and one-off pages)
and its title. The home page gets the site name, tagline and description on the masthead blue. Satori lays the card
out as SVG and resvg draws the PNG, with Lexend files kept in `src/_includes/fonts/` (SIL Open Font License).
`layout.js` names the card in `og:image` on every indexable page. Cards are drawn only when `CI` is set (GitHub Actions, which builds what deploys), so local builds stay fast; `CI=1 npx eleventy` draws them locally. Cards show no figures: picking one number per page
is an editorial choice that would need its own review.

## Options weighed
- **One default image for every page**: one PNG, no dependencies; every share looks the same and X shows no title.
- **One image per page kind**: about 8 PNGs, no dependencies; still no title in the image.
- **Per page with Satori and resvg** (chosen): two pinned npm packages in `site-11ty/` (CI's site build already
  installs npm packages), no browser; Satori draws a CSS subset, so the card uses flexbox only. Adds about 10 seconds
  to a CI build of 180 cards.
- **Per page with Playwright screenshots**: real site CSS, but a browser download in CI and a second build step.
- **A hosted image service**: no build cost, but an outside service and account.

## Revisit when
The commissioned logo mark arrives (swap `MARK_SVG` in `og-card.js`); builds get slow enough to need caching cards
between runs; or a platform stops showing PNG cards at 1200x630.
