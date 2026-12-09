// The State School Fund formula's first stage at a fixed total (ORS 327.013, 327.011), for the formula calculator
// (#358). The page imports it to recalculate, and the site build imports it to check it against ODE's printed grants.
export const KEYS = ["sped", "el", "poverty", "pregnant_parenting"];

// model: { pot, ratio, weights, districts }; each district carries ODE's printed extended ADMw (ext), both years'
// ADMw (cur, prior), its students per weight (counts.cur, counts.prior), target per ADMw, transportation grant,
// local revenue and printed grant (ssf). next: the weights to try.
export function calculate({ pot, ratio, weights, districts }, next) {
  const trans = districts.reduce((s, d) => s + d.trans, 0);
  // ODE's ratio also funds weighted students outside the district pages (#367): their count is held, not their dollars
  const outside = (pot - trans) / ratio - districts.reduce((s, d) => s + d.target * d.ext, 0);
  const exts = districts.map((d) => {
    const extra = (y) => KEYS.reduce((s, k) => s + d.counts[y][k] * (next[k] - weights[k]), 0);
    // Start from ODE's printed figure so ODE's own weights give it back exactly
    return d.ext + Math.max(d.cur + extra("cur"), d.prior + extra("prior")) - Math.max(d.cur, d.prior);
  });
  const newRatio = (pot - trans) / (districts.reduce((s, d, i) => s + d.target * exts[i], 0) + outside);
  let holdHarmless = 0;
  let formulaRevenue = 0;
  const rows = districts.map((d, i) => {
    const gpg = d.target * exts[i] * newRatio;
    formulaRevenue += gpg + d.trans;
    const grant = Math.max(0, gpg + d.trans - d.local);
    const ode = Math.max(0, d.ssf);
    holdHarmless += Math.max(0, ode - grant);
    return {
      id: d.id,
      name: d.name,
      county: d.county,
      ode,
      grant,
      change: grant - ode,
      perWeighted: (grant - ode) / d.ext,
    };
  });
  return { ratio: newRatio, outside, formulaRevenue, holdHarmless, rows };
}
