// pattern: functional core
// Builds the site data in today's push order: every page, then the layout pass, the home page and nav.

import { buildIndex } from "./data.js";
import { buildRegistry } from "./entities.js";
import { updatePages } from "./finish.js";
import { buildGlossaryPages } from "./pages/glossary.js";
import { buildGuidePages } from "./pages/guides.js";
import { buildHome } from "./pages/home.js";
import { buildListPages } from "./pages/lists.js";
import { buildPeoplePages } from "./pages/people.js";
import { buildToolPages } from "./pages/tools.js";
import { buildTopicPages, buildTopicsListPage } from "./pages/topics.js";
import { buildVisualPages } from "./pages/visuals.js";

// Each pushes its pages, in the order the site lists them
export const BUILDERS = [
  buildTopicPages,
  buildPeoplePages,
  buildGlossaryPages,
  buildVisualPages,
  buildToolPages,
  buildGuidePages,
  buildTopicsListPage,
  buildListPages,
];

// The indexed archive and its registry: what every module takes
export function buildContext(archive) {
  const ctx = buildIndex(archive);
  return Object.assign(ctx, buildRegistry(ctx));
}

export function build(archive) {
  const ctx = buildContext(archive);
  const { entities, people, profiles, topicFiles } = ctx;
  const pages = [];
  for (const b of BUILDERS) b(ctx, pages);
  updatePages(ctx, pages);

  const home = buildHome(ctx);

  const nav = {
    topics: topicFiles.map((f) => entities[`topic:${f.slice(0, -3)}`]),
    people: people.map((r) => ({
      ...entities[`person:${r.id}`],
      stub: !profiles[r.id],
    })),
  };

  return {
    files: ctx.files,
    pages: pages.map((p) => ({
      url: p.url,
      title: p.title,
      html: p.html,
      aside: p.aside,
      meta: p.meta,
      back: p.back,
      description: p.description || p.summary || "",
      stub: !!p.stub,
      noindex: !!p.noindex,
      seo: p.seo || "",
      wide: !!p.wide,
      module: p.module || "",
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
