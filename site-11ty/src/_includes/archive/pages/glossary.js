// pattern: functional core
// The glossary: a page for each term and the list of them.

import { esc } from "../../../assets/html.js";
import { icon } from "../../icons.js";
import { termTitle } from "../entities.js";
import { clip, plain, termSlug } from "../format.js";
import { Page } from "../page.js";

const reEsc = (t) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
// "QEM: the state's estimate" or "Quality Education Model: …" without the name the title already shows
const stripName = (g, t) =>
  t.replace(new RegExp(`^(${reEsc(g.term)}:\\s*)?(${reEsc(g.full_name || g.term)}(\\s*[:,]\\s*|$))?`, "i"), "");
// Sentence ends, but not after an abbreviation such as Aug. or e.g.
const SENTENCE = /(?<!\b(?:e\.g|i\.e|Jan|Feb|Aug|Sept|Oct|Nov|Dec|Gov|Sen|Rep|No|St|[A-Z]))\.\s+(?=[A-Z])/;

// The search snippet (STYLE.md): "<name>: " then the tooltip, else the definition's whole first sentences, 160
// characters in all (a first sentence too long for that is cut at a word). An acronym's name is "Full name (ACRONYM)",
// the words people search for.
function describe(g) {
  const name = g.kind === "acronym" && g.full_name ? `${g.full_name} (${g.term})` : g.term;
  const head = name[0].toUpperCase() + name.slice(1);
  const room = 160 - head.length - 2;
  const def = plain(g.definition).replace(/\s+/g, " ").trim();
  let text = clip(stripName(g, g.tooltip || ""), room);
  if (!text) {
    const parts = [];
    let rest = def;
    for (let m = rest.match(SENTENCE); ; m = rest.match(SENTENCE)) {
      const s = m ? rest.slice(0, m.index + 1) : rest;
      if ([...parts, s].join(" ").length > room) break;
      parts.push(s);
      if (!m) break;
      rest = rest.slice(m.index + m[0].length);
    }
    text = parts.join(" ") || clip(def, room);
  }
  // a common word after the colon goes lowercase; a name ("State School Fund", "Oregon's") keeps its capital
  if (/^[A-Z][a-z]* [a-z]/.test(text) && !text.startsWith("Oregon")) text = text[0].toLowerCase() + text.slice(1);
  return `${head}: ${text}${/[.…]$/.test(text) ? "" : "."}`;
}

// Below the definition: the topic pages that explain the term (glossary.csv `topics`, main one first), and a guide
function readMore(entities, g) {
  const ids = (g.topics || "")
    .split(";")
    .map((t) => t.trim())
    .filter(Boolean);
  const topics = ids.map((t) => {
    if (!entities[`topic:${t}`]) throw new Error(`glossary.csv: ${g.term}: topic ${t} isn't a topic`);
    return entities[`topic:${t}`];
  });
  // the guide that walks through the main topic, else the first guide
  const guides = Object.entries(entities).filter(([id]) => id.startsWith("guide:"));
  const guide = (guides.find(([, e]) => ids[0] && (e.topics || []).includes(ids[0])) || guides[0])?.[1];
  if (!topics.length && !guide) return "";
  const [main, ...more] = topics;
  const li = (e) => `<li><a class="with-i" href="${e.url}">${icon("topic")}<span>${esc(e.title)}</span></a></li>`;
  return (
    `<section class="box readmore" aria-labelledby="read-more"><h2 id="read-more">Read more</h2>` +
    (main
      ? `<p class="rm-main"><a href="${main.url}">${esc(main.title)}</a>${main.description ? `<br><span class="rm-d">${esc(main.description)}</span>` : ""}</p>`
      : "") +
    (more.length ? `<h3 class="rm-k">Also explained in</h3><ul class="side-list">${more.map(li).join("")}</ul>` : "") +
    (guide
      ? `<p class="rm-g">New to Oregon school funding? Start with the guide <a href="${guide.url}">${esc(guide.title)}</a>.</p>`
      : "") +
    `</section>`
  );
}

export function glossaryPages(ctx, pages) {
  const { glossaryAll } = ctx;
  // Glossary: one page per row of glossary.csv (search returns terms), and a list of them all
  const slugs = new Set();
  for (const g of glossaryAll) {
    const slug = termSlug(g.term);
    if (slugs.has(slug)) throw new Error(`glossary.csv: two terms make the page /glossary/${slug}/`);
    slugs.add(slug);
    const p = new Page(ctx, `glossary:${slug}`, `/glossary/${slug}/`, termTitle(g));
    p.term = g;
    p.body = p.render(`# ${termTitle(g)}\n\n${g.definition} ${g.source}`, "glossary.csv");
    p.line = g.tooltip || clip(plain(g.definition), 160);
    p.description = describe(g);
    p.body += readMore(ctx.entities, g);
    p.sourceFile = "analysis/glossary.csv";
    pages.push(p);
  }
  const glossaryPage = new Page(ctx, "glossary", "/glossary/", "Glossary");
  {
    // One box per first letter (digits under #), with an A-Z bar; a letter with no terms shows greyed, not linked
    const byLetter = Object.groupBy(
      [...glossaryAll].sort((a, b) => a.term.localeCompare(b.term, "en", { sensitivity: "base" })),
      (g) => (/[A-Z]/i.test(g.term[0]) ? g.term[0].toUpperCase() : "#"),
    );
    // The line under a term (#414): its tooltip without the "ADM: average daily membership," the title already shows,
    // else the start of its definition
    const listLine = (g) => {
      const cut = (x) => (termTitle(g) !== g.term ? stripName(g, x) : x);
      const t = cut(g.tooltip) || cut(clip(plain(g.definition), 160));
      return t[0].toUpperCase() + t.slice(1);
    };
    const letters = ["#", ..."ABCDEFGHIJKLMNOPQRSTUVWXYZ"];
    const id = (l) => (l === "#" ? "letter-num" : `letter-${l.toLowerCase()}`);
    glossaryPage.body =
      `<p>${glossaryAll.length} terms and abbreviations. Pick a letter to jump to it.</p>` +
      `<nav class="az" aria-label="Glossary by letter"><ul>${letters
        .map((l) =>
          byLetter[l]
            ? `<li><a href="#${id(l)}">${l === "#" ? '#<span class="vh"> Numbers</span>' : l}</a></li>`
            : `<li aria-hidden="true"><span>${l}</span></li>`,
        )
        .join("")}</ul></nav>` +
      letters
        .filter((l) => byLetter[l])
        .map(
          (l) =>
            `<section class="box letter" aria-labelledby="${id(l)}"><h2 id="${id(l)}">${l === "#" ? '<span aria-hidden="true">#</span><span class="vh">Numbers</span>' : l}</h2><ul class="glossary-list">${byLetter[
              l
            ]
              .map(
                (g) =>
                  `<li><a href="/glossary/${termSlug(g.term)}/">${esc(termTitle(g))}</a><p>${esc(listLine(g))}</p></li>`,
              )
              .join("")}</ul><p class="to-top"><a href="#content">Back to top</a></p></section>`,
        )
        .join("");
  }
  glossaryPage.sourceFile = "analysis/glossary.csv";
  Object.assign(glossaryPage, {
    seo: "Glossary of Oregon school funding terms",
    description:
      "Plain-language definitions of the abbreviations and budget terms used on this site: SSF, CSL, QEM, JPEA, ESF, biennium, kicker and more, each cited.",
  });
  pages.push(glossaryPage);
}
