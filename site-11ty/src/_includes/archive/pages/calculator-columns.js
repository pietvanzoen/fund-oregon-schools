// pattern: functional core
// What each column of the calculator's files means, for the method page. Why it lives here and not in analysis/data/:
// adr/20261218-0650-calculator-column-descriptions-in-the-build.md

const YEARS = { "2026_27": "2026-27", "2025_26": "2025-26" };
const CUR = { cur: "2026-27", prior: "2025-26" };
// one entry per school year: name + a key of the map ("_2026_27", or "_cur") and the text with {year} filled in
function buildPerYear(years, name, text) {
  return Object.fromEntries(Object.entries(years).map(([k, label]) => [`${name}_${k}`, text.replace("{year}", label)]));
}
export const BY = ["sped", "el", "poverty", "foster_nd", "pregnant_parenting", "small"];
// what each department count is for, in "Students the department counted in {year} for ..."
const COUNTED = {
  el: "Students the department counted in {year} for English learners.",
  poverty: "Students the department counted in {year} for poverty.",
  foster_nd: "Students the department counted in {year} for foster care and neglected and delinquent children.",
  pregnant_parenting: "Students the department counted in {year} for pregnant and parenting programs.",
  small: "Weighted students for the small school corrections the department counted in {year}.",
};
const GROUP = {
  sped: "special education",
  el: "English learner",
  poverty: "poverty",
  foster_nd: "foster care and neglected and delinquent",
  pregnant_parenting: "pregnant and parenting program",
  small: "small school corrections",
};

export const COLUMN_NOTES = {
  "ssf_districts_2026-27.csv": {
    id: "The department's number for the district.",
    district: "The district's name.",
    county: "The county the department lists the district in.",
    ...buildPerYear(YEARS, "admr", "Resident students (ADMr) in {year}, the students who live in the district."),
    ...buildPerYear(YEARS, "el", "Students in an English learner program in {year}."),
    ...buildPerYear(YEARS, "pregnant_parenting", "Students in a pregnant and parenting program in {year}."),
    ...buildPerYear(
      YEARS,
      "sped",
      "Students in special education the department weights in {year}, after its cap of 11% of ADMr.",
    ),
    ...buildPerYear(
      YEARS,
      "sped_above_cap",
      "Students in special education above the cap that the department counted in {year}.",
    ),
    ...buildPerYear(YEARS, "poverty", "Students in poverty in {year}."),
    ...buildPerYear(
      YEARS,
      "foster_nd",
      "Students in foster care or in a facility for neglected and delinquent children in {year}.",
    ),
    ...buildPerYear(
      YEARS,
      "remote_elem",
      "Weighted students the law adds for remote small elementary schools in {year}.",
    ),
    ...buildPerYear(YEARS, "small_hs", "Weighted students the law adds for small high schools in {year}."),
    ...buildPerYear(YEARS, "postgrad", "Post-graduate scholars in {year}."),
    ...buildPerYear(YEARS, "sped_child_count", "Students in special education before the cap in {year}."),
    ...buildPerYear(YEARS, "admw", "Weighted students (ADMw) for {year}, as the department prints them."),
    extended_admw:
      "Extended ADMw, the weighted students the department's estimate pays for: the larger of the two years' ADMw, with the charter schools it lists with the district counted.",
    target_per_admw:
      "Dollars the formula gives for each weighted student: $4,500, adjusted for the district's teacher experience.",
    general_purpose_grant: "The department's General Purpose Grant for 2026-27.",
    transportation_grant: "The department's transportation grant for 2026-27.",
    local_revenue: "Local revenue the department counts for the district in 2026-27.",
    revenue_adjustment: "The department's Revenue Adjustment for 2026-27.",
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
    nces_locale:
      "The center's locale code for the district: 11 to 13 for city and 21 to 23 for suburb (large, midsize or small), 31 to 33 for town and 41 to 43 for rural (fringe, distant or remote).",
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
    ...buildPerYear(
      CUR,
      "sped_dept",
      "The department's special education count at the cap in {year}, plus the students it approved above the cap.",
    ),
    ...buildPerYear(CUR, "capped", "Special education students the department counted in {year} at the 11% cap."),
    ...buildPerYear(CUR, "child", "Students in special education in {year}, before the cap."),
    ...Object.assign({}, ...Object.entries(COUNTED).map(([k, text]) => buildPerYear(CUR, `${k}_dept`, text))),
    ...buildPerYear(CUR, "admr", "Resident students (ADMr) in {year}, the students who live in the district."),
    ...buildPerYear(CUR, "postgrad", "Post-graduate scholars in {year}, weighted at −0.25."),
    admw_cur_dept: "The department's ADMw for 2026-27.",
    admw_prior_dept: "The department's ADMw for 2025-26.",
    ext_dept: "The department's extended ADMw.",
    target: "Dollars for each weighted student: $4,500, adjusted for the district's teacher experience.",
    transportation: "The department's transportation grant.",
    local_revenue: "Local revenue the department prints.",
    revenue_adjustment: "The department's Revenue Adjustment, blank as 0 where it prints none.",
    local_before_cap:
      "Local revenue before the department's cap on a $0-grant district's local revenue, by our reading: local_revenue less revenue_adjustment.",
    ...buildPerYear(CUR, "sped_counted", "Special education students counted in {year} at the weights and cap used."),
    ...buildPerYear(CUR, "added", "Weighted students added in {year} by the weights and cap used."),
    admw_cur_new: "ADMw for 2026-27 at the weights and cap used.",
    admw_prior_new: "ADMw for 2025-26 at the weights and cap used.",
    ext_new: "Extended ADMw at the weights and cap used.",
    ext_year:
      'The year whose ADMw extended ADMw uses at the weights and cap used, the larger of admw_cur_new and admw_prior_new: "2026-27" or "2025-26", or "equal" if the two are the same.',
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
