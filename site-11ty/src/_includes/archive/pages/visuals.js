// pattern: functional core
// The visual pages and the shell of the /visuals/ list (finish.js fills its body).

import { buildCiteCard } from "../cite.js";
import { Page } from "../page.js";
import { findVisualTags } from "../visuals/index.js";

export function buildVisualPages(ctx, pages) {
  const { visuals } = ctx;
  // Visuals: one page each, with the visual, its text version, its sources and (in the side column) the pages that use it
  for (const v of Object.values(visuals)) {
    const p = new Page(ctx, `visual:${v.id}`, `/visuals/${v.id}/`, v.title);
    // One line per document, with a chip for each page cited
    const docs = new Map();
    for (const t of findVisualTags(ctx, v)) {
      const [, k, b] = t.match(/^\[(\w+):(.+)\]$/);
      const key = k === "SRC" ? `SRC:${b.split(/\s+p\./)[0]}` : `${k}:${b}`;
      if (!docs.has(key)) docs.set(key, [buildCiteCard(ctx, k, b).title, []]);
      docs.get(key)[1].push(t);
    }
    const sources = [...docs.values()].map(([title, tags]) => `- ${title} ${tags.join(" ")}`);
    p.body = p.render(
      `# ${v.title}\n\n<!-- site: visual ${v.id} -->\n\n## Sources\n\n${sources.join("\n")}\n`,
      `visuals/${v.id}.json`,
    );
    Object.assign(p, { description: v.description, sourceFile: `analysis/visuals/${v.id}.json`, boxes: true });
    pages.push(p);
  }
  // The list is filled once backlinks are known: each visual under the first page that shows it (see below)
  const visualsPage = new Page(ctx, "visuals", "/visuals/", "Charts and diagrams");
  Object.assign(visualsPage, {
    sourceFile: "analysis/visuals",
    seo: "Charts and diagrams of Oregon school funding",
    description: "Every chart and diagram on this site, each with a text version and the documents it's drawn from.",
  });
  pages.push(visualsPage);
}
