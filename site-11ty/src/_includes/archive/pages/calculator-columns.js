// pattern: functional core
// What each column of the formula calculator's files means, for the method page's column list. The build fails when a
// file's header has no entry here, or an entry has no header (calculator-method.js, columnProblems). Kept here, not in
// analysis/data/: that folder holds only values copied from sources, each row with a source (.claude/rules/analysis.md
// rule 4), and a column description is neither.

const YEARS = { "2026_27": "2026-27", "2025_26": "2025-26" };
// one entry per school year: name + "_2026_27" and "_2025_26"
const years = (name, text) =>
  Object.fromEntries(Object.entries(YEARS).map(([k, label]) => [`${name}_${k}`, text.replace("{year}", label)]));
const CUR = { cur: "2026-27", prior: "2025-26" };
// the same for the calculation's own names, which end "_cur" and "_prior"
const curPrior = (name, text) =>
  Object.fromEntries(Object.entries(CUR).map(([k, label]) => [`${name}_${k}`, text.replace("{year}", label)]));
const BY = ["sped", "el", "poverty", "pregnant_parenting", "small"];
const GROUP = {
  sped: "special education",
  el: "English learner",
  poverty: "poverty, foster care and neglected and delinquent",
  pregnant_parenting: "pregnant and parenting program",
  small: "small school corrections",
};

export const COLUMN_NOTES = {
  "ssf_districts_2026-27.csv": {
    id: "The department's number for the district.",
    district: "The district's name.",
    county: "The county the department lists the district in.",
    ...years("admr", "Resident students (ADMr) in {year}, the students who live in the district."),
    ...years("el", "Students in an English learner program in {year}."),
    ...years("pregnant_parenting", "Students in a pregnant and parenting program in {year}."),
    ...years("sped", "Students in special education the department weights in {year}, after its cap of 11% of ADMr."),
    ...years("sped_above_cap", "Students in special education above the cap that the department approved in {year}."),
    ...years("poverty", "Students in poverty in {year}."),
    ...years("foster_nd", "Students in foster care or in a facility for neglected and delinquent children in {year}."),
    ...years("remote_elem", "Weighted students the law adds for remote small elementary schools in {year}."),
    ...years("small_hs", "Weighted students the law adds for small high schools in {year}."),
    ...years("postgrad", "Post-graduate scholars in {year}."),
    ...years("sped_child_count", "Students in special education before the cap in {year}."),
    ...years("admw", "Weighted students (ADMw) for {year}, as the department prints them."),
    extended_admw:
      "Extended ADMw, the weighted students the department's estimate pays for: the larger of the two years' ADMw, with the charter schools it lists with the district counted.",
    target_per_admw:
      "Dollars the formula gives for each weighted student: $4,500, adjusted for the district's teacher experience.",
    general_purpose_grant: "The department's General Purpose Grant for 2026-27.",
    transportation_grant: "The department's transportation grant for 2026-27.",
    local_revenue: "Local revenue the department counts for the district in 2026-27, mostly property taxes.",
    revenue_adjustment: "The department's Revenue Adjustment, which is negative only for districts whose grant is $0.",
    ssf_grant:
      "The department's State School Fund grant for 2026-27: the General Purpose Grant plus transportation, less local revenue, never below $0.",
    source: "The pages of the department's documents each figure in the row comes from.",
  },
  "ssf_statewide_2026-27.csv": {
    id: "The name of the figure, such as district_pot or weight_sped.",
    value: "The figure.",
    label: "What the figure is.",
    source: "The page of the department's estimate, the law or the department's weights document it comes from.",
  },
  "district_ids.csv": {
    id: "The department's number for the district, as in the other data file.",
    district: "The district's name.",
    nces_leaid: "The National Center for Education Statistics' number for the district.",
    ccd_name: "The district's name in the center's Common Core of Data.",
    nces_locale: "The center's locale code for the district: city, suburb, town or rural, and large, medium or small.",
    census_geoid: "The Census Bureau's number for the district's boundary.",
    tiger_layer: "The kind of school district boundary the Census file has: unified, elementary or secondary.",
    tiger_name: "The district's name in the Census file.",
    tiger_grades: "The grades the Census file says the district serves.",
    tiger_land_m2: "The district's land area in square meters, from the Census file.",
    source: "The documents the row comes from.",
  },
  "ssf-calculation-2026-27-current-law.csv": {
    id: 'The department\'s number for the district, or "outside" for the row for Programs outside districts.',
    district: "The district's name.",
    county: "The county the department lists the district in.",
    ...curPrior(
      "sped_dept",
      "Special education students the department counted in {year}, with those approved above the cap.",
    ),
    ...curPrior("capped", "Special education students the department counted in {year} at the 11% cap."),
    ...curPrior("child", "Students in special education in {year}, before the cap."),
    ...Object.fromEntries(
      BY.filter((k) => k !== "sped").flatMap((k) =>
        Object.entries(CUR).map(([y, label]) => [
          `${k}_dept_${y}`,
          `Students ${k === "small" ? "(weighted students, for the small school corrections)" : `in the ${GROUP[k]} group`} the department counted in ${label}.`,
        ]),
      ),
    ),
    admw_cur_dept: "The department's ADMw for 2026-27.",
    admw_prior_dept: "The department's ADMw for 2025-26.",
    ext_dept: "The department's extended ADMw.",
    target: "Dollars for each weighted student: $4,500, adjusted for the district's teacher experience.",
    transportation: "The department's transportation grant.",
    local_revenue: "Local revenue the department prints.",
    revenue_adjustment: "The department's Revenue Adjustment, blank as 0 where it prints none.",
    local_before_cap: "Local revenue before the department's cap: local_revenue less revenue_adjustment.",
    ...curPrior("sped_counted", "Special education students counted in {year} at the weights and cap used."),
    ...curPrior("added", "Weighted students added in {year} by the weights and cap used."),
    admw_cur_new: "ADMw for 2026-27 at the weights and cap used.",
    admw_prior_new: "ADMw for 2025-26 at the weights and cap used.",
    ext_new: "Extended ADMw at the weights and cap used.",
    weighted_at_target: "Extended ADMw times the dollars for each weighted student.",
    ratio: "The funding ratio at the weights and cap used.",
    gpg: "General Purpose Grant at the weights and cap used.",
    grant_before_floor:
      "General Purpose Grant plus transportation, less local revenue before the cap, which can be below $0.",
    grant: "The grant at the weights and cap used, never below $0.",
    change: "grant less grant_dept.",
    gpg_dept: "The department's General Purpose Grant.",
    grant_dept: "The department's grant.",
    estimates_page: "The page of the department's estimate that prints the district.",
    breakout_cur_page: "The page of the department's 2026-27 ADMw breakout that prints the district.",
    breakout_prior_page: "The page of the department's 2025-26 ADMw breakout that prints the district.",
    ...Object.fromEntries(BY.map((k) => [`weight_${k}`, `The extra weight used for ${GROUP[k]}.`])),
    ...Object.fromEntries(BY.map((k) => [`weight_${k}_dept`, `The extra weight in current law for ${GROUP[k]}.`])),
    cap: 'The special education cap used, as a share of resident students, or "none".',
    ratio_dept: "The department's funding ratio.",
    formula_total: "Money for district formula revenue, which stays fixed.",
    transportation_total: "Transportation grants for all districts.",
    outside_at_target:
      "What the weighted students the department funds outside any district come to at $4,500 each, worked back from the department's funding ratio.",
    estimate_date: "The date of the department's estimate.",
    page_url: "The calculator's address.",
    note: "A reminder that the file is our calculation, not the department's.",
  },
};
