// pattern: functional core
// The calculator's build check (#358, #483): the model's numbers must be there and add up to ODE's printed ADMw and
// transportation total, and the formula module must reproduce ODE's printed grants. Tested in test/formula-check.test.js.
// It runs in _includes/archive/pages/tools.js, so a failure fails the site build.
import { calculate, KEYS, sum } from "../assets/ssf-formula.js";

/** @type {(a: number, b: number, tol: number, what: string) => void} */
const near = (a, b, tol, what) => {
  if (!(Math.abs(a - b) <= tol)) throw new Error(`formula calculator: ${what} is ${a}, expected ${b} (±${tol})`);
};

// ODE rounds each block's weighted lines, so a district's lines miss its printed ADMw by up to 0.0125 (Dec 2026 data);
// one student in any weighted group moves it 0.25 or more
const ADMW_TOLERANCE = 0.02;
const POSTGRAD = -0.25; // post-graduate scholars' weight (ORS 327.013): printed, not a box on the page
const YEARS = { cur: "2026-27", prior: "2025-26" };

// every number in the model is there and finite (a blank CSV cell reaches here as NaN)
function missing(value, at) {
  if (value !== null && typeof value === "object")
    return Object.entries(value).flatMap(([k, v]) => missing(v, at ? `${at}.${k}` : k));
  return Number.isFinite(value) || typeof value === "string" ? [] : [at];
}

/** @typedef {import("../assets/ssf-formula.js").Model} Model */
/** @typedef {import("../assets/ssf-formula.js").District} District */
/** @typedef {import("../assets/ssf-formula.js").Check} Check */
/** @param {Model & {transportation: number, districts: (District & {check: Check})[]}} model */
export function checkFormula(model) {
  const { districts, ...state } = model;
  for (const at of missing(state, "")) throw new Error(`formula calculator: the model's ${at} is missing`);
  for (const d of districts) {
    for (const at of missing(d, "")) throw new Error(`formula calculator: ${d.name}'s ${at} is missing`);
    if (!(d.ext > 0)) throw new Error(`formula calculator: ${d.name}'s extended ADMw is ${d.ext}`);
    if (!(d.target > 0)) throw new Error(`formula calculator: ${d.name}'s target per ADMw is ${d.target}`);
    // the student counts at ODE's weights give back each year's printed ADMw
    for (const [y, year] of Object.entries(YEARS)) {
      const admw =
        d.check.admr[y] + sum(KEYS, (k) => d.counts[y][k] * model.weights[k]) + POSTGRAD * d.check.postgrad[y];
      near(admw, d[y], ADMW_TOLERANCE, `${d.name}'s ${year} ADMw from its student counts`);
    }
  }
  near(
    sum(districts, (d) => d.trans),
    model.transportation,
    1,
    "the districts' transportation grants",
  );

  // ODE's own weights must give back every district's printed General Purpose Grant and grant, and ODE's ratio
  const base = calculate(model, model.weights);
  near(base.ratio, model.ratio, 1e-12, "the funding ratio at ODE's weights");
  for (const [i, r] of base.rows.entries()) {
    near(r.gpg, districts[i].check.gpg, 1, `${r.name}'s General Purpose Grant at ODE's weights`);
    near(r.grant, r.ode, 1, `${r.name}'s grant at ODE's weights`);
  }

  // Invariants on the real data, at a few changed weights and special education caps: formula revenue still uses
  // the whole pot, the hold-harmless cost is never negative, the districts' changes add up to what the outside
  // students and $0 districts give up (the page's balance line)
  /** @type {[Record<string, number>, number?][]} */
  const tries = [
    [{ el: 1 }],
    [{ poverty: 0.5 }],
    [{ sped: 0.5 }],
    [{ pregnant_parenting: 0, el: 0.75 }],
    [{ small: 2 }],
    [{ small: 0.5, sped: 1.2 }],
    [{}, 0.12],
    [{}, 0.2],
    [{}, Infinity],
    [{ sped: 1.5 }, 0.15],
  ];
  for (const [w, cap] of tries) {
    const at = `${JSON.stringify(w)}${cap ? ` with a ${cap * 100}% cap` : ""}`;
    const r = calculate(model, { ...model.weights, ...w }, cap);
    near(r.formulaRevenue + r.outside * r.ratio, model.pot, 1, `formula revenue at ${at}`);
    const moved = r.rows.reduce((t, x) => t + x.change, 0);
    near(moved, r.outsideTaken + r.zeroTaken, 1, `the district table's sum at ${at}`);
    if (r.holdHarmless < 0) throw new Error(`formula calculator: negative hold-harmless cost at ${at}`);
  }
  return base;
}
