// pattern: imperative shell
// Fails when site.css has a selector that no built page and no site script uses (run after `npx eleventy`).
import { PurgeCSS } from "purgecss";

const [result] = await new PurgeCSS().purge({
  css: ["_site/assets/site.css"],
  // the built pages, plus every script, since page scripts and the build write class names into markup at run time
  content: ["_site/**/*.html", "src/**/*.js", "eleventy.config.js"],
  safelist: {
    // h4: Markdown in analysis/ can produce it though no page does yet
    standard: ["h4"],
    // class names the visuals build from data (a style, a kind, a series or part number), used today or not
    greedy: [
      /^viz-(swatch|seg|row)--/, // bars.js: `style`
      /^viz-(bars|calendar|conditions|flow|line|pie|sankey|steps)$/, // index.js: `kind`
      /^viz-line-s\d$/, // line.js: series number
      /^steps-(final|result)$/, // steps.js: row `style`
      /^steps-seg--\d$/, // steps.js: part number
    ],
  },
  rejected: true,
});
if (result.rejected.length) {
  console.error(
    `Unused CSS in src/assets/site.css (delete it, or safelist it in unused-css.js with a why):\n${result.rejected.join("\n")}`,
  );
  process.exit(1);
}
console.log("No unused CSS selectors.");
