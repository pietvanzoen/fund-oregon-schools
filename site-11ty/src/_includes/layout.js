// pattern: functional core
import { esc } from "../assets/html.js";
import { icon, SPRITE } from "./icons.js";
import { CARD, cardPath, MARK_SVG } from "./og-layout.js";
import { CONTACT, NOINDEX, RESEARCH_ISSUES, SITE, TAGLINE } from "./site.js";

const MARK = MARK_SVG.replace("<svg ", '<svg class="mark" aria-hidden="true" ');

// The <title>: only the home title carries the domain (the address people pass on); elsewhere the name reads better aloud
export const pageTitle = (url, name) =>
  url === "/" ? "OregonEdTrail.org: following the money behind Oregon's schools" : `${name} · Oregon Ed Trail`;

// Description, robots, canonical and link-preview tags. A noindex page gets no preview card. The home page also names
// the site for Google's site-name display (WebSite structured data)
export function metaTags({ url, name, description, noindex }) {
  const desc = esc(description);
  const card = url && !noindex;
  return [
    description && `<meta name="description" content="${desc}">`,
    noindex && NOINDEX,
    url && `<link rel="canonical" href="${SITE}${url}">\n<meta property="og:url" content="${SITE}${url}">`,
    '<meta property="og:type" content="website">\n<meta property="og:site_name" content="Oregon Ed Trail">',
    `<meta property="og:title" content="${esc(name)}">`,
    description && `<meta property="og:description" content="${desc}">`,
    card
      ? `<meta property="og:image" content="${SITE}${cardPath(url)}">
<meta property="og:image:width" content="${CARD.width}">
<meta property="og:image:height" content="${CARD.height}">
<meta property="og:image:alt" content="${esc(`Oregon Ed Trail: ${url === "/" ? TAGLINE : name}`)}">
<meta name="twitter:card" content="summary_large_image">`
      : '<meta name="twitter:card" content="summary">',
    url === "/" &&
      `<script type="application/ld+json">{"@context":"https://schema.org","@type":"WebSite","name":"Oregon Ed Trail","alternateName":"OregonEdTrail.org","url":"${SITE}/"}</script>`,
  ]
    .filter(Boolean)
    .join("\n");
}

function trail(crumbs, back) {
  if (back) return `<p class="crumbs back"><a href="${back[1]}">‹ ${esc(back[0])}</a></p>`;
  if (!crumbs.length) return "";
  return `<nav class="crumbs" aria-label="Breadcrumb"><ol>${crumbs.map(([t, u]) => `<li><a href="${u}">${esc(t)}</a></li>`).join("")}</ol></nav>`;
}

// search: what the page adds to the search index, { kind, line }, or null to leave it out
const mainAttrs = (aside, wide, search) =>
  `class="${aside ? "grid" : wide ? "" : "narrow"}"${search ? ` data-pagefind-body data-pagefind-filter="kind:${search.kind}" data-pagefind-meta="line[data-line]" data-line="${esc(search.line)}"` : ""}`;

const MASTHEAD = `${SPRITE}
<a class="skip" href="#content">Skip to main content</a>
<header class="masthead">
  <div class="wrap masthead-row">
    <a class="brand" href="/">${MARK}<span><span class="brand-name">Oregon Ed Trail</span><span class="brand-tag">${TAGLINE}</span></span></a>
    <button type="button" id="menu-button" class="menu-button" aria-expanded="false" aria-controls="menu">${icon("chevron")}Menu</button>
    <nav id="menu" class="topnav" aria-label="Main"><ul><li><a href="/guides/">Guides</a></li><li><a href="/topics/">Topics</a></li><li><a href="/who-decides/">Who decides</a></li><li class="menu-about"><a href="/about/">About this site</a></li></ul></nav>
    <span class="mast-divider" aria-hidden="true"></span>
    <a href="/search/" id="search-toggle" class="search-toggle" aria-label="Search">${icon("search")}</a>
  </div>
</header>
<div id="search-panel" class="search-panel" hidden>
  <form class="wrap" role="search" action="/search/" method="get">
    <label for="q-top" class="search-label">Search Oregon Ed Trail</label>
    <div class="search"><input id="q-top" name="q" type="search" autocomplete="off" aria-describedby="q-top-hint"><button type="submit" class="search-go">${icon("search")}<span class="vh">Search</span></button></div>
    <p id="q-top-hint" class="search-hint">Topics, people and terms, for example "PERS" or "Lieber"</p>
  </form>
</div>
`;

const FOOT_LINKS = [
  ["About this site", "/about/"],
  ["What's new", "/updates/"],
  ["Research in progress", RESEARCH_ISSUES],
  ["Glossary", "/glossary/"],
  ["Sources", "/sources/"],
  ["Charts and diagrams", "/visuals/"],
  ["Formula calculator", "/tools/formula-calculator/"],
  [`Contact: ${CONTACT}`, `mailto:${CONTACT}`],
  ["Research archive on GitHub", "https://github.com/pietvanzoen/oregon-ed-trail"],
];
const chip = (kind, name, n) =>
  `<span class="cite cite-${kind}">${icon(name)}${n ? `<span class="cite-n">${n}</span>` : ""}</span>`;
const HOW_TO_READ = [
  "Every fact links to where it comes from. Tap or hover a source mark to see it:",
  `${chip("src", "doc")} a document, ${chip("news", "news")} a news report, ${chip("vid", "video")} a recording,`,
  `${chip("pps", "archive")} another research archive, ${chip("der", "calc")} our own calculation or estimate.`,
  `A number, as in ${chip("src", "doc", 2)} or ${chip("src", "stack", 3)} (sources of different kinds), means several`,
  "sources, each listed when you open it. Our interpretation is kept apart from what the documents say, in yellow boxes",
  'headed or starting <span class="analysis"><strong>Our analysis</strong></span>.',
].join(" ");

const FOOTER = `<footer class="foot">
  <div class="wrap">
    <nav aria-label="About the site"><ul class="foot-links">${FOOT_LINKS.map(([t, u]) => `<li><a href="${u}">${t}</a></li>`).join("")}</ul></nav>
    <p>${HOW_TO_READ}</p>
    <p class="foot-small">Run by Oregon public school parents. Analysis licensed <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>.</p>
  </div>
</footer>
<div id="card" class="card" role="dialog" aria-modal="false" aria-labelledby="card-title" hidden>
  <div class="card-handle" aria-hidden="true"></div>
  <p class="card-kind"><svg class="i" aria-hidden="true" focusable="false"><use id="card-icon" href="#i-doc"/></svg><span id="card-kind"></span></p>
  <p class="card-title" id="card-title"></p>
  <div id="card-lines"></div>
  <p class="card-actions"><a id="card-open" class="btn" href="#">Open</a><button type="button" id="card-close" class="btn btn-2">Close</button></p>
  <p class="card-also"><a id="card-also" href="#" hidden></a></p>
</div>
`;

// seo: the <title> and link-preview title when it differs from the H1. script: a page script in /assets/;
// module: a page script loaded as a module
export function layout({
  url,
  title,
  seo = "",
  crumbs = [],
  back = null,
  description = "",
  hero = "",
  body,
  aside = "",
  meta = "",
  search = null,
  script = "",
  module = "",
  cards,
  wide = false,
  noindex = false,
}) {
  const name = seo || title;
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(pageTitle(url, name))}</title>
${metaTags({ url, name, description, noindex })}
<!-- Umami Cloud page analytics: cookieless, no personal data -->
<script defer src="https://cloud.umami.is/script.js" data-website-id="da03c53e-e3dd-49c6-9802-664629302cd2"></script>
<link rel="icon" href="/assets/favicon.svg">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Lexend:wght@400;500;600;700&display=swap">
<link rel="stylesheet" href="/assets/site.css">
<script>document.documentElement.classList.add("js")</script>
</head>
<body>
${MASTHEAD}${hero}
<div class="wrap">
${trail(crumbs, back)}
<main id="content" ${mainAttrs(aside, wide, search)}>
  ${hero ? "" : `<h1>${esc(title)}</h1>`}
  <article>
    ${body}
  </article>
  ${aside ? `<div class="side" data-pagefind-ignore>${aside}</div>` : ""}
</main>
${meta ? `<section class="page-meta" aria-labelledby="about-page"><h2 id="about-page">About this page</h2>${meta}</section>` : ""}
</div>
${FOOTER}<script type="application/json" id="cards">${JSON.stringify(cards).replace(/</g, "\\u003c")}</script>
<script src="/assets/card.js"></script>
<script src="/assets/masthead.js"></script>
${module ? `<script type="module" src="/assets/${module}.js"></script>` : ""}${script ? `<script src="/assets/${script}.js"></script>` : ""}
</body>
</html>`;
}
