---
title: >
  How the school funding formula counts poverty
description: >
  The State School Fund formula counts about a quarter as many students in poverty as Oregon's school meal data
  identify, by our estimate.
summary: >
  The State School Fund formula counts students in poverty with a Census estimate of children below the poverty
  line. By our estimate, it counts about a quarter of the students the state's own school meal data identify.
group: How it's shared
---
# Counting students in poverty: the formula's Census count and the state's own data

Issue #378. Copied values: `data/cep_isp.csv` (the Oregon Department of Education's district-wide identified
student percentages, matched by name to the districts in `data/ssf_districts_2026-27.csv`; copied from the two
archived workbooks with a one-off script, since the tools read no spreadsheets), `data/ssf_districts_2026-27.csv` and
`data/virtual_charters_2025-26.csv`. Our calculations: `derived/poverty_count.csv`, written by
`tools/derive_poverty_count.py`. Which weight the formula should give poverty is a separate question (#19).

## Analysis

### The formula counts about a quarter of the students the state's meal data identify

The State School Fund formula counted 58,437.74 students in poverty across all districts in 2025-26, our sum
[DER:poverty_count/formula_count_2025_26]. In the districts we could compare, which hold 95.5% of the statewide count
of resident students [DER:poverty_count/coverage_2026], the Oregon Department of Education's own school meal data
imply about 220,605 identified students [DER:poverty_count/dc_estimate_2026], about 162,351 more than the formula
counts there [DER:poverty_count/gap_2026], by our estimate. The formula's count is 26.4% of that
[DER:poverty_count/recognized_2026]. Our estimate applies each district's identified student percentage, which the
department publishes for the federal free-meal program [SRC:ode/child-nutrition/2026-03-05_cep-eligibility-notification-reports.xlsx],
to the district's 2025-26 resident count less its online charter students. The department's percentages released
in spring 2024 give nearly the same result: 26.4% [DER:poverty_count/recognized_2024].

Salem-Keizer Public Schools put the gap at 114,000 students for 2023-24 [SRC:gov/racial-justice-council/2025-12-10_education-committee-minutes-and-materials.pdf p.8].
Our figure is higher, and it overstates direct certification alone. An identified student percentage counts
homeless, migrant, foster and Head Start students as well as families on food or cash aid
[SRC:ode/child-nutrition/isp-explained.pdf]. For the ten districts on a department slide, the March 2026 percentages
run 8.0 [DER:poverty_count/isp_over_dc_min] to 14.2 percentage points [DER:poverty_count/isp_over_dc_max] above the
direct-certification rates the slide gives
[SRC:gov/racial-justice-council/2025-12-10_education-committee-minutes-and-materials.pdf p.32]. The archive has no
district-level direct-certification counts for the rest of the state.

### Much of the gap comes from what each count measures

The two counts measure different things, so part of the gap is a difference in definition rather than an error.
The Census estimate, the Small Area Income and Poverty Estimates (SAIPE), counts children in families below 100% of
the federal poverty line [SRC:ode/ssf/2026-01-14_poverty-weight-description.pdf p.1]. Free meals start at 130% of the
line [SRC:ode/ssf/2026-01-14_poverty-weight-description.pdf p.1], and Oregon's food assistance program reaches
households under 200% of it [SRC:reference/odhs/oar-461-135-0505.pdf p.3]. The formula then trims the Census count
again: it counts only the share of a district's school-age children who are in its public schools
[SRC:ode/rules/oar-581-023-0102.html]. In Salem-Keizer that share was 77.67% in 2025-26, so 6,181 children in the
Census estimate became 4,800.60 students in the formula
[SRC:ode/ssf/2025-26_2nd-period-poverty-calculation_2026-02-17.pdf p.4].

The Census Bureau says its district estimates carry errors it cannot measure exactly, and that they rest more on
older survey data where tax returns can't be placed in a district
[SRC:reference/census/saipe/district-estimates-guidance_page.html]. The department's direct-certification data has no
sampling and no reporting lag, according to Salem-Keizer
[SRC:gov/racial-justice-council/2025-12-10_education-committee-minutes-and-materials.pdf p.12].

### The share counted is similar in high- and low-poverty districts

By our estimate, the formula counts a similar share of identified students at every poverty level. Ranked by the
March 2026 percentages, the fifth of districts with the fewest identified students has 23.9% of them counted
[DER:poverty_count/recognized_q1]; the fifth with the most has 28.1% [DER:poverty_count/recognized_q5]. Rural
districts have 26.8% counted [DER:poverty_count/recognized_rural] and city districts 25.3%
[DER:poverty_count/recognized_city].

The gap in percentage points does grow with poverty, because a district with more poor students has more to miss.
It is 23.1 points of all students in the lowest fifth [DER:poverty_count/points_gap_q1] and 44.2 points in the
highest [DER:poverty_count/points_gap_q5]. Salem-Keizer's chart plots the gap in points against the
direct-certification rate [SRC:gov/racial-justice-council/2025-12-10_education-committee-minutes-and-materials.pdf p.9],
which is how it reads the count as regressive, with high-poverty districts undercounted the most
[SRC:gov/racial-justice-council/2025-12-10_education-committee-minutes-and-materials.pdf p.8]. Measured as a share,
our estimate doesn't show that pattern. Both readings fit the same data: the formula misses about three of every
four identified students everywhere, and that is more students where poverty is higher.

### Most of the "most undercounted" districts sponsor online charters

Of the 10 districts Salem-Keizer lists as most undercounted, 8 sponsor an online charter school
[DER:poverty_count/sk_top10_virtual_sponsors]. Online charter students made up 86.6% of those eight districts'
2025-26 resident count [DER:poverty_count/sk_top10_virtual_admr_share]. The rule caps the formula's share of a
district's Census poverty count at 100% [SRC:ode/rules/oar-581-023-0102.html], so a district whose count is mostly
statewide online students gets no more than the poverty count for children living in the district. A charter's
poverty share is copied from its sponsor (see [Online charters](topics/virtual-charters.md)). Our estimate, which
leaves online charter students out, doesn't rank these districts among the lowest. How Salem-Keizer counted those
students isn't in its paper.

### What a switch would move between districts

With no new money, counting identified students would move money between districts, because the poverty weight's
share of the formula would grow. Salem-Keizer's model of 2023-24 finds 96 districts would lose and 77 would gain
[SRC:gov/racial-justice-council/2025-12-10_education-committee-minutes-and-materials.pdf p.10]. Our estimate with the
March 2026 percentages finds 115 losing [DER:poverty_count/reshuffle_losers] and 82 gaining
[DER:poverty_count/reshuffle_gainers]. The department's own run shows Salem-Keizer gaining about $2.77 million and
Portland and Beaverton each losing more than $5 million
[SRC:gov/racial-justice-council/2025-12-10_education-committee-minutes-and-materials.pdf p.32].

With new money, Salem-Keizer estimates the change at about $300 million a year
[SRC:gov/racial-justice-council/2025-12-10_education-committee-minutes-and-materials.pdf p.10]. That matches 114,000
students at the 0.25 weight and the department's 2024-25 amount per weighted student: $299.8 million, our check
[DER:poverty_count/sk_cost_check]. Our larger gap would cost about $426.9 million a year on the same basis, our
estimate [DER:poverty_count/cost_gap_2026], and runs high for the reasons above. Salem-Keizer backs neither
change; it asks for research first [SRC:gov/racial-justice-council/2025-12-10_education-committee-minutes-and-materials.pdf p.10].

### What a change would take

The statute leaves the method to rules of the State Board of Education. It says the count must incorporate Census
poverty data, student data from school districts "and other data identified by the board"
[SRC:legislature/ors/ors327.html]. The board's rule uses only the Census estimate and each district's student count
[SRC:ode/rules/oar-581-023-0102.html]. By our reading, the board could add district data such as direct
certification by changing its rule, while dropping Census data altogether would take a change to the statute. The
department's staff have told the Governor's Racial Justice Council it must use the Census estimate, and that it
can't change the formula on its own
[SRC:gov/racial-justice-council/2026-04-27_education-committee-minutes-and-materials.pdf p.2]
[SRC:gov/racial-justice-council/2025-12-10_education-committee-minutes-and-materials.pdf p.3]. Bills on the poverty
weight were filed in 2021, 2023 and 2025 [SRC:gov/racial-justice-council/2025-12-10_education-committee-minutes-and-materials.pdf p.29]
[SRC:gov/racial-justice-council/2025-12-10_education-committee-minutes-and-materials.pdf p.30]
[SRC:gov/racial-justice-council/2025-12-10_education-committee-minutes-and-materials.pdf p.31].

## What the sources say

### The law and the rule

- The formula adds 0.25 times the number of students in poverty families, "as determined by the Department of
  Education based on rules adopted by the State Board of Education that incorporate poverty data published by the
  United States Census Bureau, student data provided by school districts and other data identified by the board"
  [SRC:legislature/ors/ors327.html].
- The rule, last amended in 2016, has the department divide each district's student count by the Census count of
  children ages 5 to 17, cap that ratio at 100%, and multiply the Census count of children in poverty by it. The
  previous year's Census data sets the final weights [SRC:ode/rules/oar-581-023-0102.html].
- The department calculates the weight twice a year: before the school year from forecast enrollment, and in the
  school year from second-period enrollment. The second calculation is final
  [SRC:ode/ssf/2026-01-14_poverty-weight-description.pdf p.1].
- The Census estimate defines poverty as 100% of the federal poverty threshold; free lunch is at 130% and
  reduced-price lunch at 130% to 185% [SRC:ode/ssf/2026-01-14_poverty-weight-description.pdf p.1].
- In 2025-26, Salem-Keizer's student count was 77.67% of the Census count of its school-age children, so 6,181
  children in poverty in the Census estimate became 4,800.60 in the formula, and 1,200.15 weighted students
  [SRC:ode/ssf/2025-26_2nd-period-poverty-calculation_2026-02-17.pdf p.4].

### The state's meal-program data

- An identified student percentage counts students in SNAP, TANF, the Food Distribution Program on Indian
  Reservations, homeless, migrant, foster and runaway students, Head Start, Oregon Pre-K and administrative
  approvals, over all enrolled students including pre-K [SRC:ode/child-nutrition/isp-explained.pdf].
- The March 2026 district percentages are "an approximation calculated from estimated Direct Certification (SNAP,
  Medicaid), McKinney-Vento, and Migrant Education data and enrollment data"
  [SRC:ode/child-nutrition/2026-03-05_cep-eligibility-notification-reports.xlsx]. The spring 2024 percentages are "an
  approximation calculated from direct certification data and enrollment data"
  [SRC:ode/child-nutrition/2024_cep-eligibility-notification-reports.xlsx].
- Students certified for free meals through Medicaid data count toward the identified percentage; those certified
  for reduced-price meals don't [SRC:ode/child-nutrition/dc-m-at-a-glance.pdf p.1].
- Oregon's broad-based eligibility for SNAP, the federal food assistance program, covers households with countable
  income under 200% of the federal poverty level [SRC:reference/odhs/oar-461-135-0505.pdf p.3].
- The Census Bureau's district estimates split each county's estimate among districts using tax returns and older
  survey data; where tax returns can't be placed in a district, the older data weigh more. The bureau can't
  separate sampling, model and measurement error [SRC:reference/census/saipe/district-estimates-guidance_page.html].

### Salem-Keizer's paper to the Governor's Racial Justice Council (Dec. 10, 2025)

- The district built a working model of the 2023-24 formula from the department's data and found the poverty
  definition undercounted student poverty by 114,000 students
  [SRC:gov/racial-justice-council/2025-12-10_education-committee-minutes-and-materials.pdf p.8].
- It calls the definition regressive: districts with more poverty, students of color, students with disability
  plans and English learners are undercounted more
  [SRC:gov/racial-justice-council/2025-12-10_education-committee-minutes-and-materials.pdf p.8]. Its chart plots the
  percentage-point gap against the direct-certification rate
  [SRC:gov/racial-justice-council/2025-12-10_education-committee-minutes-and-materials.pdf p.9].
- Its ten most undercounted districts, by share of students in poverty recognized: Mitchell 1%, Prairie City 5%,
  Fossil 6%, Harney County Union High 9%, Santiam Canyon 10%, Blachly 10%, Harney County 11%, Marcola 12%, Scio 15%
  and Banks 18% [SRC:gov/racial-justice-council/2025-12-10_education-committee-minutes-and-materials.pdf p.9]
  [SRC:gov/racial-justice-council/2025-12-10_education-committee-minutes-and-materials.pdf p.10].
- Switching definitions with no new money: 96 districts lose and 77 gain, with Salem-Keizer gaining about $2.8
  million a year. With new money: about $300 million a year, almost every district gains and none loses, and
  Salem-Keizer gains about $24 million. The district supports neither and asks for research on the poverty
  definition and weight first [SRC:gov/racial-justice-council/2025-12-10_education-committee-minutes-and-materials.pdf p.10].
- Its comparison table puts direct certification at SNAP and Medicaid eligibility, "generally, 130% of US Census
  Poverty Level", with no sampling and no data lag
  [SRC:gov/racial-justice-council/2025-12-10_education-committee-minutes-and-materials.pdf p.12].

### The Department of Education's slides and statements

- In 2024-25 the formula's 15,949 weighted students for poverty were $167,751,582, 2% of the formula, at $10,518
  per weighted student [SRC:gov/racial-justice-council/2025-12-10_education-committee-minutes-and-materials.pdf p.20].
- The Census estimate counted 78,138 Oregon children ages 5 to 17 in poverty in 2023, 12.4% of them
  [SRC:gov/racial-justice-council/2025-12-10_education-committee-minutes-and-materials.pdf p.27]. The department
  says poverty is at its lowest in 15 years and the public schools' falling share of children also lowers the count
  [SRC:gov/racial-justice-council/2025-12-10_education-committee-minutes-and-materials.pdf p.28].
- Its run of direct certification for ten districts gives each a rate (Salem-Keizer 41.0%, Reynolds 51.0%, David
  Douglas 50.0%, Portland 24.0%, Beaverton 22.0%), a change in dollars with new money (Salem-Keizer $24,140,310.22) and a
  change with the total held (Salem-Keizer $2,766,005.93; Portland −$5,261,323.79; Beaverton −$6,268,439.15)
  [SRC:gov/racial-justice-council/2025-12-10_education-committee-minutes-and-materials.pdf p.32].
- Poverty weight bills: SB 401 (2025), HB 2735 (2023), HB 2501 and SB 444 (2021)
  [SRC:gov/racial-justice-council/2025-12-10_education-committee-minutes-and-materials.pdf p.29]
  [SRC:gov/racial-justice-council/2025-12-10_education-committee-minutes-and-materials.pdf p.30]
  [SRC:gov/racial-justice-council/2025-12-10_education-committee-minutes-and-materials.pdf p.31].
- At the December meeting, according to the council's notes, the department's Mike Wiltfong said there had been
  about 14 attempts to change the formula, which failed partly over concerns about sustainable funding, and
  answered "No we cannot" when asked whether the department could change the formula without the Legislature
  [SRC:gov/racial-justice-council/2025-12-10_education-committee-minutes-and-materials.pdf p.3].
- In April 2026, according to the notes, the department's Vanessa Clark said statute requires the Census estimate
  but not how it's used, and that without legislative action the department can't shift entirely to another data
  source [SRC:gov/racial-justice-council/2026-04-27_education-committee-minutes-and-materials.pdf p.2].

## Derived figures

| Figure | Value | Tag |
|---|---|---|
| Students the formula counts as in poverty, 2025-26 | 58,437.74 | [DER:poverty_count/formula_count_2025_26] |
| Districts compared (March 2026 percentages) | 170 | [DER:poverty_count/districts_2026] |
| Their share of the statewide resident count | 95.5% | [DER:poverty_count/coverage_2026] |
| Formula count in those districts | 58,254.92 | [DER:poverty_count/formula_count_2026] |
| Identified students those percentages imply | 220,605 | [DER:poverty_count/dc_estimate_2026] |
| Gap | 162,351 | [DER:poverty_count/gap_2026] |
| Formula count as a share of identified students | 26.4% | [DER:poverty_count/recognized_2026] |
| Same, spring 2024 percentages | 26.4% | [DER:poverty_count/recognized_2024] |
| Gap, spring 2024 percentages | 158,577 | [DER:poverty_count/gap_2024] |
| Lowest-poverty fifth: identified percentage | 30.3% | [DER:poverty_count/isp_q1] |
| Lowest-poverty fifth: share counted | 23.9% | [DER:poverty_count/recognized_q1] |
| Lowest-poverty fifth: gap, points | 23.1 | [DER:poverty_count/points_gap_q1] |
| Highest-poverty fifth: identified percentage | 61.5% | [DER:poverty_count/isp_q5] |
| Highest-poverty fifth: share counted | 28.1% | [DER:poverty_count/recognized_q5] |
| Highest-poverty fifth: gap, points | 44.2 | [DER:poverty_count/points_gap_q5] |
| Share counted: city, suburb, town, rural | 25.3%, 25.0%, 28.9%, 26.8% | [DER:poverty_count/recognized_city] [DER:poverty_count/recognized_suburb] [DER:poverty_count/recognized_town] [DER:poverty_count/recognized_rural] |
| Salem-Keizer's ten: online charter sponsors | 8 | [DER:poverty_count/sk_top10_virtual_sponsors] |
| Online charter share of those sponsors' count | 86.6% | [DER:poverty_count/sk_top10_virtual_admr_share] |
| Identified percentage above the slide's rate, ten districts | 8.0 to 14.2 points | [DER:poverty_count/isp_over_dc_min] [DER:poverty_count/isp_over_dc_max] |
| No new money: districts gaining, losing | 82, 115 | [DER:poverty_count/reshuffle_gainers] [DER:poverty_count/reshuffle_losers] |
| Salem-Keizer's 114,000 at 0.25 and $10,518 | $299.8 million | [DER:poverty_count/sk_cost_check] |
| Our gap at 0.25 and $10,518 | $426.9 million | [DER:poverty_count/cost_gap_2026] |

Assumptions for the estimates are in each row of `derived/poverty_count.csv`: the percentage applies to the
district's 2025-26 resident count less its online charters, and the no-new-money count ignores the extended count
and the teacher-experience adjustment.
