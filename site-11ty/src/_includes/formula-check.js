// pattern: functional core
// The calculator's build check (#358): the formula module must reproduce ODE's printed grants. Hand-worked cases
// are in site-11ty/test/ssf-formula.test.js.
// It runs in _includes/archive/pages/tools.js, so a failure fails the site build.
import { calculate } from "../assets/ssf-formula.js";

const near = (a, b, tol, what) => {
  if (!(Math.abs(a - b) <= tol)) throw new Error(`formula calculator: ${what} is ${a}, expected ${b} (±${tol})`);
};

export function checkFormula(model) {
  // ODE's own weights must give back every district's printed grant, and ODE's ratio
  const base = calculate(model, model.weights);
  near(base.ratio, model.ratio, 1e-12, "the funding ratio at ODE's weights");
  for (const r of base.rows) near(r.grant, r.ode, 1, `${r.name}'s grant at ODE's weights`);

  // Invariants on the real data, at a few changed weights and special education caps: formula revenue still uses
  // the whole pot, the hold-harmless cost is never negative, the districts' changes add up to what the outside
  // students and $0 districts give up (the page's balance line)
  for (const [w, cap] of [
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
  ]) {
    const at = `${JSON.stringify(w)}${cap ? ` with a ${cap * 100}% cap` : ""}`;
    const r = calculate(model, { ...model.weights, ...w }, cap);
    near(r.formulaRevenue + r.outside * r.ratio, model.pot, 1, `formula revenue at ${at}`);
    const moved = r.rows.reduce((t, x) => t + x.change, 0);
    near(moved, r.outsideTaken + r.zeroTaken, 1, `the district table's sum at ${at}`);
    if (r.holdHarmless < 0) throw new Error(`formula calculator: negative hold-harmless cost at ${at}`);
  }
  return base;
}
