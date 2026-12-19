// pattern: functional core
// The formula calculator's CSV (#509): every step of the calculation for every district at the weights and cap tried,
// as text. Data in, text out; calculator.js saves it from the page and the build writes the current-law copy.
// Numbers are written whole (String(number)), so nothing a checker recomputes is rounded away. Tested in
// test/calculator-csv.test.js.

import { buildOutsideRow, OUTSIDE_ID } from "./calculator-results.js";
import { getYearLabel } from "./calculator-view.js";
import {
  BASE_TARGET,
  computeLocalBeforeCap,
  computeResults,
  computeSum,
  computeUncappedGrant,
  KEYS,
  LAW_CAP,
} from "./ssf-formula.js";

/** @typedef {import("./ssf-formula.js").Model} Model */

// A text field: always quoted, quotation marks doubled, and a leading = + - @ tab or CR gets an apostrophe in front so a
// spreadsheet reads text and not a formula
/** @param {string} s */
export function formatCsvText(s) {
  return `"${(/^[=+\-@\t\r]/.test(s) ? `'${s}` : s).replaceAll('"', '""')}"`;
}
function formatCsvNumber(v) {
  return Number.isFinite(v) ? String(v) : "";
}

// "ssf-calculation-2026-27-" and only what changed from current law: "el0.6-cap12", "nocap", or "current-law"
const SHORT = { pregnant_parenting: "pp", foster_nd: "fnd" };
/** @param {Record<string, number>} law @param {Record<string, number>} weights @param {number} cap */
export function formatCsvFileName(law, weights, cap) {
  const changed = KEYS.filter((k) => Math.abs(weights[k] - law[k]) >= 1e-9).map((k) => `${SHORT[k] ?? k}${weights[k]}`);
  if (cap !== LAW_CAP) changed.push(cap === Infinity ? "nocap" : `cap${Math.round(cap * 100)}`);
  return `ssf-calculation-2026-27-${changed.join("-") || "current-law"}.csv`;
}

const YEARS = /** @type {const} */ (["cur", "prior"]);
function buildYearColumns(/** @type {string} */ name) {
  return YEARS.map((y) => `${name}_${y}`);
}
// Every column in order: identity, the department's inputs, the steps, the department's printed figures and pages,
// then the settings, which every row repeats so sorting or filtering can't part a row from them. The names are
// the steps table's.
const COLUMNS = [
  ...["id", "district", "county"],
  ...["sped_dept", "capped", "child"].flatMap(buildYearColumns),
  ...KEYS.filter((k) => k !== "sped").flatMap((k) => buildYearColumns(`${k}_dept`)),
  ...["admr", "postgrad"].flatMap(buildYearColumns),
  ...["admw_cur_dept", "admw_prior_dept", "ext_dept", "target", "transportation", "local_revenue"],
  ...["revenue_adjustment", "local_before_cap"],
  ...["sped_counted", "added"].flatMap(buildYearColumns),
  ...["admw_cur_new", "admw_prior_new", "ext_new", "ext_year", "weighted_at_target", "ratio", "gpg"],
  ...["grant_before_floor", "grant", "change", "gpg_dept", "grant_dept"],
  ...["estimates_page", "breakout_cur_page", "breakout_prior_page"],
  ...KEYS.map((k) => `weight_${k}`),
  ...KEYS.map((k) => `weight_${k}_dept`),
  ...["cap", "ratio_dept", "formula_total", "transportation_total", "outside_at_target"],
  ...["estimate_date", "page_url", "note"],
];
const TEXT = new Set(["id", "district", "county", "ext_year", "estimate_date", "page_url", "note"]);
const NOTE = "Our calculation, not the department's";

// One line per row: its cells by column name, a missing one blank
/** @param {Record<string, unknown>} cells */
function formatCsvLine(cells) {
  return COLUMNS.map((k) => {
    const v = cells[k];
    if (v === undefined || v === null) return "";
    return TEXT.has(k) || typeof v === "string" ? formatCsvText(String(v)) : formatCsvNumber(/** @type {number} */ (v));
  }).join(",");
}

/**
 * The file for the weights and cap tried: its name and text, a header and a line per district, then one for the
 * students the department funds outside any district.
 * @param {Model} model @param {Record<string, number>} weights @param {number} cap
 */
export function buildCsvFile(model, weights, cap) {
  const { districts } = model;
  const result = computeResults(model, weights, cap);
  const transportation = computeSum(districts, (d) => d.trans); // the sum computeResults() takes off the top
  const shared = {
    ratio: result.ratio,
    ratio_dept: model.ratio,
    formula_total: model.pot,
    transportation_total: transportation,
    outside_at_target: result.outside,
    cap: cap === Infinity ? "none" : cap,
    ...Object.fromEntries(KEYS.map((k) => [`weight_${k}`, weights[k]])),
    ...Object.fromEntries(KEYS.map((k) => [`weight_${k}_dept`, model.weights[k]])),
    estimate_date: model.date,
    page_url: model.url,
    note: NOTE,
  };
  /** @type {Record<string, unknown>[]} */
  const rows = districts.map((d, i) => {
    const x = result.rows[i];
    /** @type {Record<string, unknown>} */
    const cells = {
      ...shared,
      id: d.id,
      district: d.name,
      county: d.county,
      admw_cur_dept: d.cur,
      admw_prior_dept: d.prior,
      ext_dept: d.ext,
      target: d.target,
      transportation: d.trans,
      local_revenue: d.local,
      revenue_adjustment: d.adj ?? 0,
      local_before_cap: computeLocalBeforeCap(d),
      admw_cur_new: x.admwNew.cur,
      admw_prior_new: x.admwNew.prior,
      ext_new: x.admw,
      ext_year: getYearLabel(x.admwNew),
      weighted_at_target: d.target * x.admw,
      gpg: x.gpg,
      grant_before_floor: computeUncappedGrant(d, x.gpg),
      grant: x.grant,
      change: x.change,
      gpg_dept: d.gpg,
      grant_dept: d.ssf,
      estimates_page: d.pages.est,
      breakout_cur_page: d.pages.cur,
      breakout_prior_page: d.pages.prior,
    };
    for (const y of YEARS) {
      cells[`admr_${y}`] = d.admr[y];
      cells[`postgrad_${y}`] = d.postgrad[y];
      cells[`sped_dept_${y}`] = d.counts[y].sped;
      cells[`capped_${y}`] = d.iep?.[y].capped;
      cells[`child_${y}`] = d.iep?.[y].child;
      for (const k of KEYS.filter((k) => k !== "sped")) cells[`${k}_dept_${y}`] = d.counts[y][k];
      cells[`sped_counted_${y}`] = x.spedCounted[y];
      cells[`added_${y}`] = x.added[y];
    }
    return cells;
  });
  // the outside row fills only what it has: its count at $4,500 and what that earns at the new ratio
  const o = buildOutsideRow(result, model.ratio);
  rows.push({
    ...shared,
    id: OUTSIDE_ID,
    district: o.name,
    county: o.county,
    target: BASE_TARGET,
    ext_new: o.ext,
    weighted_at_target: o.ext * BASE_TARGET,
    gpg: o.grant,
    grant: o.grant,
    change: o.change,
  });
  return {
    name: formatCsvFileName(model.weights, weights, cap),
    text: `${[COLUMNS.join(","), ...rows.map(formatCsvLine)].join("\n")}\n`,
  };
}
