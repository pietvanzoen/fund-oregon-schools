// The glossary: a page for each term and the list of them.

import { esc } from "../../../assets/html.js";
import { glossaryAll } from "../data.js";
import { ctx, termTitle } from "../entities.js";
import { clip, plain, termSlug } from "../format.js";
import { Page } from "../page.js";

export function glossaryPages(pages) {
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
    p.description = clip(plain(g.definition).replace(/\s+/g, " ").trim(), 160);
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
    const re = (t) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const listLine = (g) => {
      const lead = new RegExp(`^(${re(g.term)}:\\s*)?(${re(g.full_name || g.term)}(\\s*[:,]\\s*|$))?`, "i");
      const cut = (x) => (termTitle(g) !== g.term ? x.replace(lead, "") : x);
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
