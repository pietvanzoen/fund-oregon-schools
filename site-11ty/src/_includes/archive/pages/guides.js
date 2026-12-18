// pattern: functional core
// The guide pages and the /guides/ list.

import { escapeHtml } from "../../../assets/html.js";
import { Page } from "../page.js";

export function buildGuidePages(ctx, pages) {
  const { guideFiles, entities } = ctx;
  for (const f of guideFiles) {
    const e = entities[`guide:${f.slice(0, -3)}`];
    const p = new Page(ctx, `guide:${f.slice(0, -3)}`, e.url, e.title);
    p.summaryHtml = e.summary && p.render(e.summary, `guides/${f}`);
    p.body = p.render(e.text, `guides/${f}`);
    // "Last updated" counts the topics its steps are built from
    const files = [`analysis/guides/${f}`, ...e.topics.map((t) => `analysis/topics/${t}.md`)];
    Object.assign(p, {
      summary: e.summary,
      line: e.summary,
      seo: e.seo,
      description: e.description,
      sourceFile: files,
    });
    p.boxes = true;
    pages.push(p);
  }
  {
    const p = new Page(ctx, "guides", "/guides/", "Guides");
    p.body = `<ul class="topic-list box">${guideFiles
      .map((f) => {
        const id = p.card(`guide:${f.slice(0, -3)}`, entities[`guide:${f.slice(0, -3)}`]);
        const e = entities[id];
        return `<li><a class="list-link" href="${e.url}" data-card="${id}">${escapeHtml(e.title)}</a><p>${escapeHtml(e.description)}</p></li>`;
      })
      .join("")}</ul>`;
    Object.assign(p, {
      sourceFile: "analysis/guides",
      seo: "Guides to Oregon school funding",
      description:
        "Step-by-step walkthroughs of Oregon K-12 funding, each step linked to the topic page that holds its evidence.",
    });
    pages.push(p);
  }
}
