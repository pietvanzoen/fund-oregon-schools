// pattern: functional core
// Every page but search and 404, for search engines
import { SITE } from "./_includes/site.js";

export const data = { permalink: "/sitemap.xml" };
export function render({ archive }) {
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${["/", ...archive.pages.filter((p) => !p.noindex).map((p) => p.url)].map((u) => `<url><loc>${SITE}${u}</loc></url>`).join("\n")}
</urlset>
`;
}
