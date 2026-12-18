// pattern: functional core
// The State School Fund formula's first stage at a fixed total (ORS 327.013, 327.011), for the formula calculator
// (#358). The page imports it to recalculate, and the site build imports it to check it against ODE's printed grants.
// Each step below is one line of the formula; the names follow "The math" on the calculator page.
// small: the scale on the remote small elementary and small high school corrections, fixed ADMw amounts (ORS 327.077)
// that ODE prints per district; its "students" are those ADMw and its weight at current law is 1
export const KEYS = ["sped", "el", "poverty", "pregnant_parenting", "small"];

export const sum = (list, value) => list.reduce((total, x, i) => total + value(x, i), 0);

// The amount per weighted student before the teacher experience adjustment (ORS 327.013)
export const BASE_TARGET = 4500;

/**
 * The calculator's model, built from analysis/data by the site build (pages/tools.js formulaModel()).
 * @typedef {object} Model
 * @property {number} pot the formula's total for districts, 2026-27
 * @property {number} ratio ODE's funding ratio
 * @property {Record<string, number>} weights ODE's extra weights, by KEYS
 * @property {number} [transportation] the transportation grants' statewide total (build check only)
 * @property {District[]} districts
 * @property {{est: string, cur: string, prior: string}} [docs] the address of each source document (the CSV and the worked example's links)
 * @property {string} [date] the estimates' date, as YYYY-MM-DD (the CSV)
 * @property {string} [url] the calculator page's address (the CSV)
 */
/**
 * One district as ODE printed it.
 * @typedef {object} District
 * @property {string} id ODE's district id
 * @property {string} name
 * @property {string} county
 * @property {number} ext extended ADMw: the larger year's ADMw, plus any charter school blocks
 * @property {number} cur this year's (2026-27) ADMw
 * @property {number} prior last year's (2025-26) ADMw
 * @property {number} target target per ADMw: $4,500 adjusted for teacher experience
 * @property {number} trans transportation grant
 * @property {number} local local revenue as printed (capped at formula revenue for a $0-grant district)
 * @property {number} [adj] Revenue Adjustment: negative only where ODE capped local revenue
 * @property {number} ssf ODE's State School Fund grant
 * @property {number} gpg ODE's General Purpose Grant
 * @property {{est: number, cur: number, prior: number}} pages the page each source document prints it on: the
 *   estimates, the 2026-27 ADMw breakout and the 2025-26 one
 * @property {number} admr resident students (ADMr), 2026-27
 * @property {number} locale NCES locale code
 * @property {{cur: Record<string, number>, prior: Record<string, number>}} counts students per weight, each year
 * @property {{cur: {child: number, capped: number}, prior: {child: number, capped: number}}} [iep] special
 *   education child count before the cap, and ODE's count at 11%
 * @property {Check} [check] ODE's printed figures only the build checks (left out of the page)
 */
/**
 * @typedef {object} Check
 * @property {{cur: number, prior: number}} admr resident students, each year
 * @property {{cur: number, prior: number}} postgrad post-graduate scholars, each year
 */
/**
 * One district's result at the weights tried (districtGrant()).
 * @typedef {object} Row
 * @property {string} id
 * @property {string} name
 * @property {string} county
 * @property {number} ode ODE's grant
 * @property {number} grant the grant at the weights tried
 * @property {number} change grant − ode
 * @property {number} perWeighted change per extended ADMw, as ODE counted it
 * @property {number} admw extended ADMw at the weights tried
 * @property {number} gpg General Purpose Grant at the weights tried
 * @property {number} ext ODE's extended ADMw
 * @property {number} odeTotal ODE's grant plus local revenue before the cap
 * @property {number} total the new grant plus local revenue before the cap
 * @property {Parts["spedCounted"]} spedCounted
 * @property {Parts["added"]} added
 * @property {Parts["admwNew"]} admwNew
 */

// The cap on special education students the formula weights: 11% of a district's ADMr (ORS 327.013)
export const LAW_CAP = 0.11;

// Special education students counted at a cap (#396), for one district and year:
//   child: the child count before the cap; capped: ODE's count, the child count up to 11% of ADMr; sped: capped plus
//   the students ODE approved above 11%
//   counted = the larger of ODE's count and the child count up to the new cap, so approved students count toward it
// A capped count below the child count is 11% of ADMr (four 2025-26 aren't exactly): scale it, to hundredths as ODE does
// shortcut: approved students counting toward a higher cap, not on top of it, is our reading (ODE prints one fixed
// 2024-25 amount for both years); revisit if ODE or a bill says how waivers work at another cap
/** @param {number} child @param {number} capped @param {number} sped @param {number} cap @returns {number} */
export function spedCount(child, capped, sped, cap) {
  const scaled = cap === Infinity ? child : Math.round((capped * cap * 100) / LAW_CAP) / 100;
  return Math.max(sped, capped < child ? Math.min(child, scaled) : child);
}

// A district's special education students counted at a cap, for "cur" or "prior" (ODE's count without iep data)
/** @type {(district: District, y: "cur" | "prior", cap: number) => number} */
export const countedSped = (district, y, cap) => {
  const iep = district.iep?.[y];
  return iep ? spedCount(iep.child, iep.capped, district.counts[y].sped, cap) : district.counts[y].sped;
};

// ADMw added to one year's count when the weights (and the special education students counted) change:
//   added ADMw = for each group, its students × new weight − its students as ODE counted them × ODE's weight
/** @param {Record<string, number>} students @param {Record<string, number>} odeWeights @param {Record<string, number>} newWeights @param {number} [sped] */
export function addedAdmw(students, odeWeights, newWeights, sped = students.sped) {
  return sum(KEYS, (k) => (k === "sped" ? sped : students[k]) * newWeights[k] - students[k] * odeWeights[k]);
}

// Extended ADMw = the larger of this year's ADMw and last year's.
// It starts from ODE's printed figure and adds only the change, so ODE's own weights give it back exactly (ODE's
// figure also holds charter school blocks the two years' ADMw leave out).
// The parts, each by year ("cur", "prior"): the special education students counted, the ADMw added, the new ADMw
/**
 * @typedef {object} Parts
 * @property {{cur: number, prior: number}} spedCounted special education students counted at the cap
 * @property {{cur: number, prior: number}} added weighted students added by the new weights and cap
 * @property {{cur: number, prior: number}} admwNew ODE's ADMw plus those added
 * @property {number} ext extended ADMw at the weights tried
 */
/** @param {District} district @param {Record<string, number>} odeWeights @param {Record<string, number>} newWeights @param {number} [cap] @returns {Parts} */
export function extendedParts(district, odeWeights, newWeights, cap = LAW_CAP) {
  const year = (y) => {
    const spedCounted = countedSped(district, y, cap);
    const added = addedAdmw(district.counts[y], odeWeights, newWeights, spedCounted);
    return { spedCounted, added, admwNew: district[y] + added };
  };
  const [cur, prior] = [year("cur"), year("prior")];
  return {
    spedCounted: { cur: cur.spedCounted, prior: prior.spedCounted },
    added: { cur: cur.added, prior: prior.added },
    admwNew: { cur: cur.admwNew, prior: prior.admwNew },
    ext: district.ext + Math.max(cur.admwNew, prior.admwNew) - Math.max(district.cur, district.prior),
  };
}

/** @param {District} district @param {Record<string, number>} odeWeights @param {Record<string, number>} newWeights @param {number} [cap] */
export const extendedAdmw = (district, odeWeights, newWeights, cap = LAW_CAP) =>
  extendedParts(district, odeWeights, newWeights, cap).ext;

// One district at the new funding ratio:
//   General Purpose Grant = target per ADMw × extended ADMw × funding ratio
//   grant = General Purpose Grant + transportation grant − local revenue, never less than $0
// ODE caps a $0-grant district's printed local revenue at its formula revenue with a negative Revenue Adjustment
// (our reading, #395), so its local revenue before the cap is the printed figure less that adjustment
/** @param {District} district */
export const localBeforeCap = (district) => district.local - (district.adj ?? 0);
// the grant before it stops at $0: General Purpose Grant + transportation grant − local revenue
/** @param {District} district @param {number} generalPurposeGrant */
export const uncappedGrant = (district, generalPurposeGrant) =>
  generalPurposeGrant + district.trans - localBeforeCap(district);

/** @param {District} district @param {number} extAdmw @param {number} fundingRatio @returns {Omit<Row, "spedCounted" | "added" | "admwNew">} */
export function districtGrant(district, extAdmw, fundingRatio) {
  const generalPurposeGrant = district.target * extAdmw * fundingRatio;
  const localRevenue = localBeforeCap(district);
  const grant = Math.max(0, uncappedGrant(district, generalPurposeGrant));
  const odeGrant = district.ssf;
  return {
    id: district.id,
    name: district.name,
    county: district.county,
    ode: odeGrant,
    grant,
    change: grant - odeGrant,
    perWeighted: (grant - odeGrant) / district.ext,
    admw: extAdmw,
    gpg: generalPurposeGrant,
    ext: district.ext,
    // state grant plus local revenue before ODE's cap: what the district has in all, before and after
    odeTotal: odeGrant + localRevenue,
    total: grant + localRevenue,
  };
}

/**
 * The formula at the weights and special education cap tried.
 * @param {Model} model
 * @param {Record<string, number>} newWeights the weights to try, by KEYS
 * @param {number} [cap] the special education cap to try, a share of ADMr (Infinity: no cap)
 */
export function calculate({ pot, ratio: odeRatio, weights: odeWeights, districts }, newWeights, cap = LAW_CAP) {
  // Money for General Purpose Grants = the formula's total − transportation grants
  const transportation = sum(districts, (d) => d.trans);
  const forGeneralPurpose = pot - transportation;

  // ODE's ratio also funds weighted students outside the district pages (#367): their count is held, not their dollars
  //   outside = money for General Purpose Grants ÷ ODE's funding ratio − the districts' target per ADMw × extended ADMw
  // (in target dollars: their weighted students × their target per ADMw, so ÷ BASE_TARGET is about their count)
  const outside = forGeneralPurpose / odeRatio - sum(districts, (d) => d.target * d.ext);

  // Funding ratio = money for General Purpose Grants ÷ every weighted student at its target per ADMw
  const parts = districts.map((d) => extendedParts(d, odeWeights, newWeights, cap));
  const extAdmw = parts.map((p) => p.ext);
  const weighted = sum(districts, (d, i) => d.target * extAdmw[i]) + outside;
  const fundingRatio = forGeneralPurpose / weighted;

  const rows = districts.map((d, i) => {
    const { spedCounted, added, admwNew } = parts[i];
    return { ...districtGrant(d, extAdmw[i], fundingRatio), spedCounted, added, admwNew };
  });

  // Formula revenue = General Purpose Grants + transportation grants
  const formulaRevenue = sum(rows, (x, i) => x.gpg + districts[i].trans);
  // Hold-harmless cost = what every district losing money loses
  const holdHarmless = sum(rows, (x) => Math.max(0, x.ode - x.grant));

  // What the shares outside the districts with a grant give up (negative: take more); formula-check.js uses them to
  // check the page's sums. The districts' changes add up to
  // outsideTaken + zeroTaken, less any grant that stops at $0 and the baseline's rounding to ODE's printed grants
  //   outside students: their count × (ODE's funding ratio − the new one)
  const outsideTaken = outside * (odeRatio - fundingRatio);
  //   $0-grant districts: their new grants less their formula change; local taxes cover the rest
  const zero = (value) => sum(districts, (d, i) => (d.ssf > 0 ? 0 : value(d, rows[i])));
  const zeroFormula = zero((d, x) => d.target * (x.admw * fundingRatio - d.ext * odeRatio));
  const zeroGrants = zero((_d, x) => x.grant);
  const zeroTaken = zeroGrants - zeroFormula;

  return {
    ratio: fundingRatio,
    weighted,
    outside,
    formulaRevenue,
    holdHarmless,
    outsideTaken,
    zeroFormula,
    zeroGrants,
    zeroTaken,
    rows,
  };
}
