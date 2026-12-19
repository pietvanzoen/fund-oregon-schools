// The students table's ADMw total against the step table's, on the frozen copy of the 2026-27 data (fixtures/golden/):
// each district's counts times the weights in use must give the step table's "ADMw, year" within 0.02 at every setting.
import assert from "node:assert/strict";
import fs from "node:fs";
import { describe, it } from "node:test";
import { parse } from "csv-parse/sync";
import { buildFormulaModel } from "../src/_includes/archive/pages/tools.js";
import { computeAdmwFromCounts, renderStudents } from "../src/assets/calculator-view.js";
import { computeResults } from "../src/assets/ssf-formula.js";

const read = (f) => parse(fs.readFileSync(new URL(`fixtures/golden/${f}`, import.meta.url)), { columns: true });
const model = buildFormulaModel({
  "ssf_districts_2026-27.csv": read("ssf_districts_2026-27.csv"),
  "ssf_statewide_2026-27.csv": read("ssf_statewide_2026-27.csv"),
  "district_ids.csv": [],
});
const SETTINGS = {
  "current law": [{}, 0.11],
  "el=0.6": [{ el: 0.6 }, 0.11],
  "all weights changed, 12% cap": [
    { sped: 1.3, el: 0.7, poverty: 0.4, foster_nd: 0.3, pregnant_parenting: 0.5, small: 1.5 },
    0.12,
  ],
  "no cap": [{ sped: 1.5 }, Infinity],
};

describe("the students table's ADMw", () => {
  for (const [name, [w, cap]] of Object.entries(SETTINGS)) {
    const weights = { ...model.weights, ...w };
    const { rows } = computeResults(model, weights, cap);
    it(`equals the step table's ADMw in both years for every district at ${name}`, () => {
      for (const [i, d] of model.districts.entries())
        for (const y of /** @type {const} */ (["cur", "prior"])) {
          const mine = computeAdmwFromCounts(d, y, weights, cap);
          assert.ok(Math.abs(mine - rows[i].admwNew[y]) <= 0.02, `${d.name} ${y}: ${mine} vs ${rows[i].admwNew[y]}`);
        }
    });
  }
  it("keeps poverty apart from foster care and neglected and delinquent", () => {
    // Klamath Falls City Schools prints 543.22 in poverty and 68.00 in foster care or neglected and delinquent
    // facilities in 2026-27, and 518.05 and 68.00 in 2025-26
    const d = model.districts.find((x) => x.name === "Klamath Falls City Schools");
    assert.deepEqual([d.counts.cur.poverty, d.counts.cur.foster_nd], [543.22, 68]);
    assert.deepEqual([d.counts.prior.poverty, d.counts.prior.foster_nd], [518.05, 68]);
    assert.deepEqual([model.weights.poverty, model.weights.foster_nd], [0.25, 0.25]);
  });
  it("shows post-graduate scholars for the two districts that have them, and no one else", () => {
    const shown = model.districts.filter((d) => renderStudents(d, model.weights).includes("Post-graduate scholars"));
    assert.deepEqual(shown.map((d) => d.name).sort(), ["Greater Albany Public SD 8J", "South Umpqua SD 19"]);
  });
});
