# Topic pages live at /topics/<slug>/; old URLs get the 404 page

Status: accepted (2026-12-02, PR #269)

## Context
Topic pages sat at the site root (`/reserves/`) beside `/people/`, `/glossary/` and `/visuals/`, with the topic list
at `/topics/`. GitHub Pages has no server redirects. The site is new, so few outside links point at the old URLs.

## Decision
Topics live at `/topics/<slug>/`. The old URLs aren't redirected: they get the 404 page, which links to the topic
list, the home page and search.

## Options weighed
- **No redirects, rely on the 404 page (chosen)**: no extra code. Anyone following an old link takes one more click,
  and search engines drop the old URLs and find the new ones through the sitemap.
- **Static redirect stubs at each old URL** (meta refresh, canonical, a script that keeps the `#section` anchor): old
  links keep working, but it's a template to maintain, and built from the topic files it also writes a stub for every
  future topic at a URL that never existed. Search engines treat a meta refresh as a soft redirect.
- **Keep both URLs as full pages**: nothing breaks, but it duplicates every topic page for search engines.
- **Move hosting to Cloudflare for real 301s**: proper redirects, but more infrastructure for one move.

## Revisit when
Analytics show real traffic to old topic URLs landing on the 404 page, or hosting moves off GitHub Pages.
