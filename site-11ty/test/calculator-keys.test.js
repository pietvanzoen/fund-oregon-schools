// A new weight must reach every place the calculator keeps one. Every check below is derived from KEYS
// (src/assets/ssf-formula.js) or compares a hand list with it, so adding a key makes a failure name the place that
// doesn't have it yet (the CSV check guards against a hand list replacing KEYS there).
// The checklist is in README.md, "Changing the formula calculator". Runs on the real data in analysis/data.
import assert from "node:assert/strict";
import fs from "node:fs";
import { describe, it } from "node:test";
import { parse } from "csv-parse/sync";
import { build } from "../src/_includes/archive/build.js";
import { load } from "../src/_includes/archive/load.js";
import { BY, COLUMN_NOTES } from "../src/_includes/archive/pages/calculator-columns.js";
import { buildFormulaModel, FIELDS } from "../src/_includes/archive/pages/tools.js";
import { buildCsvFile } from "../src/assets/calculator-csv.js";
import { getWeightBounds, readWeights } from "../src/assets/calculator-results.js";
import { LABELS, renderStudents } from "../src/assets/calculator-view.js";
import { KEYS, LAW_CAP } from "../src/assets/ssf-formula.js";

const text = (rel) => fs.readFileSync(new URL(rel, import.meta.url), "utf8");
const DATA = "../../analysis/data/";
const csv = (f) => parse(text(`${DATA}${f}`), { columns: true });
const tables = {
  "ssf_districts_2026-27.csv": csv("ssf_districts_2026-27.csv"),
  "ssf_statewide_2026-27.csv": csv("ssf_statewide_2026-27.csv"),
  "district_ids.csv": [],
};
const model = buildFormulaModel(tables);
const YEARS = ["cur", "prior"];
// the CSV columns each key has: its weight at the calculation and the department's, and the department's counts
const columnsOf = (k) => [`weight_${k}`, `weight_${k}_dept`, ...YEARS.map((y) => `${k}_dept_${y}`)];

describe("every weight key reaches every place", () => {
  it("LABELS names each key and nothing else", () => {
    const have = Object.keys(LABELS);
    assert.deepEqual(
      KEYS.filter((k) => !have.includes(k)),
      [],
      "calculator-view.js LABELS is missing a key",
    );
    assert.deepEqual(
      have.filter((k) => !KEYS.includes(k)),
      [],
      "calculator-view.js LABELS has a key KEYS doesn't",
    );
  });

  it("the model has a finite weight for each key", () => {
    for (const k of KEYS) {
      assert.ok(
        Number.isFinite(model.weights[k]),
        `tools.js buildFormulaModel: weights.${k} (and its row in ssf_statewide_2026-27.csv)`,
      );
    }
  });

  it("each district's counts have a finite number for each key and year", () => {
    for (const k of KEYS) {
      for (const y of YEARS) {
        const bad = model.districts.filter((d) => !Number.isFinite(d.counts[y][k])).map((d) => d.name);
        assert.deepEqual(
          bad.slice(0, 3),
          [],
          `tools.js counts(): ${k}, ${y}: a column it reads is missing from ssf_districts_2026-27.csv (written by tools/parse_ssf_districts.py)`,
        );
      }
    }
  });

  it("the CSV writes the weight and department-count columns for each key", () => {
    const { text: out } = buildCsvFile(model, model.weights, LAW_CAP);
    const header = parse(out, { columns: true, to: 1 })[0] ?? {};
    const cols = Object.keys(header);
    for (const k of KEYS) {
      for (const c of columnsOf(k)) assert.ok(cols.includes(c), `calculator-csv.js COLUMNS: ${c}`);
    }
  });

  it("the method page describes each of those columns", () => {
    const notes = COLUMN_NOTES["ssf-calculation-2026-27-current-law.csv"];
    for (const k of KEYS) {
      for (const c of columnsOf(k))
        assert.ok(
          notes[c] && !notes[c].includes("undefined"),
          `calculator-columns.js: no usable description for ${c} (BY, GROUP, COUNTED): ${notes[c]}`,
        );
    }
  });

  it("the students table has a row for each key", () => {
    const html = renderStudents(model.districts[0], model.weights);
    for (const k of KEYS) assert.ok(html.includes(`>${LABELS[k]}`), `calculator-view.js studentsHtml: a row for ${k}`);
  });

  it("calculator-columns.js BY lists the keys", () => {
    assert.deepEqual([...BY].sort(), [...KEYS].sort(), "calculator-columns.js BY");
  });

  it("the page has a weight box for each key", () => {
    // small has its own box (smallField), so FIELDS holds every other key
    assert.deepEqual([...FIELDS.map(([k]) => k), "small"].sort(), [...KEYS].sort(), "tools.js FIELDS (and smallField)");
  });

  it("each key's boxes and readWeights use its getWeightBounds", () => {
    const page = build(load()).pages.find((p) => p.url === "/tools/formula-calculator/");
    const html = page.html + page.aside;
    for (const k of KEYS) {
      const [lo, hi] = getWeightBounds(k);
      assert.ok(lo < hi && model.weights[k] >= lo && model.weights[k] <= hi, `weightBounds(${k}) holds current law`);
      for (const id of [`w-${k}`, `d-${k}`])
        assert.match(html, new RegExp(`id="${id}"[^>]* min="${lo}" max="${hi}"`), `tools.js: box ${id}'s range`);
      const read = (v) => readWeights({ ...model.weights, [k]: v }, model.weights).invalid.includes(k);
      assert.deepEqual(
        [lo, hi, lo - 0.01, hi + 0.01].map(read),
        [false, false, true, true],
        `readWeights' range for ${k}`,
      );
    }
  });
});
