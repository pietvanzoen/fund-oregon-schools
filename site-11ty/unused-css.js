// Fails when site.css has a selector that no built page and no site script uses (run after `npx eleventy`).
import { PurgeCSS } from "purgecss";

const [result] = await new PurgeCSS().purge({
  css: ["_site/assets/site.css"],
  // the built pages, plus every script, since page scripts and the build write class names into markup at run time
  content: ["_site/**/*.html", "src/**/*.js", "eleventy.config.js"],
  safelist: {
    // h4: Markdown in analysis/ can produce it though no page does yet
    standard: ["h4"],
    // style names that a visual's YAML may pick (bars.js builds them from `style`), used or not
    greedy: [/^viz-(swatch|seg|row)--/],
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
