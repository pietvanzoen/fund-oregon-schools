// pattern: functional core
// The registry of everything that gets a card (people, topics, guides, terms, visuals), plus the glossary matchers and link tables.
// buildRegistry(d) is pure: it takes the indexed archive (data.js) and returns what the build adds to it.

import { escapeRegex, toPlainText, toTermSlug, truncate } from "./format.js";
import { DIAGRAMS } from "./visuals/rows.js";

export function formatTermTitle(g) {
  return g.kind === "acronym" && g.full_name ? `${g.term}: ${g.full_name}` : g.term;
}
// The card for a term's page, wherever a link to it appears (Terms on this page, Related pages)
export function buildTermCard(g) {
  return {
    kind: g.kind === "acronym" ? "Abbreviation" : "Term",
    icon: "term",
    title: formatTermTitle(g),
    url: `/glossary/${toTermSlug(g.term)}/`,
    lines: [g.tooltip || truncate(toPlainText(g.definition), 160)],
  };
}
// Every row, found in page text for "Terms on this page" and its term page's backlinks. An acronym matches in its
// own case or as its full name (pages usually write "State School Fund"); words match in any case
function buildWordRegex(w, flags) {
  return new RegExp(`(^|[^\\w-])${escapeRegex(w)}(?![\\w-])`, flags);
}

const TITLE = { Governor: "Gov.", Senate: "Sen.", House: "Rep." };

// Topics are grouped by the home page's three questions, from each topic's `group` front matter
export const TOPIC_GROUPS = {
  "How much": "Where school money comes from, what the state budgets and what schools need.",
  "How it's shared": "The funding formula, its weights and caps.",
  "What it buys": "Results, outcome targets and accountability.",
};
// Files with a page of their own that isn't a topic or person: [link text, where it goes]
export const LINKS = {
  "timeline.md": ["timeline", "/timeline/"],
  "START.md": ["start here", "/"],
  "people/quotes_all.jsonl": ["what they've said", "/quotes/"],
  "people/people.csv": ["who decides", "/who-decides/"],
  "updates.csv": ["what's new", "/updates/"],
  "about.md": ["about this site", "/about/"],
  "glossary.csv": ["glossary", "/glossary/"],
  "data/qem_gap.csv": ["the numbers", "/numbers/"],
  "data/ssf_history.csv": ["the numbers", "/numbers/"],
  "data/reserves.csv": ["the numbers", "/numbers/"],
};
// Plain Markdown links in website/about.md name pages by their old MkDocs file names
export const PAGE_FILES = {
  "numbers.md": "/numbers/",
  "quotes.md": "/quotes/",
  "sources.md": "/sources/",
  "updates.md": "/updates/",
  "who-decides.md": "/who-decides/",
  "glossary.md": "/glossary/",
};

function buildPersonEntity(p) {
  const seat = [p.party && p.district ? `${p.party}-District ${p.district}` : "", p.area].filter(Boolean).join(", ");
  return {
    kind: "Person",
    icon: "person",
    title: `${TITLE[p.office] || ""} ${p.name}`.trim(),
    url: `/people/${p.id}/`,
    lines: [seat || p.office, p.role_2027 && `2027: ${p.role_2027}`].filter(Boolean),
    name: p.name,
    row: p,
  };
}

function buildTopicEntity(f, { data, content: text }) {
  const summary = String(data.summary || "").trim();
  const h1 = (text.match(/^# (.+)$/m)?.[1] ?? f).trim();
  const lead = (text.split(/^## Analysis\s*$/m)[1] || text.split("\n\n")[1] || "").trim().split(/\n\s*\n/)[0];
  return {
    kind: "Topic",
    icon: "topic",
    title: h1,
    url: `/topics/${f.slice(0, -3)}/`,
    lines: [summary || truncate(toPlainText(lead))],
    summary,
    text,
    seo: data.title?.trim(),
    description: data.description?.trim(),
    group: String(data.group || "").trim(),
    // An overview page covers a whole system; a part page names it in `parent` (adr/20261213-2348-overview-and-part-topic-pages.md)
    parent: data.parent ? `topic:${String(data.parent).trim()}` : "",
    order: data.order ?? "",
  };
}

// Fails the build on a topic whose group, order or parent front matter is wrong
function checkTopics(entities, topicFiles) {
  for (const f of topicFiles)
    if (!(entities[`topic:${f.slice(0, -3)}`].group in TOPIC_GROUPS))
      throw new Error(
        `topics/${f}: front matter needs \`group:\` set to one of: ${Object.keys(TOPIC_GROUPS).join("; ")}`,
      );
  for (const f of topicFiles) {
    const e = entities[`topic:${f.slice(0, -3)}`];
    const up = entities[e.parent];
    const fail = (why) => {
      throw new Error(`topics/${f}: ${why}`);
    };
    if (e.order !== "" && !/^[1-9]\d*$/.test(String(e.order))) fail(`order ${e.order} isn't a whole number from 1`);
    if (!e.parent) continue;
    if (e.order !== "") fail("a part page has no `order`; it's listed under its parent by title");
    if (!up) fail(`parent ${e.parent.slice(6)} isn't a topic`);
    if (up.parent) fail(`parent ${e.parent.slice(6)} is itself a part page`);
    if (up.group !== e.group) fail(`group ${e.group} isn't its parent's (${up.group})`);
  }
}

// Topic ids in the order the topic list shows them: by group, overview pages by `order` then title without a
// leading "The", each followed by its part pages by title
export function sortTopics(entities, topicFiles) {
  const bare = (id) => entities[id].title.replace(/^The /, "");
  const ids = topicFiles.map((f) => `topic:${f.slice(0, -3)}`);
  const byTitle = (a, b) => bare(a).localeCompare(bare(b));
  return Object.keys(TOPIC_GROUPS).flatMap((g) =>
    ids
      .filter((id) => entities[id].group === g && !entities[id].parent)
      .sort(
        (a, b) => (Number(entities[a].order) || Infinity) - (Number(entities[b].order) || Infinity) || byTitle(a, b),
      )
      .flatMap((o) => [o, ...ids.filter((id) => entities[id].parent === o).sort(byTitle)]),
  );
}

// Guides walk through topics in order: each step is our own cited text linking its topic (adr/20261205-2242-guides-write-their-own-step-text.md)
function buildGuideEntity(f, { data, content: text }) {
  const summary = String(data.summary || "").trim();
  return {
    kind: "Guide",
    icon: "guide",
    title: (text.match(/^# (.+)$/m)?.[1] ?? f).trim(),
    url: `/guides/${f.slice(0, -3)}/`,
    lines: [summary],
    summary,
    text,
    topics: data.topics || [],
    seo: data.title?.trim(),
    description: data.description?.trim(),
  };
}

// Each row links to its term page on first use (a term of art in any case, its card showing its tooltip).
// A label, a word this site gives its own meaning, gets no link in running text but still lists in Terms on this page.
function buildTermEntity(g) {
  return g.kind === "acronym"
    ? {
        kind: "Abbreviation",
        icon: "term",
        title: g.full_name || g.term,
        url: `/glossary/${toTermSlug(g.term)}/`,
        lines: [g.tooltip],
        term: g.term,
        full: g.full_name, // its full name gets the card too, in any case
      }
    : {
        kind: "Term",
        icon: "term",
        title: g.term,
        url: `/glossary/${toTermSlug(g.term)}/`,
        lines: [g.tooltip || truncate(toPlainText(g.definition), 160)],
        term: g.term,
        ci: true,
      };
}

function buildVisualEntity(v) {
  return {
    kind: DIAGRAMS.has(v.kind) ? "Diagram" : "Chart",
    icon: DIAGRAMS.has(v.kind) ? "diagram" : "chart",
    title: v.title,
    url: `/visuals/${v.id}/`,
    lines: [v.description],
  };
}

export function buildRegistry({ people, topics, topicFiles, guides, guideFiles, glossaryAll, visuals }) {
  const entities = {};
  for (const p of people) entities[`person:${p.id}`] = buildPersonEntity(p);
  for (const f of topicFiles) entities[`topic:${f.slice(0, -3)}`] = buildTopicEntity(f, topics[f]);
  checkTopics(entities, topicFiles);
  const topicOrder = sortTopics(entities, topicFiles);
  for (const f of guideFiles) entities[`guide:${f.slice(0, -3)}`] = buildGuideEntity(f, guides[f]);
  for (const g of glossaryAll.filter((g) => g.kind !== "label")) entities[`term:${g.term}`] = buildTermEntity(g);
  for (const v of Object.values(visuals)) entities[`visual:${v.id}`] = buildVisualEntity(v);

  // Analysis file path -> entity id, for backticked references like `people/kotek.md#esf`
  const FILE_ENTITY = Object.fromEntries([
    ...people.map((p) => [`people/${p.id}.md`, `person:${p.id}`]),
    ...topicFiles.map((f) => [`topics/${f}`, `topic:${f.slice(0, -3)}`]),
    ...guideFiles.map((f) => [`guides/${f}`, `guide:${f.slice(0, -3)}`]),
  ]);
  // Every row, found in page text for "Terms on this page" and its term page's backlinks
  const termRes = glossaryAll.map((g) => [
    g,
    g.kind === "acronym"
      ? [buildWordRegex(g.term, ""), g.full_name && buildWordRegex(g.full_name, "i")].filter(Boolean)
      : [buildWordRegex(g.term, "i")],
  ]);
  return { entities, topicOrder, FILE_ENTITY, termRes };
}
