// Builds the site data in today's push order: every page, then the layout pass, the home page and nav.

import fs from "node:fs";
import path from "node:path";
import { entities } from "./entities.js";
import { finish } from "./finish.js";
import { people, ROOT, topicFiles } from "./load.js";
import { glossaryPages } from "./pages/glossary.js";
import { guidePages } from "./pages/guides.js";
import { buildHome } from "./pages/home.js";
import { listPages } from "./pages/lists.js";
import { peoplePages } from "./pages/people.js";
import { toolPages } from "./pages/tools.js";
import { topicPages, topicsListPage } from "./pages/topics.js";
import { visualPages } from "./pages/visuals.js";

export function build() {
  const pages = [];
  topicPages(pages);
  peoplePages(pages);
  glossaryPages(pages);
  visualPages(pages);
  toolPages(pages);
  guidePages(pages);
  topicsListPage(pages);
  listPages(pages);
  finish(pages);

  const home = buildHome();

  const nav = {
    topics: topicFiles.map((f) => entities[`topic:${f.slice(0, -3)}`]),
    people: people.map((r) => ({
      ...entities[`person:${r.id}`],
      stub: !fs.existsSync(path.join(ROOT, `analysis/people/${r.id}.md`)),
    })),
  };

  return {
    pages: pages.map((p) => ({
      url: p.url,
      title: p.title,
      html: p.html,
      aside: p.aside,
      meta: p.meta,
      back: p.back,
      description: p.description || p.summary || "",
      stub: !!p.stub,
      seo: p.seo || "",
      wide: !!p.wide,
      script: p.script || "",
      crumbs: p.crumbs
        ? p.crumbs
        : p.id.startsWith("topic:")
          ? [
              ["Home", "/"],
              ["Topics", "/topics/"],
            ]
          : [["Home", "/"]],
      search: p.kind ? { kind: p.kind, line: p.line || "" } : null,
      cardKind: p.cardKind,
      cards: Object.fromEntries(
        Object.entries(p.cards).map(([k, c]) => [
          k,
          {
            kind: c.kind,
            icon: c.icon,
            title: c.title,
            url: c.url,
            external: !!c.external,
            lines: c.lines.filter(Boolean),
            also: c.also,
            pages: c.pages,
            items: c.items,
          },
        ]),
      ),
    })),
    nav: { topics: nav.topics.map(({ text, ...t }) => t), people: nav.people },
    home: {
      title: home.title,
      hero: home.hero,
      description:
        "Oregon school funding in plain words: where the money comes from, how it's shared, who decides and how to check each fact.",
      html: home.html,
      meta: home.meta,
      cards: Object.fromEntries(
        Object.entries(home.cards).map(([k, c]) => [
          k,
          {
            kind: c.kind,
            icon: c.icon,
            title: c.title,
            url: c.url,
            external: !!c.external,
            lines: c.lines.filter(Boolean),
            also: c.also,
            pages: c.pages,
            items: c.items,
          },
        ]),
      ),
    },
  };
}
