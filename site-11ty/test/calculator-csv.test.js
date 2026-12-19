// The calculation's CSV (src/assets/calculator-csv.js, #509): the file's rows, escaping, name and arithmetic, on the
// frozen copy of the 2026-27 data (fixtures/golden/) so a data refresh doesn't break the hand-worked values below.
import assert from "node:assert/strict";
import fs from "node:fs";
import { describe, it } from "node:test";
import { parse } from "csv-parse/sync";
import { buildFormulaModel } from "../src/_includes/archive/pages/tools.js";
import { buildCsvFile, formatCsvFileName, formatCsvText } from "../src/assets/calculator-csv.js";
import { buildWorkedExample } from "../src/assets/calculator-view.js";
import { computeResults, KEYS } from "../src/assets/ssf-formula.js";

const read = (f) => parse(fs.readFileSync(new URL(`fixtures/golden/${f}`, import.meta.url)), { columns: true });
const model = {
  ...buildFormulaModel({
    "ssf_districts_2026-27.csv": read("ssf_districts_2026-27.csv"),
    "ssf_statewide_2026-27.csv": read("ssf_statewide_2026-27.csv"),
    "district_ids.csv": [],
  }),
  date: "2026-11-16",
  url: "https://oregonedtrail.org/tools/formula-calculator/",
};
const LAW = model.weights;
const LAW_CAP = 0.11;
const num = (s) => (s === "" ? Number.NaN : Number(s));
// the file as rows of cells, by column name
const rowsOf = (text) => parse(text, { columns: true });
const byId = (rows, id) => rows.find((r) => r.id === id);
const near = (a, b, tol, what = "") => assert.ok(Math.abs(a - b) <= tol, `${what} ${a} is not ${b} (±${tol})`);

describe("formatCsvText", () => {
  it("quotes every text field and doubles quotation marks", () => {
    assert.equal(formatCsvText("Smith, SD"), '"Smith, SD"');
    assert.equal(formatCsvText('the "big" one'), '"the ""big"" one"');
  });
  it("puts an apostrophe before a leading = + - @ tab or CR, so a spreadsheet reads text, not a formula", () => {
    for (const c of ["=", "+", "-", "@", "\t", "\r"]) assert.equal(formatCsvText(`${c}1+1`), `"'${c}1+1"`);
    assert.equal(formatCsvText("a=b"), '"a=b"');
  });
});

describe("formatCsvFileName", () => {
  const name = (w = {}, cap = LAW_CAP) => formatCsvFileName(LAW, { ...LAW, ...w }, cap);
  it("says current law when nothing changed", () => assert.equal(name(), "ssf-calculation-2026-27-current-law.csv"));
  it("names only the settings that changed, in the form's order, then the cap", () => {
    assert.equal(name({ el: 0.6 }), "ssf-calculation-2026-27-el0.6.csv");
    assert.equal(name({ el: 0.6 }, 0.12), "ssf-calculation-2026-27-el0.6-cap12.csv");
    assert.equal(
      name({ small: 0.5, sped: 1.5, pregnant_parenting: 2 }),
      "ssf-calculation-2026-27-sped1.5-pp2-small0.5.csv",
    );
    assert.equal(name({ poverty: 0.123456 }), "ssf-calculation-2026-27-poverty0.123456.csv");
  });
  it("writes a cap alone, and no cap as nocap", () => {
    assert.equal(name({}, 0.2), "ssf-calculation-2026-27-cap20.csv");
    assert.equal(name({}, Infinity), "ssf-calculation-2026-27-nocap.csv");
    assert.equal(name({ el: 1 }, Infinity), "ssf-calculation-2026-27-el1-nocap.csv");
  });
});

describe("the current-law file", () => {
  const { name, text } = buildCsvFile(model, LAW, LAW_CAP);
  const rows = rowsOf(text);
  it("is named for current law", () => assert.equal(name, "ssf-calculation-2026-27-current-law.csv"));
  it("has a header and 197 districts plus Programs outside districts, 199 lines", () => {
    assert.equal(text.split("\n").length, 200); // 199 lines and the last line's end
    assert.equal(rows.length, 198);
    assert.equal(rows.at(-1).id, "outside");
    assert.equal(rows.at(-1).district, "Programs outside districts");
  });
  it("gives back every printed grant and General Purpose Grant within $0.05", () => {
    for (const r of rows.slice(0, -1)) {
      near(num(r.grant), num(r.grant_dept), 0.05, `${r.district}'s grant`);
      near(num(r.gpg), num(r.gpg_dept), 0.05, `${r.district}'s General Purpose Grant`);
    }
  });
  it("has Molalla River SD 35's steps, worked by hand", () => {
    // 4,458.25 x 3,002.2175 = 13,384,636.169375 weighted at its target; x 2.586196751366 = 34,615,302.58 General
    // Purpose Grant; + 2,240,000 transportation - 12,085,451.76 local revenue (no adjustment) = 24,769,850.82
    const r = byId(rows, "1925");
    assert.equal(r.district, "Molalla River SD 35");
    assert.equal(r.county, "Clackamas");
    assert.equal(r.ext_dept, "3002.2175");
    near(num(r.ext_new), 3002.2175, 1e-9);
    assert.equal(r.target, "4458.25");
    near(num(r.weighted_at_target), 13384636.169375, 0.001);
    assert.equal(r.ratio_dept, "2.586196751366");
    near(num(r.ratio), 2.586196751366, 1e-11);
    near(num(r.gpg), 34615302.58, 0.005);
    near(num(r.local_before_cap), 12085451.76, 1e-6);
    near(num(r.grant_before_floor), 24769850.82, 0.005);
    near(num(r.grant), 24769850.82, 0.005);
    near(num(r.change), 0, 0.005);
    assert.equal(r.grant_dept, "24769850.82");
    assert.equal(r.sped_dept_cur, "367.07"); // 272.47 counted plus 94.60 approved above the cap
    assert.equal(r.capped_cur, "272.47");
    assert.equal(r.child_cur, "445");
    assert.equal(r.sped_counted_cur, "367.07");
    assert.equal(r.added_cur, "0");
    assert.equal(r.admw_cur_new, "3002.22");
    assert.equal(r.admw_prior_new, "2992.92");
  });
  it("has each district's resident students and post-graduate scholars, and the year its extended ADMw uses", () => {
    const m = byId(rows, "1925");
    assert.equal(m.admr_cur, model.districts.find((d) => d.id === "1925").admr.cur.toString());
    assert.ok(num(m.admr_cur) > 1000 && num(m.admr_prior) > 1000);
    assert.equal(m.postgrad_cur, "0");
    assert.equal(m.ext_year, "2026-27"); // 3002.22 against 2992.92
    // South Umpqua SD 19 has post-graduate scholars in 2025-26 only, and its larger year is 2025-26
    const s = rows.find((r) => r.district === "South Umpqua SD 19");
    assert.ok(num(s.postgrad_prior) > 0);
    assert.equal(s.postgrad_cur, "0");
    assert.equal(rows.at(-1).ext_year, "");
  });
  it("names the larger year at your weights, which can differ from current law's", () => {
    // raising a weight enough moves some district's larger year; every district's ext_year is the larger of its two
    const changed = rowsOf(buildCsvFile(model, { ...LAW, el: 3 }, LAW_CAP).text).slice(0, -1);
    for (const r of changed) {
      const [cur, prior] = [num(r.admw_cur_new), num(r.admw_prior_new)];
      assert.equal(r.ext_year, cur > prior ? "2026-27" : prior > cur ? "2025-26" : "equal", r.district);
    }
    const lawYear = Object.fromEntries(rows.map((r) => [r.id, r.ext_year]));
    assert.ok(changed.some((r) => r.ext_year !== lawYear[r.id]));
  });
  it("has a $0-grant district's grant before the floor, below $0, and a grant of $0 (Jewell SD 8)", () => {
    // 4,471.75 x 246.4125 x ratio = 2,849,717.52; + 405,270 - (3,254,987.52 local - -962,596.67 adjustment) =
    // 2,849,717.52 + 405,270 - 4,217,584.19 = -962,596.67
    const r = byId(rows, "1934");
    assert.equal(r.district, "Jewell SD 8");
    assert.equal(r.local_revenue, "3254987.52");
    assert.equal(r.revenue_adjustment, "-962596.67");
    near(num(r.local_before_cap), 4217584.19, 1e-6);
    near(num(r.gpg), 2849717.52, 0.005);
    near(num(r.grant_before_floor), -962596.67, 0.01);
    assert.equal(r.grant, "0");
    assert.equal(r.grant_dept, "0");
    assert.equal(r.change, "0");
  });
  it("fills only the outside row's own columns", () => {
    // its count at $4,500: (pot - transportation) / ratio - sum of target x extended ADMw = outside_at_target
    const o = byId(rows, "outside");
    const filled = Object.entries(o)
      .filter(
        ([k, v]) =>
          v !== "" &&
          !k.startsWith("weight_") &&
          !/^(ratio|ratio_dept|cap|formula_total|transportation_total|outside_at_target|estimate_date|page_url|note)$/.test(
            k,
          ),
      )
      .map(([k]) => k);
    assert.deepEqual(filled, [
      "id",
      "district",
      "county",
      "target",
      "ext_new",
      "weighted_at_target",
      "gpg",
      "grant",
      "change",
    ]);
    assert.equal(o.target, "4500");
    assert.equal(o.county, "Statewide");
    near(num(o.weighted_at_target), num(o.outside_at_target), 1e-6);
    near(num(o.ext_new) * 4500, num(o.outside_at_target), 1e-6);
    near(num(o.gpg), num(o.grant), 1e-6);
    near(num(o.change), 0, 0.001); // at current law its grant is the department's
  });
  it("repeats the settings, ratio, totals, date, page and note on every row", () => {
    const same = [
      "ratio",
      "formula_total",
      "transportation_total",
      "outside_at_target",
      "weight_el",
      "weight_el_dept",
      "cap",
    ];
    for (const k of same) assert.equal(new Set(rows.map((r) => r[k])).size, 1, k);
    const r = rows[0];
    assert.equal(r.formula_total, "8122305821");
    near(num(r.transportation_total), 377868633.8, 0.01);
    assert.equal(r.estimate_date, "2026-11-16");
    assert.equal(r.page_url, "https://oregonedtrail.org/tools/formula-calculator/");
    assert.equal(r.note, "Our calculation, not the department's");
    assert.equal(r.weight_el, "0.5");
    assert.equal(r.cap, "0.11");
  });
  it("quotes every text field and leaves numbers bare", () => {
    const line = text.split("\n")[1];
    assert.ok(line.startsWith('"1894","Baker SD 5J","Baker",'), line);
    assert.ok(
      line.endsWith(
        ',"2026-11-16","https://oregonedtrail.org/tools/formula-calculator/","Our calculation, not the department\'s"',
      ),
    );
    assert.ok(line.includes(",818,821,")); // child counts, bare
  });
  it("gives the pages the department printed each district on", () => {
    const r = byId(rows, "1925");
    assert.deepEqual([r.estimates_page, r.breakout_cur_page, r.breakout_prior_page], ["13", "15", "15"]);
  });
});

describe("a changed file", () => {
  const SETTINGS = [
    [{ el: 0.6 }, LAW_CAP],
    [{ el: 0.6, sped: 1.2, small: 1.5, poverty: 0.3333, foster_nd: 0.5 }, 0.13],
    [{ sped: 0.75 }, Infinity],
    [{}, 0.2],
  ];
  it("is named for its settings, and carries them", () => {
    const { name, text } = buildCsvFile(model, { ...LAW, el: 0.6 }, 0.12);
    assert.equal(name, "ssf-calculation-2026-27-el0.6-cap12.csv");
    const r = rowsOf(text)[0];
    assert.equal(r.weight_el, "0.6");
    assert.equal(r.weight_el_dept, "0.5");
    assert.equal(r.cap, "0.12");
    assert.equal(rowsOf(buildCsvFile(model, LAW, Infinity).text)[0].cap, "none");
  });
  it("has Molalla River SD 35's added students at 0.6 English learner weight, worked by hand", () => {
    // 204 learners x (0.6 - 0.5) = 20.40 this year; 191.94 x 0.1 = 19.194 last year. ADMw 3,002.22 + 20.40 =
    // 3,022.62 beats 2,992.92 + 19.194 = 3,012.114, so extended 3,002.2175 + 3,022.62 - 3,002.22 = 3,022.6175
    const r = byId(rowsOf(buildCsvFile(model, { ...LAW, el: 0.6 }, LAW_CAP).text), "1925");
    near(num(r.added_cur), 20.4, 1e-9);
    near(num(r.added_prior), 19.194, 1e-9);
    near(num(r.admw_cur_new), 3022.62, 1e-9);
    near(num(r.admw_prior_new), 3012.114, 1e-9);
    near(num(r.ext_new), 3022.6175, 1e-9);
    near(num(r.weighted_at_target), 4458.25 * 3022.6175, 1e-4);
  });
  it("keeps full precision: no rounding to cents or student counts", () => {
    const r = byId(rowsOf(buildCsvFile(model, { ...LAW, el: 0.123456 }, LAW_CAP).text), "1925");
    // 204 x (0.123456 - 0.5) in full, as the number prints
    assert.equal(r.added_cur, String(204 * (0.123456 - 0.5)));
  });
  it("gives each step column from the columns before it, by the formulas in the steps table", () => {
    for (const [w, cap] of SETTINGS) {
      const settings = { ...LAW, ...w };
      const all = rowsOf(buildCsvFile(model, settings, cap).text);
      const rows = all.filter((r) => r.id !== "outside");
      const outside = byId(all, "outside");
      const who = `${JSON.stringify(w)} at cap ${cap}`;
      const n = (r, k) => num(r[k]);
      const capShare = cap;
      // step 1: special education counted; step 2: added; step 3: ADMw; step 4: extended ADMw
      for (const r of rows)
        for (const y of ["cur", "prior"]) {
          const [sped, capped, child] = [n(r, `sped_dept_${y}`), n(r, `capped_${y}`), n(r, `child_${y}`)];
          const scaled = Math.min(child, Math.round(((capped * capShare) / 0.11) * 100) / 100);
          const counted = Math.max(sped, capped < child ? (cap === Infinity ? child : scaled) : child);
          near(n(r, `sped_counted_${y}`), counted, 1e-9, `${who} ${r.district} sped_counted_${y}`);
          const others = KEYS.filter((k) => k !== "sped").reduce(
            (t, k) => t + n(r, `${k}_dept_${y}`) * (n(r, `weight_${k}`) - n(r, `weight_${k}_dept`)),
            0,
          );
          const added = n(r, `sped_counted_${y}`) * n(r, "weight_sped") - sped * n(r, "weight_sped_dept") + others;
          near(n(r, `added_${y}`), added, 1e-9, `${who} ${r.district} added_${y}`);
          near(n(r, `admw_${y}_new`), n(r, `admw_${y}_dept`) + n(r, `added_${y}`), 1e-9, `${who} admw_${y}_new`);
        }
      for (const r of rows) {
        const ext =
          n(r, "ext_dept") +
          Math.max(n(r, "admw_cur_new"), n(r, "admw_prior_new")) -
          Math.max(n(r, "admw_cur_dept"), n(r, "admw_prior_dept"));
        near(n(r, "ext_new"), ext, 1e-9, `${who} ${r.district} ext_new`);
        near(n(r, "weighted_at_target"), n(r, "target") * n(r, "ext_new"), 1e-6, `${who} weighted_at_target`);
      }
      // step 5: the funding ratio, from the districts' columns and the totals every row repeats
      const [pot, trans, ratioDept] = [
        n(rows[0], "formula_total"),
        n(rows[0], "transportation_total"),
        n(rows[0], "ratio_dept"),
      ];
      const outsideAt = (pot - trans) / ratioDept - rows.reduce((t, r) => t + n(r, "target") * n(r, "ext_dept"), 0);
      near(n(rows[0], "outside_at_target"), outsideAt, 1e-4, `${who} outside_at_target`);
      // the documented step 5b: SUM of weighted_at_target over every row, the outside row included
      const ratio = (pot - trans) / all.reduce((t, r) => t + n(r, "weighted_at_target"), 0);
      near(n(rows[0], "ratio"), ratio, 1e-11, `${who} ratio`);
      // steps 6 to 8 and the change
      for (const r of rows) {
        const gpg = n(r, "ext_new") * n(r, "target") * ratio;
        near(n(r, "gpg"), gpg, 1e-4, `${who} ${r.district} gpg`);
        const before = n(r, "gpg") + n(r, "transportation") - (n(r, "local_revenue") - n(r, "revenue_adjustment"));
        near(n(r, "local_before_cap"), n(r, "local_revenue") - n(r, "revenue_adjustment"), 0.005);
        near(n(r, "grant_before_floor"), before, 1e-4, `${who} ${r.district} grant_before_floor`);
        near(n(r, "grant"), Math.max(0, n(r, "grant_before_floor")), 1e-9, `${who} ${r.district} grant`);
        near(n(r, "change"), n(r, "grant") - n(r, "grant_dept"), 1e-6, `${who} ${r.district} change`);
      }
      // the outside row: its count at $4,500 times the new ratio
      near(n(outside, "grant"), outsideAt * ratio, 1e-4, `${who} outside grant`);
      near(n(outside, "ext_new"), outsideAt / 4500, 1e-9);
    }
  });
});

describe("step 1 with no cap", () => {
  it("keeps the department's count when it is the larger: Scappoose SD 1J prints 476.3 (409 and 67.3 approved) against a child count of 409", () => {
    const r = byId(rowsOf(buildCsvFile(model, LAW, Infinity).text), "1944");
    assert.equal(r.sped_dept_cur, "476.3");
    assert.equal(r.child_cur, "409");
    assert.equal(r.sped_counted_cur, "476.3");
  });
});

describe("a name with a leading = in the file", () => {
  it("is escaped, and a quotation mark in it doubled", () => {
    const evil = {
      ...model,
      districts: model.districts.map((d, i) => (i ? d : { ...d, name: '=HYPERLINK("x")', county: "+Baker" })),
    };
    const line = buildCsvFile(evil, LAW, LAW_CAP).text.split("\n")[1];
    assert.ok(line.startsWith(`"1894","'=HYPERLINK(""x"")","'+Baker",`), line);
  });
});

describe("the worked example on the real data", () => {
  it("shows a lowered weight as a negative number of weighted students added (EL 0.3 for Molalla River SD 35)", () => {
    const d = model.districts.find((x) => x.id === "1925");
    const weights = { ...LAW, el: 0.3 };
    const rows = computeResults(model, weights, LAW_CAP);
    const law = computeResults(model, LAW, LAW_CAP);
    const at = (r) => r.rows.find((x) => x.id === "1925");
    const steps = buildWorkedExample(d, at(rows), rows.ratio, at(law), law.ratio);
    const added = steps.filter((s) => /^added_/.test(s.name));
    assert.ok(at(rows).added.cur < 0);
    for (const s of added) assert.match(s.value, /^− \d/);
    assert.deepEqual(
      added.map((s) => s.law),
      ["0.0000", "0.0000"],
    );
  });
});
