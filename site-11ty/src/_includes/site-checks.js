// pattern: functional core
// Checks and rewrites of the built pages; eleventy.config.js reads the files and calls these. A page is
// { path, html }, its path relative to the output folder; files is the set of every output file's path.
import { posix as path } from "node:path";
import { NOINDEX, SITE } from "./site.js";

// Internal links with no file behind them, as "page -> href". og:image names the page's card by its full address;
// cards are only drawn in CI (og.11ty.js), so it's checked only when cards is true
export function brokenLinks(pages, files, { cards }) {
  const broken = [];
  for (const page of pages) {
    const html = page.html.replace(`og:image" content="${SITE}`, 'og:image" content="');
    for (const [, href] of html.matchAll(cards ? /(?:href|og:image" content)="([^"#]+)/g : /href="([^"#]+)/g)) {
      if (/^(https?:|mailto:|webcal:|\/\/)/.test(href)) continue;
      const target = path.join(href.startsWith("/") ? "." : path.dirname(page.path), href);
      if (!files.has(/\.\w+$/.test(target) ? target : path.join(target, "index.html")))
        broken.push(`${page.path} -> ${href}`);
    }
  }
  return broken;
}

// Search results show the title and description, so every indexable page needs its own (.claude/rules/analysis.md
// rule 4). Returns the problems as messages, none when all is well
export function metaProblems(pages) {
  const bare = [];
  const seen = {};
  for (const { path: page, html } of pages) {
    if (html.includes(NOINDEX)) continue;
    const desc = html.match(/<meta name="description" content="([^"]*)"/)?.[1];
    if (!desc) bare.push(page);
    for (const v of [html.match(/<title>([^<]*)<\/title>/)?.[1], desc].filter(Boolean)) {
      seen[v] = seen[v] || [];
      seen[v].push(page);
    }
  }
  const dupes = Object.entries(seen)
    .filter(([, ps]) => ps.length > 1)
    .map(([v, ps]) => `"${v}": ${ps.join(", ")}`);
  return [
    bare.length && `Pages with no meta description:\n  ${bare.join("\n  ")}`,
    dupes.length && `Titles or descriptions used on more than one page:\n  ${dupes.join("\n  ")}`,
  ].filter(Boolean);
}

// PREVIEW builds: root links become relative (dir/index.html), so the site works from any folder
export function relativeLinks(html, url) {
  const depth = url
    .replace(/[^/]*$/, "")
    .split("/")
    .filter(Boolean).length; // a file URL (/404.html) sits at its folder's depth
  const up = "../".repeat(depth) || "./";
  return html.replace(
    /(href|src|action)="\/(?!\/)([^"#]*)(#[^"]*)?"/g,
    (_, attr, p, hash = "") => `${attr}="${up}${p}${p === "" || p.endsWith("/") ? "index.html" : ""}${hash}"`,
  );
}

// PREVIEW builds rename Pagefind's data files to .wasm; this points its scripts at the new names
export function patchPagefindJs(js, name) {
  const patched = js.replace(/\.(pf_meta|pf_index|pf_filter|pf_fragment|pagefind)`/g, ".$1.wasm`");
  if (patched === js) throw new Error(`PREVIEW: no Pagefind paths to patch in ${name}`);
  return patched;
}

// The contact address as HTML entities, so plain-text address scrapers miss it; browsers show and link it as usual
export const encodeContact = (html, contact) =>
  html.replaceAll(contact, [...contact].map((c) => `&#${c.charCodeAt(0)};`).join(""));
