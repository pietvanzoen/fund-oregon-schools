// Builds the real archive and names every builder or visual that throws and every page without a description, so
// one bad file doesn't hide the next (#433). The site build stays the full check.
import assert from "node:assert/strict";
import { it } from "node:test";
import { BUILDERS, context } from "../src/_includes/archive/build.js";
import { load } from "../src/_includes/archive/load.js";
import { visualHtml } from "../src/_includes/archive/visuals/index.js";

const ctx = context(load());

const fails = (items, run) =>
  items.flatMap((x) => {
    try {
      run(x);
      return [];
    } catch (e) {
      return [`${x.name || x}: ${e.message}`];
    }
  });

// Builders that make one page per file run one file at a time; the rest run once each
const EACH = { topicPages: "topicFiles", guidePages: "guideFiles" };
const runs = BUILDERS.flatMap((b) =>
  EACH[b.name]
    ? ctx[EACH[b.name]].map((f) => ({
        name: `${b.name} ${f}`,
        run: (pages) => b({ ...ctx, [EACH[b.name]]: [f] }, pages),
      }))
    : [{ name: b.name, run: (pages) => b(ctx, pages) }],
);
const pages = [];
const errors = fails(runs, (r) => r.run(pages));

it("runs every page builder", () => {
  assert.deepEqual(errors, []);
});

it("draws every visual, on its own page and embedded", () => {
  assert.deepEqual(
    fails(Object.keys(ctx.visuals), (id) => visualHtml(ctx, id, true) + visualHtml(ctx, id, false)),
    [],
  );
});

it("gives every indexable page a description", () => {
  assert.deepEqual(
    pages.filter((p) => !p.noindex && !(p.description || p.summary)).map((p) => p.url),
    [],
  );
});
