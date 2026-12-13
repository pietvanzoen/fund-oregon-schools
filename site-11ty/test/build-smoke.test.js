// Builds the real archive and names every builder or visual that throws and every page without a description, so
// one bad file doesn't hide the next (#433). The site build stays the full check.
import assert from "node:assert/strict";
import { it } from "node:test";
import { BUILDERS } from "../src/_includes/archive/build.js";
import { visuals } from "../src/_includes/archive/data.js";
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

// Each builder runs on its own, so one that throws doesn't hide the pages of the rest
const pages = [];
const errors = fails(BUILDERS, (b) => b(pages));

it("runs every page builder", () => {
  assert.deepEqual(errors, []);
});

it("draws every visual, on its own page and embedded", () => {
  assert.deepEqual(
    fails(Object.keys(visuals), (id) => visualHtml(id, true) + visualHtml(id, false)),
    [],
  );
});

it("gives every page a description", () => {
  assert.deepEqual(
    pages.filter((p) => !(p.description || p.summary)).map((p) => p.url),
    [],
  );
});
