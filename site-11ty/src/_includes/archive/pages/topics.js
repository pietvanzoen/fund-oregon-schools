// pattern: functional core
// The topic pages and the /topics/ list.

import { esc } from "../../../assets/html.js";
import { TOPIC_GROUPS } from "../entities.js";
import { numberTiles, Page } from "../page.js";

export function topicPages(ctx, pages) {
  const { topicFiles, entities } = ctx;
  for (const f of topicFiles) {
    const e = entities[`topic:${f.slice(0, -3)}`];
    const p = new Page(ctx, `topic:${f.slice(0, -3)}`, e.url, e.title);
    p.summaryHtml = e.summary && p.render(e.summary, `topics/${f}`); // before the body: the summary comes first on the page
    p.body = p.render(numberTiles(e.text), `topics/${f}`);
    Object.assign(p, { summary: e.summary, line: e.summary, seo: e.seo, description: e.description });
    p.sourceFile = `analysis/topics/${f}`;
    const up = entities[e.parent];
    if (up)
      p.crumbs = [
        ["Home", "/"],
        ["Topics", "/topics/"],
        [up.seo || up.title, up.url],
      ];
    pages.push(p);
  }
}

export function topicsListPage(ctx, pages) {
  const { entities, topicOrder } = ctx;
  // Topics: the list the old placeholder home page held, now its own page
  const topicsPage = new Page(ctx, "topics", "/topics/", "Topics");
  topicsPage.body = Object.entries(TOPIC_GROUPS)
    .map(
      ([group, lede]) =>
        `<h2>${esc(group)}</h2><p class="list-lede">${esc(lede)}</p><ul class="topic-list box">${topicOrder
          .filter((id) => entities[id].group === group && !entities[id].parent)
          .map((id) => {
            const e = entities[id];
            topicsPage.card(id, e);
            const parts = topicOrder.filter((k) => entities[k].parent === id);
            for (const k of parts) topicsPage.card(k, entities[k]);
            const more = parts.length
              ? `<p class="parts-label" id="${id.slice(6)}-parts">In more depth</p><ul class="parts" aria-labelledby="${id.slice(6)}-parts">${parts
                  .map((k) => `<li><a href="${entities[k].url}" data-card="${k}">${esc(entities[k].title)}</a></li>`)
                  .join("")}</ul>`
              : "";
            return `<li><a class="list-link" href="${e.url}" data-card="${id}">${esc(e.title)}</a><p>${esc(e.lines[0])}</p>${more}</li>`;
          })
          .join("")}</ul>`,
    )
    .join("");
  topicsPage.sourceFile = "analysis/topics";
  Object.assign(topicsPage, {
    seo: "Oregon K-12 funding topics",
    description:
      "Cited explainers on Oregon school funding: the State School Fund formula, the Quality Education Model, the school reserve, online charters, results and more.",
  });
  pages.push(topicsPage);
}
