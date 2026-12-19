// Golden cases for the formula calculator (#483): 10 districts at 5 settings, on a frozen copy of the 2026-27 data
// (fixtures/golden/, from analysis/data at dadb6af) so a data refresh doesn't break them. The expected
// grants come from a second implementation (an independent Python recomputation written without reading the
// JavaScript), not from hand work; the hand-worked cases are in ssf-formula.test.js. The two agree within 1 cent
// except at a 12% cap, where the Python leaves the scaled special education count unrounded (js_minus_py, up to $43):
// those rows expect grant_js, ssf-formula.js's grant when the cases were made, so they only catch a change.
import assert from "node:assert/strict";
import fs from "node:fs";
import { it } from "node:test";
import { parse } from "csv-parse/sync";
import { buildFormulaModel } from "../src/_includes/archive/pages/tools.js";
import { computeResults } from "../src/assets/ssf-formula.js";

const csv = (f) => parse(fs.readFileSync(new URL(`fixtures/golden/${f}`, import.meta.url)), { columns: true });
const DATA = ["ssf_districts_2026-27.csv", "ssf_statewide_2026-27.csv"];
// no district_ids.csv: the locale only groups the page's tables
const model = buildFormulaModel({ ...Object.fromEntries(DATA.map((f) => [f, csv(f)])), "district_ids.csv": [] });
const cases = csv("golden-cases.csv");
const ALL3 = { sped: 3, el: 3, poverty: 3, foster_nd: 3, pregnant_parenting: 3 };
const SETTINGS = {
  "current law": [{}],
  "el=0.6": [{ el: 0.6 }],
  "small=2": [{ small: 2 }],
  "cap=12%": [{}, 0.12],
  "all weights 3, no cap": [ALL3, Infinity],
};

for (const [name, [w, cap]] of Object.entries(SETTINGS)) {
  const r = computeResults(model, { ...model.weights, ...w }, cap);
  it(`gives the recomputed grants at ${name}`, () => {
    const these = cases.filter((c) => c.weight_set === name);
    assert.equal(these.length, 10);
    for (const c of these) {
      const row = r.rows.find((x) => x.id === c.id);
      const expected = Number(name === "cap=12%" ? c.grant_js : c.grant_recompute_py);
      assert.ok(Math.abs(row.grant - expected) <= 0.01, `${c.district}: ${row.grant}, expected ${expected}`);
    }
  });
}
