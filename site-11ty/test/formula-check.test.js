// The calculator's build check (src/_includes/formula-check.js), on a two-district model worked by hand. Each test
// breaks one thing and expects the check to fail the build.
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { checkFormula } from "../src/_includes/formula-check.js";

const LAW = { sped: 1, el: 0.5, poverty: 0.25, foster_nd: 0.25, pregnant_parenting: 1, small: 1 };
const counts = (o) => ({ sped: 0, el: 0, poverty: 0, foster_nd: 0, pregnant_parenting: 0, small: 0, ...o });
// A: 100 ADMr + 10 sped + 20 x 0.5 learners + 8 x 0.25 poverty = 122 this year; 10 learners last year: 117.
//   GPG 4,500 x 122 x 2 = 1,098,000; + 50,000 transportation - 300,000 local = 848,000.
// B: 50 ADMr + 5 ADMw small school corrections = 55; last year 4 post-graduate scholars at -0.25: 54.
//   GPG 4,500 x 55 x 2 = 495,000 under its 600,000 local revenue: $0, printed local capped at 495,000 (adj -105,000).
// pot = 1,098,000 + 495,000 + 50,000 = 1,643,000, so (1,643,000 - 50,000) / (4,500 x 177) = 2, ODE's ratio.
const model = () => ({
  pot: 1643000,
  ratio: 2,
  transportation: 50000,
  weights: { ...LAW },
  districts: [
    {
      id: "A",
      name: "A",
      ext: 122,
      cur: 122,
      prior: 117,
      target: 4500,
      trans: 50000,
      local: 300000,
      adj: 0,
      ssf: 848000,
      gpg: 1098000,
      pages: { est: 1, cur: 1, prior: 1 },
      counts: { cur: counts({ sped: 10, el: 20, poverty: 8 }), prior: counts({ sped: 10, el: 10, poverty: 8 }) },
      admr: { cur: 100, prior: 100 },
      postgrad: { cur: 0, prior: 0 },
    },
    {
      id: "B",
      name: "B",
      ext: 55,
      cur: 55,
      prior: 54,
      target: 4500,
      trans: 0,
      local: 495000,
      adj: -105000,
      ssf: 0,
      gpg: 495000,
      pages: { est: 1, cur: 1, prior: 1 },
      counts: { cur: counts({ small: 5 }), prior: counts({ small: 5 }) },
      admr: { cur: 50, prior: 50 },
      postgrad: { cur: 0, prior: 4 },
    },
  ],
});

const fails = (change, message) => {
  const m = model();
  change(m);
  assert.throws(() => checkFormula(m), message);
};

describe("checkFormula", () => {
  it("passes the hand-worked model", () => assert.doesNotThrow(() => checkFormula(model())));
  it("fails when a student count doesn't add up to the printed ADMw", () =>
    fails((m) => {
      m.districts[0].counts.cur.el = 0; // A: 112, not 122
    }, /A's 2026-27 ADMw/));
  it("fails on last year's counts too", () =>
    fails((m) => {
      m.districts[1].postgrad.prior = 0; // B: 55, not 54
    }, /B's 2025-26 ADMw/));
  it("fails when a General Purpose Grant is more than $1 from the printed one", () =>
    fails((m) => {
      m.districts[1].gpg = 495002; // B has a $0 grant, so its grant can't show this
    }, /B's General Purpose Grant/));
  it("fails when the transportation grants don't add up to the statewide total", () =>
    fails((m) => {
      m.transportation = 50002;
    }, /transportation grants/));
  it("fails on a missing or non-finite number", () => {
    fails((m) => {
      m.districts[0].local = Number.NaN; // a blank cell
    }, /A's local is missing/);
    fails((m) => {
      m.districts[1].admr.prior = undefined;
    }, /B's admr\.prior is missing/);
  });
  it("fails on an extended ADMw or target of 0 or less", () => {
    fails((m) => {
      m.districts[0].ext = 0;
    }, /A's extended ADMw/);
    fails((m) => {
      m.districts[1].target = -1;
    }, /B's target/);
  });
});
