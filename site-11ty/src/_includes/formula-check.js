// The calculator's build check (#358): the formula module must reproduce ODE's printed grants, and a hand-worked case.
// It runs in archive.js, so a failure fails the site build.
import { calculate } from "../assets/ssf-formula.js";

const near = (a, b, tol, what) => {
  if (!(Math.abs(a - b) <= tol)) throw new Error(`formula calculator: ${what} is ${a}, expected ${b} (±${tol})`);
};

export function checkFormula(model) {
  // ODE's own weights must give back every district's printed grant, and ODE's ratio
  const base = calculate(model, model.weights);
  near(base.ratio, model.ratio, 1e-12, "the funding ratio at ODE's weights");
  for (const r of base.rows) near(r.grant, r.ode, 1, `${r.name}'s grant at ODE's weights`);

  // Hand-worked: three districts, ratio 2, nothing outside the district pages; raise the English learner weight from
  // 0.5 to 1. A: 20 learners this year, 10 last, ext 100 -> 110 (this year's 110 beats last year's 95), $0 grant
  // before and after. B: last year sets ext; 40 learners last year: 200 -> 220. C: no learners, stays 100.
  // Target x ext: 4,500x110 + 4,500x220 + 5,000x100 = 1,985,000; the pot less transport is 3,700,000, so the ratio
  // is 3,700,000 / 1,985,000 = 740/397. B: 990,000 x 740/397 + 50,000 - 300,000 = 1,595,340.05 (was 1,550,000).
  // C: 500,000 x 740/397 - 500,000 = 431,989.92 (was 500,000), so holding everyone harmless costs 68,010.08.
  const zero = { sped: 0, el: 0, poverty: 0, pregnant_parenting: 0 };
  const d = (id, target, ext, cur, prior, elCur, elPrior, trans, local, ssf) => ({
    id,
    name: id,
    county: "",
    target,
    ext,
    cur,
    prior,
    trans,
    local,
    ssf,
    counts: { cur: { ...zero, el: elCur }, prior: { ...zero, el: elPrior } },
  });
  const weights = { sped: 1, el: 0.5, poverty: 0.25, pregnant_parenting: 1 };
  const hand = {
    pot: 3750000,
    ratio: 2,
    weights,
    districts: [
      d("A", 4500, 100, 100, 90, 20, 10, 0, 1000000, 0),
      d("B", 4500, 200, 180, 200, 0, 40, 50000, 300000, 1550000),
      d("C", 5000, 100, 100, 100, 0, 0, 0, 500000, 500000),
    ],
  };
  const run = calculate(hand, { ...weights, el: 1 });
  near(run.ratio, 740 / 397, 1e-12, "the hand-worked ratio");
  const [a, b, c] = run.rows;
  near(a.grant, 0, 0.005, "A's hand-worked grant");
  near(b.grant, 1595340.05, 0.005, "B's hand-worked grant");
  near(c.grant, 431989.92, 0.005, "C's hand-worked grant");
  near(run.holdHarmless, 68010.08, 0.005, "the hand-worked hold-harmless cost");

  // Invariants on the real data, at a few changed weights: formula revenue still uses the whole pot, the
  // hold-harmless cost is never negative, and a district ODE gives $0 stays at $0
  for (const w of [{ el: 1 }, { poverty: 0.5 }, { sped: 0.5 }, { pregnant_parenting: 0, el: 0.75 }]) {
    const r = calculate(model, { ...model.weights, ...w });
    near(r.formulaRevenue + r.outside * r.ratio, model.pot, 1, `formula revenue at ${JSON.stringify(w)}`);
    if (r.holdHarmless < 0) throw new Error(`formula calculator: negative hold-harmless cost at ${JSON.stringify(w)}`);
    for (const x of r.rows)
      if (x.ode <= 0 && x.grant !== 0) throw new Error(`formula calculator: ${x.name} left $0 at ${JSON.stringify(w)}`);
  }
  return base;
}
