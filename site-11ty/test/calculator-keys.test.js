// A new weight must reach every place the calculator keeps one. Every check below is derived from KEYS
// (src/assets/ssf-formula.js), so adding a key makes a failure name the place that doesn't have it yet.
// The checklist is in README.md, "Changing the formula calculator". Runs on the real data in analysis/data.
import assert from "node:assert/strict";
import fs from "node:fs";
import { describe, it } from "node:test";
import { parse } from "csv-parse/sync";
import { COLUMN_NOTES } from "../src/_includes/archive/pages/calculator-columns.js";
import { formulaModel } from "../src/_includes/archive/pages/tools.js";
import { csvFile } from "../src/assets/calculator-csv.js";
import { LABELS, studentsHtml } from "../src/assets/calculator-view.js";
import { KEYS, LAW_CAP } from "../src/assets/ssf-formula.js";

const text = (rel) => fs.readFileSync(new URL(rel, import.meta.url), "utf8");
const DATA = "../../analysis/data/";
const csv = (f) => parse(text(`${DATA}${f}`), { columns: true });
const tables = {
  "ssf_districts_2026-27.csv": csv("ssf_districts_2026-27.csv"),
  "ssf_statewide_2026-27.csv": csv("ssf_statewide_2026-27.csv"),
  "district_ids.csv": [],
};
const model = formulaModel(tables);
const YEARS = ["cur", "prior"];
// the keys a list in a source file names, for the two lists that can only be read from the file's text
const listIn = (src, re) => [...src.match(re)[1].matchAll(/"(\w+)"/g)].map((m) => m[1]);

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
        `tools.js formulaModel: weights.${k} (and its row in ssf_statewide_2026-27.csv)`,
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
    const { text: out } = csvFile(model, model.weights, LAW_CAP);
    const header = parse(out, { columns: true, to: 1 })[0] ?? {};
    const cols = Object.keys(header);
    for (const k of KEYS) {
      const want = [`weight_${k}`, `weight_${k}_dept`, ...(k === "sped" ? [] : YEARS.map((y) => `${k}_dept_${y}`))];
      for (const c of want) assert.ok(cols.includes(c), `calculator-csv.js COLUMNS: ${c}`);
    }
  });

  it("the method page describes each of those columns", () => {
    const notes = COLUMN_NOTES["ssf-calculation-2026-27-current-law.csv"];
    for (const k of KEYS) {
      const want = [`weight_${k}`, `weight_${k}_dept`, ...(k === "sped" ? [] : YEARS.map((y) => `${k}_dept_${y}`))];
      for (const c of want) assert.ok(notes[c], `calculator-columns.js: no description for ${c} (BY, GROUP, COUNTED)`);
    }
  });

  it("the students table has a row for each key", () => {
    const html = studentsHtml(model.districts[0], model.weights);
    for (const k of KEYS) assert.ok(html.includes(`>${LABELS[k]}`), `calculator-view.js studentsHtml: a row for ${k}`);
  });

  // The next two read source text because the lists are inside the build's modules; each is a hand list, so it must equal KEYS.
  it("calculator-columns.js BY lists the keys", () => {
    const by = listIn(text("../src/_includes/archive/pages/calculator-columns.js"), /const BY = \[(.*?)\]/);
    assert.deepEqual([...by].sort(), [...KEYS].sort(), "calculator-columns.js BY");
  });

  it("the page has a weight box for each key", () => {
    // tools.js FIELDS holds every key's box but small, which has its own box (smallField)
    const src = text("../src/_includes/archive/pages/tools.js");
    const fields = [...src.matchAll(/^\s+\["(\w+)", "each /gm)].map((m) => m[1]);
    assert.deepEqual([...fields, "small"].sort(), [...KEYS].sort(), "tools.js FIELDS (and smallField)");
  });
});
