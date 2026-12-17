// pattern: functional core
import { SITE } from "./_includes/site.js";

export const data = { permalink: "/robots.txt" };
export const render = () => `User-agent: *\nAllow: /\n\nSitemap: ${SITE}/sitemap.xml\n`;
