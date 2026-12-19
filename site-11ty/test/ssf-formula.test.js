// The State School Fund formula at a fixed total (ssf-formula.js), on small hand-worked fixtures. The site build
// (src/_includes/formula-check.js) still checks the real data against ODE's printed grants.
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  computeAddedAdmw,
  computeDistrictGrant,
  computeExtendedParts,
  computeResults,
  computeSum,
  countSped,
} from "../src/assets/ssf-formula.js";

const near = (a, b, tol = 0.005) => assert.ok(Math.abs(a - b) <= tol, `${a} is not ${b} (±${tol})`);
const zero = { sped: 0, el: 0, poverty: 0, foster_nd: 0, pregnant_parenting: 0, small: 0 };
// small: the small school corrections' scale, 1 at current law
const LAW = { sped: 1, el: 0.5, poverty: 0.25, foster_nd: 0.25, pregnant_parenting: 1, small: 1 };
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
  const run = computeResults(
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
    // no outside students here (3,700,000 / 2 = 1,850,000 = the districts' target x ext); A's formula amount rises
    // from 4,500 x 100 x 2 = 900,000 to 4,500 x 110 x 740/397 = 922,670.03, all of it covered by local taxes
    near(run.outsideTaken, 0);
    near(run.zeroFormula, 22670.03);
    near(run.zeroGrants, 0);
    near(
      run.zeroTaken,
      run.rows.reduce((t, x) => t + x.change, 0),
    );
  });
});

describe("a district the estimate gives $0", () => {
  // E's printed local revenue equals its formula revenue, 1,000 x 10 x ratio 1 = 10,000, as ODE prints it for a $0
  // district, with a Revenue Adjustment of -5,000 for the rest: it has 15,000. Its 10 learners at weight 1 lift ext 10 -> 15. F: no learners, local 4,000, grant 6,000.
  // Weighted: 1,000x15 + 1,000x10 = 25,000; ratio 20,000 / 25,000 = 0.8. E's formula revenue rises to 12,000, which
  // its 15,000 covers, so it stays at $0. F: 10,000 x 0.8 - 4,000 = 4,000, down 2,000.
  const run = computeResults(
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
  const run = computeResults(
    {
      pot: 20000,
      ratio: 1,
      weights: LAW,
      districts: [d("E", 1000, 10, 10, 10, 10, 10, 0, 10000, 0, -1000), d("F", 1000, 10, 10, 10, 0, 0, 0, 4000, 6000)],
    },
    { ...LAW, el: 1 },
  );
  it("gets a grant for the difference", () => near(run.rows[0].grant, 1000));
  it("splits its formula change into the new grant and what local taxes cover", () => {
    // 10 -> 15 ADMw at a ratio of 20,000 / 25,000 = 0.8: 10,000 -> 12,000, of which 1,000 is a grant
    near(run.zeroFormula, 2000);
    near(run.zeroGrants, 1000);
  });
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

describe("computeSum", () => {
  it("adds each item's value", () =>
    assert.equal(
      computeSum([2, 3, 4], (x) => x * 10),
      90,
    ));
  it("passes each item's position", () =>
    assert.equal(
      computeSum(["a", "b", "c"], (_, i) => i),
      3,
    ));
  it("is 0 for no items", () =>
    assert.equal(
      computeSum([], (x) => x),
      0,
    ));
});

describe("computeAddedAdmw", () => {
  const students = { sped: 10, el: 20, poverty: 40, foster_nd: 4, pregnant_parenting: 2, small: 12 };
  it("adds each group's students times its change in weight", () =>
    // sped 10 x 0 + el 20 x 0.5 + poverty 40 x 0.25 + pregnant and parenting 2 x -1 = 18
    near(computeAddedAdmw(students, LAW, { ...LAW, el: 1, poverty: 0.5, pregnant_parenting: 0 }), 18));
  it("weights poverty apart from foster care and neglected and delinquent", () => {
    // poverty 40 x 0.25 = 10, the 4 in foster care or neglected and delinquent facilities unchanged; and the reverse: 4 x 0.25 = 1
    near(computeAddedAdmw(students, LAW, { ...LAW, poverty: 0.5 }), 10);
    near(computeAddedAdmw(students, LAW, { ...LAW, foster_nd: 0.5 }), 1);
  });
  it("scales the small school corrections' ADMw", () => {
    // 12 ADMw of corrections: x2 adds 12, x0.5 takes off 6
    near(computeAddedAdmw(students, LAW, { ...LAW, small: 2 }), 12);
    near(computeAddedAdmw(students, LAW, { ...LAW, small: 0.5 }), -6);
  });
  it("is 0 at ODE's own weights", () => assert.equal(computeAddedAdmw(students, LAW, LAW), 0));
});

describe("extended ADMw", () => {
  // ADMw 100 this year, 110 last year; ODE prints 112 (2 from a charter school block outside the two years' ADMw)
  const district = (elThisYear, elLastYear) => d("X", 4500, 112, 100, 110, elThisYear, elLastYear, 0, 0, 0);
  it("gives back ODE's printed figure at ODE's weights", () =>
    assert.equal(computeExtendedParts(district(40, 0), LAW, LAW).ext, 112));
  it("moves with this year when this year becomes the larger", () =>
    // 40 learners at +0.5: this year 120 beats last year's 110, so 112 + 120 - 110 = 122
    near(computeExtendedParts(district(40, 0), LAW, { ...LAW, el: 1 }).ext, 122));
  it("stays with last year while last year is still the larger", () =>
    // 10 learners at +0.5: this year 105, last year 110, so 112 + 110 - 110 = 112
    near(computeExtendedParts(district(10, 0), LAW, { ...LAW, el: 1 }).ext, 112));
  it("adds to last year's count when the change is in last year's students", () =>
    // 20 learners last year at +0.5: last year 120, so 112 + 120 - 110 = 122
    near(computeExtendedParts(district(0, 20), LAW, { ...LAW, el: 1 }).ext, 122));
});

describe("computeDistrictGrant", () => {
  // target 5,000 x extended ADMw 10 x funding ratio 0.9 = General Purpose Grant 45,000; transportation grant 2,000
  it("pays General Purpose Grant plus transportation less local revenue", () => {
    const row = computeDistrictGrant(d("G", 5000, 8, 8, 8, 0, 0, 2000, 30000, 15000), 10, 0.9);
    near(row.gpg, 45000);
    near(row.grant, 17000); // 45,000 + 2,000 - 30,000
    near(row.change, 2000); // against ODE's 15,000
    near(row.perWeighted, 250); // 2,000 / ODE's extended ADMw 8
    near(row.odeTotal, 45000); // 15,000 + 30,000
    near(row.total, 47000); // 17,000 + 30,000
    assert.equal(row.admw, 10);
  });
  it("never pays less than $0", () =>
    // 45,000 + 2,000 - 50,000 = -3,000, so $0
    assert.equal(computeDistrictGrant(d("H", 5000, 8, 8, 8, 0, 0, 2000, 50000, 0), 10, 0.9).grant, 0));
  it("uses local revenue before ODE's cap", () => {
    // printed local 40,000 with a Revenue Adjustment of -5,000: 45,000 before the cap; 45,000 + 2,000 - 45,000 = 2,000
    const row = computeDistrictGrant(d("I", 5000, 8, 8, 8, 0, 0, 2000, 40000, 0, -5000), 10, 0.9);
    near(row.grant, 2000);
    near(row.odeTotal, 45000);
  });
});

describe("countSped", () => {
  // child: the child count before the cap; capped: ODE's count at 11% of ADMr; sped: capped plus ODE's approved
  // students above 11% (the waiver)
  it("gives back ODE's count at 11%", () => assert.equal(countSped(150, 110, 115, 0.11), 115));
  it("counts a district over the cap up to the new share of its ADMr", () =>
    // 110 is 11% of 1,000 ADMr, so 12% is 120; with the 5 approved above 11%, 115 -> 120 (the waiver counts toward it)
    assert.equal(countSped(150, 110, 115, 0.12), 120));
  it("never counts more than the child count", () => {
    assert.equal(countSped(150, 110, 115, 0.2), 150); // 20% would be 200
    assert.equal(countSped(150, 110, 115, Infinity), 150); // no cap
  });
  it("keeps students approved above 11% when the new cap counts fewer", () =>
    // 12% of 1,000 is 120, all 120 children, but ODE approved 15 above the 110: 125 stays
    assert.equal(countSped(120, 110, 125, 0.12), 125));
  it("counts every child with no cap, even where ODE counted none", () =>
    assert.equal(countSped(3, 0, 0, Infinity), 3));
  it("leaves a district under the cap as it is", () => assert.equal(countSped(80, 80, 80, Infinity), 80));
  it("rounds the new cap to hundredths, as ODE prints it", () =>
    // 0.62 is 11% of 5.61 ADMr (rounded); 0.62 x 12 / 11 = 0.6764, so 0.68
    assert.equal(countSped(2, 0.62, 0.62, 0.12), 0.68));
});

describe("extended ADMw with a special education cap", () => {
  // ADMw 100 this year, 110 last year, ODE prints 112. This year 40 children, 22 counted (11% of 200 ADMr);
  // last year all 20 counted
  const district = {
    ...d("X", 4500, 112, 100, 110, 0, 0, 0, 0, 0),
    counts: { cur: { ...zero, sped: 22 }, prior: { ...zero, sped: 20 } },
    iep: { cur: { child: 40, capped: 22 }, prior: { child: 20, capped: 20 } },
  };
  it("gives back ODE's printed figure at 11%", () =>
    assert.equal(computeExtendedParts(district, LAW, LAW, 0.11).ext, 112));
  it("adds the students a higher cap counts", () =>
    // 20% of 200 is 40: 18 more this year, 118 beats last year's 110, so 112 + 118 - 110 = 120
    near(computeExtendedParts(district, LAW, LAW, 0.2).ext, 120));
  it("weighs them at the special education weight you set", () =>
    // 40 x 0.5 = 20 in place of 22 x 1: this year 98, last year 20 x 0.5 less, 100, so 112 + 100 - 110 = 102
    near(computeExtendedParts(district, LAW, { ...LAW, sped: 0.5 }, 0.2).ext, 102));
});

describe("computeResults with a special education cap", () => {
  // A: 30 children, 11 counted (11% of 100 ADMr); B: none. Both ext 100 at target 1,000, ratio 1, no local revenue.
  // At 20%, A counts 20: ext 109, so the ratio is 200,000 / 209,000 = 200/209. A: 109,000 x 200/209 = 104,306.22;
  // B: 100,000 x 200/209 = 95,693.78, which is what holding every district harmless costs: 4,306.22.
  const sped = (child, capped) => ({
    counts: { cur: { ...zero, sped: capped }, prior: { ...zero, sped: capped } },
    iep: { cur: { child, capped }, prior: { child, capped } },
  });
  const model = {
    pot: 200000,
    ratio: 1,
    weights: LAW,
    districts: [
      { ...d("A", 1000, 100, 100, 100, 0, 0, 0, 0, 100000), ...sped(30, 11) },
      { ...d("B", 1000, 100, 100, 100, 0, 0, 0, 0, 100000), ...sped(0, 0) },
    ],
  };
  it("is current law at 11%, the default", () => {
    near(computeResults(model, LAW).ratio, 1, 1e-12);
    near(computeResults(model, LAW, 0.11).rows[0].grant, 100000);
  });
  const run = computeResults(model, LAW, 0.2);
  it("spreads the same total over the added students", () => near(run.ratio, 200 / 209, 1e-12));
  it("pays each district its new grant", () => {
    near(run.rows[0].grant, 104306.22);
    near(run.rows[1].grant, 95693.78);
    near(run.holdHarmless, 4306.22);
  });
});

describe("computeExtendedParts", () => {
  // the steps computeExtendedParts().ext works through, one per year: special education counted, ADMw added, each year's new ADMw
  const district = (elThisYear, elLastYear) => d("X", 4500, 112, 100, 110, elThisYear, elLastYear, 0, 0, 0);
  it("gives each year's added ADMw and new ADMw, and the same extended ADMw", () => {
    // 40 learners this year at +0.5: 20 added, 100 + 20 = 120; none last year: 110. 112 + 120 - 110 = 122
    const p = computeExtendedParts(district(40, 0), LAW, { ...LAW, el: 1 });
    near(p.added.cur, 20);
    near(p.added.prior, 0);
    near(p.admwNew.cur, 120);
    near(p.admwNew.prior, 110);
    near(p.ext, 122);
    assert.equal(p.ext, computeExtendedParts(district(40, 0), LAW, { ...LAW, el: 1 }).ext);
  });
  it("counts special education at the cap, by year", () => {
    // this year 40 children, 22 counted (11% of 200); last year 20 of 20. At 20%: 40 this year (18 added), 20 last year
    const x = {
      ...district(0, 0),
      counts: { cur: { ...zero, sped: 22 }, prior: { ...zero, sped: 20 } },
      iep: { cur: { child: 40, capped: 22 }, prior: { child: 20, capped: 20 } },
    };
    const p = computeExtendedParts(x, LAW, LAW, 0.2);
    assert.deepEqual(p.spedCounted, { cur: 40, prior: 20 });
    near(p.added.cur, 18);
    near(p.added.prior, 0);
    near(p.admwNew.cur, 118);
    near(p.ext, 120);
  });
  it("is on every row computeResults() returns", () => {
    const run = computeResults({ pot: 1000, ratio: 1, weights: LAW, districts: [district(40, 0)] }, { ...LAW, el: 1 });
    near(run.rows[0].added.cur, 20);
    near(run.rows[0].admwNew.cur, 120);
    assert.deepEqual(run.rows[0].spedCounted, { cur: 0, prior: 0 });
  });
});
