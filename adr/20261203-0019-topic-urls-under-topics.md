# Topic pages live at /topics/<slug>/

Status: accepted (2026-12-02, PR #269)

## Context
Topic pages sat at the site root (`/reserves/`) beside `/people/`, `/glossary/` and `/visuals/`, with the topic list
at `/topics/`. GitHub Pages has no server redirects, so moving them would break every existing link.

## Decision
Topics live at `/topics/<slug>/`. The old URLs get static stubs (`site-11ty/src/redirects.11ty.js`) with `noindex`,
a canonical link to the new URL, a meta refresh and a script that keeps the `#section` anchor.

## Options weighed
- **Static stubs (chosen)**: no new infrastructure, anchors survive. Search engines treat a meta refresh as a soft
  redirect, so ranking passes more slowly than with a 301.
- **Keep both URLs as full pages**: nothing breaks, but it duplicates every topic page for search engines.
- **Move hosting to Cloudflare for real 301s**: proper redirects, but more infrastructure for one move.

## Revisit when
A topic is renamed (stubs come from the current topic files, so the old slug loses its stub), or hosting moves off
GitHub Pages.
