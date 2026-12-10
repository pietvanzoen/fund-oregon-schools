// The State School Fund formula at a fixed total (ssf-formula.js), on small hand-worked fixtures. The site build
// (src/_includes/formula-check.js) still checks the real data against ODE's printed grants.
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { calculate } from "../src/assets/ssf-formula.js";

const near = (a, b, tol = 0.005) => assert.ok(Math.abs(a - b) <= tol, `${a} is not ${b} (±${tol})`);
const zero = { sped: 0, el: 0, poverty: 0, pregnant_parenting: 0 };
const LAW = { sped: 1, el: 0.5, poverty: 0.25, pregnant_parenting: 1 };
const d = (id, target, ext, cur, prior, elCur, elPrior, trans, local, ssf, adj = 0) => ({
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
  adj,
  counts: { cur: { ...zero, el: elCur }, prior: { ...zero, el: elPrior } },
});

describe("three districts, English learner weight 0.5 to 1", () => {
  // A: 20 learners this year, 10 last, ext 100 -> 110 (this year's 110 beats last year's 95), $0 grant before and
  // after. B: last year sets ext; 40 learners last year: 200 -> 220. C: no learners, stays 100.
  // Target x ext: 4,500x110 + 4,500x220 + 5,000x100 = 1,985,000; the pot less transport is 3,700,000, so the ratio
  // is 3,700,000 / 1,985,000 = 740/397. B: 990,000 x 740/397 + 50,000 - 300,000 = 1,595,340.05 (was 1,550,000).
  // C: 500,000 x 740/397 - 500,000 = 431,989.92 (was 500,000), so holding everyone harmless costs 68,010.08.
  const run = calculate(
    {
      pot: 3750000,
      ratio: 2,
      weights: LAW,
      districts: [
        d("A", 4500, 100, 100, 90, 20, 10, 0, 1000000, 0),
        d("B", 4500, 200, 180, 200, 0, 40, 50000, 300000, 1550000),
        d("C", 5000, 100, 100, 100, 0, 0, 0, 500000, 500000),
      ],
    },
    { ...LAW, el: 1 },
  );
  it("spreads the fixed total with a lower ratio", () => near(run.ratio, 740 / 397, 1e-12));
  it("pays each district its new grant", () => {
    near(run.rows[0].grant, 0);
    near(run.rows[1].grant, 1595340.05);
    near(run.rows[2].grant, 431989.92);
  });
  it("prices holding every district harmless", () => near(run.holdHarmless, 68010.08));
  it("says what the $0 district's formula amount gives up, so the changes add to $0", () => {
    // no outside students here (3,700,000 / 2 = 1,850,000 = the districts' target x ext); A's formula amount falls
    near(run.outsideTaken, 0);
    near(run.zeroTaken, run.rows.reduce((t, x) => t + x.change, 0));
  });
});

describe("a district the estimate gives $0", () => {
  // E's printed local revenue equals its formula revenue, 1,000 x 10 x ratio 1 = 10,000, as ODE prints it for a $0
  // district, with a Revenue Adjustment of -5,000 for the rest: it has 15,000. Its 10 learners at weight 1 lift ext 10 -> 15. F: no learners, local 4,000, grant 6,000.
  // Weighted: 1,000x15 + 1,000x10 = 25,000; ratio 20,000 / 25,000 = 0.8. E's formula revenue rises to 12,000, which
  // its 15,000 covers, so it stays at $0. F: 10,000 x 0.8 - 4,000 = 4,000, down 2,000.
  const run = calculate(
    {
      pot: 20000,
      ratio: 1,
      weights: LAW,
      districts: [d("E", 1000, 10, 10, 10, 10, 10, 0, 10000, 0, -5000), d("F", 1000, 10, 10, 10, 0, 0, 0, 4000, 6000)],
    },
    { ...LAW, el: 1 },
  );
  it("stays at $0 when its formula amount rises", () => assert.equal(run.rows[0].grant, 0));
  it("still counts its students in the ratio", () => {
    near(run.weighted, 25000);
    near(run.ratio, 0.8, 1e-12);
  });
  it("leaves the other district to lose its share", () => {
    near(run.rows[1].grant, 4000);
    near(run.holdHarmless, 2000);
  });
  it("says what the $0 district's formula amount gives up, which its local revenue covers", () => {
    // E: 10,000 at ratio 1, then 1,000 x 15 x 0.8 = 12,000: it gives up -2,000 (it takes more); outside: none
    near(run.zeroTaken, -2000);
    near(run.outsideTaken, 0);
  });
  it("carries each district's weighted students and General Purpose Grant, for the worked example", () => {
    near(run.rows[0].admw, 15);
    near(run.rows[0].gpg, 12000);
    near(run.rows[1].admw, 10);
    near(run.rows[1].gpg, 8000);
  });
});

describe("a $0 district whose formula amount passes its local revenue before ODE's cap", () => {
  // As above, but E's Revenue Adjustment is -1,000: it has 11,000, so at 12,000 it gets a 1,000 grant
  const run = calculate(
    {
      pot: 20000,
      ratio: 1,
      weights: LAW,
      districts: [d("E", 1000, 10, 10, 10, 10, 10, 0, 10000, 0, -1000), d("F", 1000, 10, 10, 10, 0, 0, 0, 4000, 6000)],
    },
    { ...LAW, el: 1 },
  );
  it("gets a grant for the difference", () => near(run.rows[0].grant, 1000));
  it("counts only the rest of its change as covered by local taxes", () => {
    near(run.zeroTaken, -1000);
    near(
      run.rows.reduce((t, x) => t + x.change, 0),
      run.zeroTaken + run.outsideTaken,
    );
  });
  it("carries the state grant plus local revenue before the cap, before and after", () => {
    near(run.rows[0].odeTotal, 11000); // $0 + 11,000: its 10,000 formula amount would understate it
    near(run.rows[0].total, 12000);
    near(run.rows[1].odeTotal, 10000);
    near(run.rows[1].total, 8000);
  });
});
