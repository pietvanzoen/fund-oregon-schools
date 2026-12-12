// Builds the real archive and names every builder or visual that throws and every page without a description, so
// one bad file doesn't hide the next (#433). The site build stays the full check.
import assert from "node:assert/strict";
import { it } from "node:test";
import { BUILDERS, build } from "../src/_includes/archive/build.js";
import { ctx } from "../src/_includes/archive/entities.js";
import { visualHtml } from "../src/_includes/archive/visuals/index.js";

const fails = (items, run) =>
  items.flatMap((x) => {
    try {
      run(x);
      return [];
    } catch (e) {
      return [`${x.name || x}: ${e.message}`];
    }
  });

it("runs every page builder", () => {
  assert.deepEqual(
    fails(BUILDERS, (b) => b(ctx, [])),
    [],
  );
});

it("draws every visual, on its own page and embedded", () => {
  assert.deepEqual(
    fails(Object.keys(ctx.visuals), (id) => visualHtml(ctx, id, true) + visualHtml(ctx, id, false)),
    [],
  );
});

it("gives every page a description", () => {
  const { pages } = build();
  assert.deepEqual(
    pages.filter((p) => !p.description).map((p) => p.url),
    [],
  );
});
