// Golden cases for the formula calculator (#483): 10 districts at 5 settings on the real 2026-27 data. The expected
// grants come from a second implementation (an independent Python recomputation written without reading the
// JavaScript), not from hand work; the hand-worked cases are in ssf-formula.test.js. The two agree within 1 cent
// except at a 12% cap, where the Python leaves the scaled special education count unrounded (js_minus_py, up to $43):
// those rows expect grant_js, ssf-formula.js's grant when the cases were made, so they only catch a change.
import assert from "node:assert/strict";
import fs from "node:fs";
import { it } from "node:test";
import { load } from "../src/_includes/archive/load.js";
import { formulaModel } from "../src/_includes/archive/pages/tools.js";
import { calculate } from "../src/assets/ssf-formula.js";

const model = formulaModel(load().data);
const [head, ...lines] = fs
  .readFileSync(new URL("fixtures/golden-cases.csv", import.meta.url), "utf8")
  .trim()
  .split("\n")
  .map((l) => l.split(/,(?=(?:[^"]*"[^"]*")*[^"]*$)/).map((c) => c.replace(/^"|"$/g, "")));
const cases = lines.map((l) => Object.fromEntries(head.map((h, i) => [h, l[i]])));
const ALL3 = { sped: 3, el: 3, poverty: 3, pregnant_parenting: 3 };
const SETTINGS = {
  "current law": [{}],
  "el=0.6": [{ el: 0.6 }],
  "small=2": [{ small: 2 }],
  "cap=12%": [{}, 0.12],
  "all weights 3, no cap": [ALL3, Infinity],
};

for (const [name, [w, cap]] of Object.entries(SETTINGS)) {
  const r = calculate(model, { ...model.weights, ...w }, cap);
  it(`gives the recomputed grants at ${name}`, () => {
    const these = cases.filter((c) => c.weight_set === name);
    assert.equal(these.length, 10);
    for (const c of these) {
      const row = r.rows.find((x) => x.id === c.id);
      const expected = Number(cap === 0.12 ? c.grant_js : c.grant_recompute_py);
      assert.ok(Math.abs(row.grant - expected) <= 0.01, `${c.district}: ${row.grant}, expected ${expected}`);
    }
  });
}
