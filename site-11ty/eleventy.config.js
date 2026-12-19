// pattern: imperative shell
import fs from "node:fs";
import path from "node:path";
import * as pagefind from "pagefind";
import { CONTACT } from "./src/_includes/site.js";
import {
  encodeContact,
  findBrokenAnchors,
  findBrokenLinks,
  findMetaProblems,
  patchPagefindJs,
  toRelativeLinks,
} from "./src/_includes/site-checks.js";

// PREVIEW=1 writes relative links (dir/index.html) so the build works from any folder, e.g. a hosted preview
const PREVIEW = process.env.PREVIEW === "1";
// Every file under dir, as /-separated paths relative to it (site-checks.js resolves links with posix paths)
function findFiles(dir) {
  return fs
    .readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((f) => f.isFile())
    .map((f) => path.relative(dir, path.join(f.parentPath, f.name)).split(path.sep).join("/"));
}
// false for a page not written (cards outside CI)
function isHtml(page) {
  return String(page.outputPath).endsWith(".html");
}

export default function (cfg) {
  cfg.addPassthroughCopy("src/assets");
  cfg.addPassthroughCopy("src/CNAME"); // records the domain; an Actions deploy takes it from the repo's Pages settings

  // The contact address as entities (site-checks.js); "mailto:" stays literal for the link check below. shortcut: the address stays plain in the repo's README and
  // LICENSE-content.md on GitHub; move to a contact form only if Fastmail's spam filter and Screener stop coping.
  cfg.addTransform("encode-contact", function (html) {
    return isHtml(this.page) ? encodeContact(html, CONTACT) : html;
  });
  if (PREVIEW)
    cfg.addTransform("relative-links", function (html) {
      return isHtml(this.page) ? toRelativeLinks(html, this.page.url) : html;
    });

  cfg.on("eleventy.after", async ({ dir }) => {
    const out = dir.output;
    const files = findFiles(out);
    const pages = files
      .filter((f) => f.endsWith(".html"))
      .map((f) => ({ path: f, html: fs.readFileSync(path.join(out, f), "utf8") }));
    const broken = findBrokenLinks(pages, new Set(files), { cards: !!process.env.CI });
    if (broken.length) throw new Error(`Broken internal links:\n  ${broken.join("\n  ")}`);
    const lost = findBrokenAnchors(pages);
    if (lost.length) throw new Error(`Links to a #section the page doesn't have:\n  ${lost.join("\n  ")}`);
    const problems = findMetaProblems(pages);
    if (problems.length) throw new Error(problems.join("\n"));

    // Search index: Pagefind reads the built pages marked data-pagefind-body (topics, people, terms)
    const { index, errors } = await pagefind.createIndex();
    if (errors.length) throw new Error(`Pagefind: ${errors.join("; ")}`);
    const added = await index.addDirectory({ path: out });
    if (added.errors.length || !added.page_count)
      throw new Error(`Pagefind indexed ${added.page_count} pages: ${added.errors.join("; ")}`);
    const pf = path.join(out, "pagefind");
    const written = await index.writeFiles({ outputPath: pf });
    if (written.errors.length) throw new Error(`Pagefind: ${written.errors.join("; ")}`);
    await pagefind.close();
    // The site builds its own results UI, so Pagefind's bundled UIs aren't shipped
    for (const f of fs.readdirSync(pf)) if (/-ui\.(css|js)$/.test(f)) fs.rmSync(path.join(pf, f));
    // shortcut: the hosted preview serves only a fixed list of file types, so PREVIEW renames Pagefind's data files to
    // .wasm (served as bytes) and patches the paths in its scripts; drop this if the preview moves to a plain web host
    if (PREVIEW)
      for (const f of findFiles(pf)) {
        const p = path.join(pf, f);
        if (/\.(pf_\w+|pagefind)$/.test(f)) fs.renameSync(p, `${p}.wasm`);
        else if (/^pagefind(-worker)?\.js$/.test(path.basename(f)))
          fs.writeFileSync(p, patchPagefindJs(fs.readFileSync(p, "utf8"), path.basename(f)));
      }
    console.log(`[pagefind] indexed ${added.page_count} pages`);
  });

  return { dir: { input: "src", output: "_site" } };
}
