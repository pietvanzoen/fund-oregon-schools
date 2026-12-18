// pattern: functional core
// After every page exists: backlinks, the charts-and-diagrams list, and each page's layout fields.

import { escapeHtml, renderScrollTables } from "../../assets/html.js";
import { getPageKind } from "../../assets/search-core.js";
import { renderIcon } from "../icons.js";
import { REPO } from "../site.js";
import { buildTermCard, formatTermTitle } from "./entities.js";
import { toSlug, toTermSlug } from "./format.js";
import { getPageIcon, renderPageMeta } from "./page.js";

// List pages long enough to need the "On this page" box
const LIST_TOC = new Set(["sources", "timeline", "updates"]);

// Related pages on a term's page, by kind: a page takes the first prefix its id starts with ("" takes the rest)
const RELATED_KINDS = [
  ["topic:", "Topics"],
  ["guide:", "Guides"],
  ["visual:", "Charts and diagrams"],
  ["person:", "People"],
  ["glossary:", "Terms"],
  ["", "Other pages"],
];

// The topic file's sections as cards; ids stay the same, headings say what each one is

const SECTIONS = {
  analysis: ["box-analysis", "think", "Our analysis", "Our interpretation, not a source"],
  "what-the-sources-say": ["box-docs", "doc", "What the documents say"],
  "derived-figures": ["box-numbers", "calc", "Our calculations"],
};

// Backlinks: every page that links to or first-mentions an entity
function addBacklinks(byId, pages, start) {
  for (const p of pages) p.backlinks = [];
  // a noindex stub (a retired page) isn't a related page
  for (const p of pages)
    if (!p.noindex) for (const id of p.refs) if (byId[id] && id !== p.id) byId[id].backlinks.push(p);
  // The home page is built last, from START.md, so its visuals are found here
  for (const [, id] of start.matchAll(/<!-- site: visual ([\w-]+) -->/g))
    byId[`visual:${id}`]?.backlinks.push({ id: "home", url: "/", title: "Start here" });
}

// Charts and diagrams, grouped under the first page that shows or links to each: topics in list order, then guides, then other pages
function buildVisualsList(ctx, pages, byId) {
  const { entities, topicOrder, visuals } = ctx;
  const visualsPage = pages.find((p) => p.id === "visuals");
  const rank = (b) => {
    const i = topicOrder.indexOf(b.id);
    return i >= 0 ? i : b.id.startsWith("guide:") ? 100 : 200;
  };
  const groups = new Map();
  for (const v of Object.values(visuals)) {
    const home = byId[`visual:${v.id}`].backlinks
      .filter((b) => b.id !== "visuals")
      .sort((a, b) => rank(a) - rank(b) || a.title.localeCompare(b.title))[0];
    const key = home ? home.url : "";
    if (!groups.has(key)) groups.set(key, { home, rank: home ? rank(home) : 300, items: [] });
    visualsPage.card(`visual:${v.id}`, entities[`visual:${v.id}`]);
    groups
      .get(key)
      .items.push(
        `<li><a class="list-link" href="/visuals/${v.id}/" data-card="visual:${v.id}">${escapeHtml(v.title)}</a><p>${escapeHtml(v.description)}</p></li>`,
      );
  }
  visualsPage.body = [...groups.values()]
    .sort((a, b) => a.rank - b.rank || (a.home?.title || "").localeCompare(b.home?.title || ""))
    .map(
      (g) =>
        `<h2>${g.home ? `On <a href="${g.home.url}">${escapeHtml(g.home.title)}</a>` : "Not on a page yet"}</h2><ul class="topic-list box">${g.items.join("")}</ul>`,
    )
    .join("");
}

// Gives each h2 and h3 its id and returns the h2s as [id, label] for the "On this page" box
function setHeadingIds(p) {
  const slugs = new Set(["in-short"]);
  const heads = p.summary ? [["in-short", "In short"]] : [];
  // Heading ids as MkDocs made them (Python-Markdown's slugify), so old links to #sections keep working; {#id} sets one
  p.html = p.html.replace(/<h([23])>([\s\S]*?)<\/h\1>/g, (_, n, inner) => {
    const set = inner.match(/\s*\{#([\w-]+)\}\s*$/);
    if (set) inner = inner.slice(0, set.index);
    let id = set ? set[1] : toSlug(inner);
    for (let k = 1; slugs.has(id); k++) id = `${set ? set[1] : toSlug(inner)}_${k}`;
    slugs.add(id);
    // the box escapes its labels, so a heading's text is unescaped here ("Governor's", not "Governor&#39;s")
    const text = inner
      .replace(/<[^>]+>/g, "")
      .replace(/&#(\d+);/g, (_, c) => String.fromCharCode(c))
      .replace(/&(amp|quot|lt|gt);/g, (_, e) => ({ amp: "&", quot: '"', lt: "<", gt: ">" })[e]);
    if (n === "2") heads.push([id, SECTIONS[id]?.[2] || text]);
    return `<h${n} id="${id}">${inner}</h${n}>`;
  });
  return heads;
}

// A topic page: the maintainers' note goes to the foot and each section becomes a card
function setTopicCards(p) {
  // The paragraph before the first section is a note for maintainers (decision, open issues, data files): it goes to the foot
  const i = p.html.indexOf("<h2 ");
  if (i < 0) throw new Error(`${p.sourceFile}: no ## section`);
  p.note = p.html
    .slice(0, i)
    .trim()
    .replace(/(^|[\s(])#(\d+)\b/g, `$1<a href="${REPO}/issues/$2">#$2</a>`);
  p.html = p.html.slice(i);
  // Each h2 and what follows it becomes one card
  p.html = p.html.replace(/<h2 id="([^"]+)">([\s\S]*?)<\/h2>([\s\S]*?)(?=<h2 id=|$)/g, (_, id, inner, rest) => {
    const [cls, ic, label, note] = SECTIONS[id] || ["box-plain", "", inner];
    const sub =
      note ||
      (id === "derived-figures" && rest.includes("cite-der")
        ? "Our own calculations. Each one links to its method."
        : "");
    return `<section class="box ${cls}" aria-labelledby="${id}"><h2 id="${id}">${ic ? renderIcon(ic, "i h-icon") : ""}${label}</h2>${sub ? `<p class="box-note">${sub}</p>` : ""}${rest}</section>`;
  });
  if (p.summary)
    p.html =
      `<section class="box box-short" aria-labelledby="in-short"><h2 id="in-short">In short</h2>${p.summaryHtml}</section>` +
      p.html;
}

function renderTocBox(heads) {
  return `<nav class="box side-box side-top" aria-labelledby="otp"><h2 class="side-title" id="otp">On this page</h2><ul class="side-list">${heads.map(([id, t]) => `<li><a href="#${id}">${escapeHtml(t)}</a></li>`).join("")}</ul></nav>`;
}

function renderRelatedBox(ctx, p) {
  const ul = (bs) =>
    `<ul class="side-list">${bs
      .sort((a, b) => a.title.localeCompare(b.title))
      .map(
        (b) =>
          `<li><a class="with-i" href="${b.url}" data-card="${b.id}">${renderIcon(getPageIcon(ctx, b.id))}<span>${escapeHtml(b.title)}</span></a></li>`,
      )
      .join("")}</ul>`;
  // A term's page is often where a search lands, so its related pages are grouped, topics first
  const kind = (b) => RELATED_KINDS.findIndex(([k]) => b.id.startsWith(k));
  const list = p.id.startsWith("glossary:")
    ? RELATED_KINDS.map(([, label], i) => [label, p.backlinks.filter((b) => kind(b) === i)])
        .filter(([, bs]) => bs.length)
        .map(([label, bs]) => `<h3 class="side-k">${label}</h3>${ul(bs)}`)
        .join("")
    : ul(p.backlinks);
  return `<section class="box side-box" aria-labelledby="rel"><h2 class="side-title" id="rel">Related pages</h2>${list}</section>`;
}

// after Related pages; past 10, the rest behind "See N more"
function renderTermsBox(p) {
  const li = [...p.terms]
    .sort((a, b) => a.term.localeCompare(b.term, "en", { sensitivity: "base" }))
    .map((g) => {
      const id = p.card(`glossary:${toTermSlug(g.term)}`, buildTermCard(g));
      return `<li><a href="/glossary/${toTermSlug(g.term)}/" data-card="${id}">${escapeHtml(formatTermTitle(g))}</a></li>`;
    });
  return (
    `<section class="box side-box" aria-labelledby="gls"><h2 class="side-title" id="gls">Terms on this page</h2><ul class="side-list">${li.slice(0, 10).join("")}</ul>` +
    (li.length > 10
      ? `<details class="read-more"><summary>See ${li.length - 10} more</summary><ul class="side-list">${li.slice(10).join("")}</ul></details>`
      : "") +
    `</section>`
  );
}

// Registers the hover card of each page that links here
function addBacklinkCards(ctx, p) {
  for (const b of p.backlinks)
    p.card(
      b.id,
      ctx.entities[b.id] ||
        (b.term && buildTermCard(b.term)) || {
          kind: "Page",
          icon: getPageIcon(ctx, b.id),
          title: b.title,
          url: b.url,
          lines: [],
        },
    );
}

// The page's "back to" link: its label and URL, or null
export function findBackLink(p, walk) {
  if (p.id.startsWith("person:")) return ["Who decides", "/who-decides/"];
  if (p.id.startsWith("glossary:")) return ["Glossary", "/glossary/"];
  if (p.id.startsWith("visual:")) return ["Charts and diagrams", "/visuals/"];
  return walk ? ["Guides", "/guides/"] : null;
}

export function updatePages(ctx, pages) {
  const { entities, start } = ctx;
  const byId = Object.fromEntries(pages.map((p) => [p.id, p]));
  addBacklinks(byId, pages, start);
  buildVisualsList(ctx, pages, byId);

  for (const p of pages) {
    // The layout draws the title, so the Markdown H1 goes; the person card takes the placeholder
    p.html = p.body
      .replace(/^\s*<h1>[\s\S]*?<\/h1>\s*/, "")
      .replace(/(<p>)?<!--summary-->(<\/p>)?/, p.personCard || "");
    p.html = renderScrollTables(p.html, p.title);
    const heads = setHeadingIds(p);
    if (p.id.startsWith("topic:")) setTopicCards(p);
    p.aside = "";
    const walk = p.id.startsWith("guide:");
    // topics, guides, tool pages and the long list pages get the "On this page" box
    if ((/^(topic|tool|guide):/.test(p.id) || LIST_TOC.has(p.id)) && heads.length > 1) p.aside += renderTocBox(heads);
    if (p.backlinks.length) p.aside += renderRelatedBox(ctx, p);
    if (p.terms.size) p.aside += renderTermsBox(p);
    if (p.sideEnd) p.aside += p.sideEnd; // a page's own last side box, such as the calculator's weights
    addBacklinkCards(ctx, p);
    if (p.boxes)
      // each section of a generated page is a white card; the text before the first one stays as the intro
      p.html = p.html.replace(
        /<h2 id="([^"]+)">[\s\S]*?(?=<h2 id=|$)/g,
        (sec, id) => `<section class="box" aria-labelledby="${id}">${sec}</section>`,
      );
    if (walk && p.summary)
      p.html = `<section class="box box-short" aria-labelledby="in-short"><h2 id="in-short">In short</h2>${p.summaryHtml}</section>${p.html}`;
    p.meta = (p.note || "") + renderPageMeta(ctx, [p.sourceFile].flat());
    p.back = findBackLink(p, walk);
    p.kind = getPageKind(p.id);
    // The kind named on the page's link-preview card (og-layout.js); lists and one-off pages show none
    p.cardKind = p.id.startsWith("tool:") ? "Tool" : entities[p.id]?.kind || p.kind;
  }
}
