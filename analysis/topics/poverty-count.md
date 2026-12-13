---
title: >
  How the school funding formula counts poverty
description: >
  The State School Fund formula's Census count of students in poverty is about a quarter of the students Oregon's
  school meal data identify, by our estimate.
summary: >
  The State School Fund formula counts students in poverty with a Census estimate of children below the poverty
  line. By our estimate, that is about a quarter of the students the state's school meal data identify.
group: How it's shared
---
# Counting students in poverty: the formula's Census count and the state's own data

Issue #378. Copied values: `data/cep_isp.csv` (the Oregon Department of Education's district-wide identified
student percentages, matched by name to the districts in `data/ssf_districts_2026-27.csv`; copied from the two
archived workbooks with a one-off script, since the tools read no spreadsheets), `data/ssf_districts_2026-27.csv`
(2025-26 counts as printed in the department's November 2026 estimates) and `data/virtual_charters_2025-26.csv`.
Our calculations: `derived/poverty_count.csv`, written by `tools/derive_poverty_count.py`. Which weight the formula
should give poverty is a separate question (#19).

## Analysis

### By our estimate, the formula counts about a quarter of the students the state's meal data identify

By our estimate, the formula counts about a quarter of the students the Oregon Department of Education's school meal
data identify, in districts holding 95.5% of resident students [DER:poverty_count/coverage_2026]. The formula counted 58,456.10 students in poverty statewide in 2025-26
[SRC:ode/ssf/2025-26_2nd-period-poverty-calculation_2026-02-17.pdf p.6]. Identified students are those in food or cash assistance, foster
care, Head Start and similar programs, and homeless, migrant and runaway students [SRC:ode/child-nutrition/isp-explained.pdf]. The department estimates its March 2026 percentages from direct
certification, which matches school records with families on food assistance or Medicaid, and from homeless and
migrant student counts [SRC:ode/child-nutrition/2026-03-05_cep-eligibility-notification-reports.xlsx].

By our estimate, the department's March 2026 identified student percentages imply 220,605 identified students in the
districts our analysis could compare [DER:poverty_count/dc_estimate_2026]. Those districts hold 95.5% of the statewide count of
resident students [DER:poverty_count/coverage_2026]. That is 162,351 more than the formula counts there
[DER:poverty_count/gap_2026], so the formula counts 26.4% of them [DER:poverty_count/recognized_2026]. Our estimate
applies each district's percentage to its 2025-26 resident count less its online charter students, and uses the
2025-26 counts as the department printed them beside its 2026-27 counts in its Nov. 16, 2026 State School Fund
pages [SRC:ode/ssf/2026-27_admw-breakout_2026-11-16.pdf p.1], not the February 2026 calculation. The percentages
released in spring 2024 give nearly the same share, 26.5% [DER:poverty_count/recognized_2024].

Salem-Keizer Public Schools put the gap at 114,000 students for 2023-24
[SRC:gov/racial-justice-council/2025-12-10_education-committee-minutes-and-materials.pdf p.8], from adding direct
certification data to the Census data [SRC:gov/racial-justice-council/2025-12-10_education-committee-minutes-and-materials.pdf p.10].
Our figure is for 2025-26 and is higher. The March 2026 percentages also count homeless and migrant students
[SRC:ode/child-nutrition/2026-03-05_cep-eligibility-notification-reports.xlsx]. By our reading, that doesn't explain
the difference: the spring 2024 percentages, which the department describes as calculated from direct certification
data and enrollment data [SRC:ode/child-nutrition/2024_cep-eligibility-notification-reports.xlsx], give 26.5%
[DER:poverty_count/recognized_2024]. For the 10 districts on a department slide, the department's March 2026 percentages run 8.0 [DER:poverty_count/isp_over_dc_min] to 14.2 percentage points
[DER:poverty_count/isp_over_dc_max] above the direct-certification rates the slide gives
[SRC:gov/racial-justice-council/2025-12-10_education-committee-minutes-and-materials.pdf p.32]. The slide doesn't
say how or for which year those rates were measured, and the archive has no district-level direct-certification
counts for the rest of the state.

### Part of the gap comes from what each count measures

The two counts measure different things, so part of the gap is a difference in definition rather than an error.
The Census estimate, the Small Area Income and Poverty Estimates (SAIPE), counts children in families below 100% of
the federal poverty line [SRC:ode/ssf/2026-01-14_poverty-weight-description.pdf p.1]. Free lunch reaches families up
to 130% of the line [SRC:ode/ssf/2026-01-14_poverty-weight-description.pdf p.1], and Oregon's food assistance program
reaches households under 200% of it [SRC:reference/odhs/oar-461-135-0505.pdf p.3].

The formula then trims the Census count. It multiplies the Census count of children in poverty by the ratio of the
district's student count to the Census count of all its school-age children, capped at 100%
[SRC:ode/rules/oar-581-023-0102.html]. In Salem-Keizer that ratio was 77.67% in 2025-26, so 6,181 children in the
Census estimate became 4,800.60 students in the formula
[SRC:ode/ssf/2025-26_2nd-period-poverty-calculation_2026-02-17.pdf p.4]. The same 0.25 weight also covers foster
children and children in neglected and delinquent facilities, counted separately [SRC:legislature/ors/ors327.html];
our comparison leaves them out.

Each count has its own weakness. The Census Bureau's guidance, written for its 2009 estimates, says its district
estimates carry errors whose exact size is unknown. Its median relative standard error for the count of children in
poverty runs from 67% of the estimate in districts of under 2,500 people to 15% in districts of 65,000 and up,
figures it calls an approximate upper bound on the uncertainty in its 2010 estimates, after a change in method
that year [SRC:reference/census/saipe/district-estimates-guidance_page.html].
Direct certification has no sampling and no reporting lag, according to Salem-Keizer
[SRC:gov/racial-justice-council/2025-12-10_education-committee-minutes-and-materials.pdf p.12]. By our reading,
it misses eligible families who aren't enrolled in food assistance or Medicaid; the archive has no source on how
many there are.

### The share counted is similar in high- and low-poverty districts

By our estimate, the formula counts a similar share of identified students at every poverty level. Ranked by their
March 2026 identified percentages, the fifth of districts with the lowest percentages has 23.9% of its identified
students counted [DER:poverty_count/recognized_q1]; the fifth with the highest has 28.1%
[DER:poverty_count/recognized_q5]. Rural districts have 26.8% counted [DER:poverty_count/recognized_rural] and city
districts 25.3% [DER:poverty_count/recognized_city].

The gap as a share of all students does grow with poverty, because a district with more poor students has more to
miss. Identified students the formula doesn't count equal 23.1 percentage points of all students in the lowest fifth
[DER:poverty_count/points_gap_q1] and 44.2 points in the highest [DER:poverty_count/points_gap_q5]. Salem-Keizer's
chart plots that kind of gap against the direct-certification rate, by our reading of its axis
[SRC:gov/racial-justice-council/2025-12-10_education-committee-minutes-and-materials.pdf p.9]. It reads the count as
regressive, with high-poverty districts undercounted the most
[SRC:gov/racial-justice-council/2025-12-10_education-committee-minutes-and-materials.pdf p.8].

Measured as a share, our estimate doesn't show that pattern. Both readings fit the same data. In every group of
districts, the formula counts about a quarter of identified students. Where poverty is higher, the three-quarters it
doesn't count is a larger number of students.

### Most of the "most undercounted" districts sponsor online charters

Of the 10 districts Salem-Keizer lists as most undercounted, 8 sponsor an online charter school, by our reading of
its list [DER:poverty_count/sk_top10_virtual_sponsors]. The paper cuts off one district's name as "Harney County S"
[SRC:gov/racial-justice-council/2025-12-10_education-committee-minutes-and-materials.pdf p.10]. Our reading is
Harney County SD 4; if it is Harney County SD 3, which sponsors no online charter, the count is seven, and the share
below changes. Online charter students made up 86.6% of those eight
districts' 2025-26 resident count [DER:poverty_count/sk_top10_virtual_admr_share]. The rule caps the ratio of
students to school-age children at 100% [SRC:ode/rules/oar-581-023-0102.html]. So a district whose count is mostly
online students from across the state gets no more than the Census poverty count for children living in it.

Online charters don't add poverty counts of their own. A charter's weighted count assumes the same share of
children in poverty as the district where it is located [SRC:legislature/ors/ors338.html]. Salem-Keizer's paper doesn't say how it counted
online charter students [SRC:gov/racial-justice-council/2025-12-10_education-committee-minutes-and-materials.pdf].
Our estimate leaves online charter students out, so for these districts it compares only the students outside
their online charters.

### What a switch would move between districts

With no new money, counting identified students would move money between districts, because the poverty weight's
share of the formula would grow. Salem-Keizer's model of adding direct certification to the Census data for 2023-24
finds 96 districts would lose and 77 would gain
[SRC:gov/racial-justice-council/2025-12-10_education-committee-minutes-and-materials.pdf p.10]. Our estimate, which
swaps the count outright with the March 2026 percentages, finds 88 of the districts compared losing
[DER:poverty_count/reshuffle_losers] and 82 gaining [DER:poverty_count/reshuffle_gainers]. It leaves out the
statute's provision that funds the greater of a district's current or prior-year weighted count
[SRC:legislature/ors/ors327.html] and the teacher-experience adjustment. The department's own run shows Salem-Keizer gaining about $2.77
million and Portland and Beaverton each losing more than $5 million
[SRC:gov/racial-justice-council/2025-12-10_education-committee-minutes-and-materials.pdf p.32].

With new money, Salem-Keizer estimates the cost at about $300 million a year
[SRC:gov/racial-justice-council/2025-12-10_education-committee-minutes-and-materials.pdf p.10]. That is close to our
check of $299.8 million, 114,000 students at the 0.25 weight and the department's 2024-25 amount per weighted student
[DER:poverty_count/sk_cost_check]. On the same basis, our larger gap would cost about $426.9 million a year, by our
estimate [DER:poverty_count/cost_gap_2026]. That is 2.54 times what the poverty weight paid in 2024-25
[DER:poverty_count/cost_gap_2026_vs_poverty_2024_25], $167.8 million
[SRC:gov/racial-justice-council/2025-12-10_education-committee-minutes-and-materials.pdf p.20]. By our reading, it is
higher than weighting only students below the poverty line would be, because identified students include families
above it.

The concerns the archive records are about funding. The department's school finance and facilities administrator,
Mike Wiltfong [SRC:gov/racial-justice-council/2025-12-10_education-committee-minutes-and-materials.pdf p.16], said about 14 recent attempts to change the State School Fund formula, not only its poverty count,
failed partly over concerns about sustainable funding, according to the council's notes
[SRC:gov/racial-justice-council/2025-12-10_education-committee-minutes-and-materials.pdf p.3]. A department slide on
the 2025 special education cap bills names the same problem: moving money between districts without new funds to
hold them harmless
[SRC:gov/racial-justice-council/2025-12-10_education-committee-minutes-and-materials.pdf p.29]. Salem-Keizer backs
neither switching the count without new money nor switching it with new money, saying the one without new money "could do more harm than good across the state", and asks for
research first [SRC:gov/racial-justice-council/2025-12-10_education-committee-minutes-and-materials.pdf p.10].

### What a change would take

The statute leaves the method to rules of the State Board of Education. It says the count must incorporate Census
poverty data, student data from school districts "and other data identified by the board"
[SRC:legislature/ors/ors327.html]. The board's rule uses only the Census estimate and each district's student count
[SRC:ode/rules/oar-581-023-0102.html]. By our reading, the board could add district data such as direct
certification by changing its rule, while dropping Census data altogether would take a change to the statute.

The department's statements point both ways. In December 2025 Wiltfong told the Governor's Racial Justice Council
the department can't change the formula without the Legislature, and that if it did, the Legislature would override
it [SRC:gov/racial-justice-council/2025-12-10_education-committee-minutes-and-materials.pdf p.3]
[SRC:gov/racial-justice-council/2025-12-10_education-committee-minutes-and-materials.pdf p.4]. In April 2026 the
department's Vanessa Clark said the statute requires the Census estimate but not how it's used, leaving the
department room to change that, though it can't shift entirely to another source without legislative action
[SRC:gov/racial-justice-council/2026-04-27_education-committee-minutes-and-materials.pdf p.2]. Bills on the poverty
weight were filed in 2021, 2023 and 2025 [SRC:gov/racial-justice-council/2025-12-10_education-committee-minutes-and-materials.pdf p.29]
[SRC:gov/racial-justice-council/2025-12-10_education-committee-minutes-and-materials.pdf p.30]
[SRC:gov/racial-justice-council/2025-12-10_education-committee-minutes-and-materials.pdf p.31]; none passed,
according to Wiltfong [SRC:gov/racial-justice-council/2025-12-10_education-committee-minutes-and-materials.pdf p.3].

## What the sources say

### The law and the rule

- The formula adds 0.25 times the number of students in poverty families, "as determined by the Department of
  Education based on rules adopted by the State Board of Education that incorporate poverty data published by the
  United States Census Bureau, student data provided by school districts and other data identified by the board"
  [SRC:legislature/ors/ors327.html].
- The same 0.25 weight also applies to children in foster homes and in state-recognized facilities for neglected
  and delinquent children, each counted from Department of Human Services reports [SRC:legislature/ors/ors327.html].
- A district's extended weighted count is its weighted count or the prior year's, whichever is greater
  [SRC:legislature/ors/ors327.html].
- The department's Nov. 16, 2026 State School Fund pages print each district's 2025-26 counts beside its 2026-27
  counts, the poverty count included [SRC:ode/ssf/2026-27_admw-breakout_2026-11-16.pdf p.1].
- A charter school's weighted count assumes the same share of children in poverty as the district where it is
  located [SRC:legislature/ors/ors338.html].
- The rule, last amended in 2016, has the department divide each district's student count by the Census count of
  children ages 5 to 17, cap that ratio at 100%, and multiply the Census count of children in poverty by it. The
  previous year's Census data sets the final weights [SRC:ode/rules/oar-581-023-0102.html].
- The department calculates the weight twice a year: before the school year from forecast enrollment, and in the
  school year from second-period enrollment. The second calculation is final
  [SRC:ode/ssf/2026-01-14_poverty-weight-description.pdf p.1].
- The Census estimate defines poverty as 100% of the federal poverty threshold; free lunch is at 130% and
  reduced-price lunch at 130% to 185% [SRC:ode/ssf/2026-01-14_poverty-weight-description.pdf p.1].
- The department's 2025-26 calculation totals 531,072.60 resident students, 624,816 Census school-age children,
  72,345 Census children in poverty and 58,456.10 students in poverty for the formula
  [SRC:ode/ssf/2025-26_2nd-period-poverty-calculation_2026-02-17.pdf p.6].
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
- The Census Bureau's guidance on district estimates, written for its 2009 estimates and an approximate upper
  bound on the uncertainty in its 2010 estimates, says the exact size and direction of errors are unknown. District estimates
  split each county's estimate using tax returns and older survey data, which weigh more where tax returns can't be
  placed in a district. The median coefficient of variation of the count of children in poverty runs from 0.67 for
  districts under 2,500 people to 0.15 for 65,000 and up [SRC:reference/census/saipe/district-estimates-guidance_page.html].

### Salem-Keizer's paper to the Governor's Racial Justice Council (Dec. 10, 2025)

- The district built a working model of the 2023-24 formula from the department's data and found the poverty
  definition undercounted student poverty by 114,000 students
  [SRC:gov/racial-justice-council/2025-12-10_education-committee-minutes-and-materials.pdf p.8].
- It calls the definition regressive: districts with more poverty, students of color, students with disability
  plans and English learners are undercounted more
  [SRC:gov/racial-justice-council/2025-12-10_education-committee-minutes-and-materials.pdf p.8]. Its chart plots the
  percentage-point gap against the direct-certification rate
  [SRC:gov/racial-justice-council/2025-12-10_education-committee-minutes-and-materials.pdf p.9].
- Its ten most undercounted districts (the 11% row is cut off as "Harney County S"), by share of students in poverty recognized: Mitchell 1%, Prairie City 5%,
  Fossil 6%, Harney County Union High 9%, Santiam Canyon 10%, Blachly 10%, Harney County 11%, Marcola 12%, Scio 15%
  and Banks 18% [SRC:gov/racial-justice-council/2025-12-10_education-committee-minutes-and-materials.pdf p.9]
  [SRC:gov/racial-justice-council/2025-12-10_education-committee-minutes-and-materials.pdf p.10].
- Changing the definition to include both the Census data and local direct certification data would add 114,000
  students. With no new money, 96 districts lose and 77 gain, with Salem-Keizer gaining about $2.8 million a year.
  With new money, about $300 million a year, nearly all districts gain and none is harmed, and Salem-Keizer gains
  about $24 million. The district says the first "could do more harm than good across the state", supports neither,
  and asks for research on the poverty definition and weight first [SRC:gov/racial-justice-council/2025-12-10_education-committee-minutes-and-materials.pdf p.10].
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
- Its slide "What if we use Direct Certification for weighting?" gives ten districts a direct-certification rate
  (Salem-Keizer 41.0%, Reynolds 51.0%, David Douglas 50.0%, Portland 24.0%, Beaverton 22.0%), a "Change in $"
  (Salem-Keizer $24,140,310.22) and a "$ Variance Prorate" (Salem-Keizer $2,766,005.93; Portland ($5,261,323.79);
  Beaverton ($6,268,439.15))
  [SRC:gov/racial-justice-council/2025-12-10_education-committee-minutes-and-materials.pdf p.32].
- A slide on 2025 bills says the special education cap proposals "has parallels in challenges of redistribution of
  funds without additional funding to hold school districts harmless"
  [SRC:gov/racial-justice-council/2025-12-10_education-committee-minutes-and-materials.pdf p.29].
- Poverty weight bills: SB 401 (2025), HB 2735 (2023), HB 2501 and SB 444 (2021)
  [SRC:gov/racial-justice-council/2025-12-10_education-committee-minutes-and-materials.pdf p.29]
  [SRC:gov/racial-justice-council/2025-12-10_education-committee-minutes-and-materials.pdf p.30]
  [SRC:gov/racial-justice-council/2025-12-10_education-committee-minutes-and-materials.pdf p.31].
- At the December meeting, according to the council's notes, the department's school finance and facilities administrator, Mike Wiltfong [SRC:gov/racial-justice-council/2025-12-10_education-committee-minutes-and-materials.pdf p.16], said there had been
  about 14 attempts to change the formula, which failed partly over concerns about sustainable funding, and
  answered "No we cannot" when asked whether the department could change the formula without the Legislature
  [SRC:gov/racial-justice-council/2025-12-10_education-committee-minutes-and-materials.pdf p.3]. When a council member
  said the department could change it but would face political pushback, he answered "Yes, legislature would go over
  top of us and fix it" [SRC:gov/racial-justice-council/2025-12-10_education-committee-minutes-and-materials.pdf p.4].
  He also said none of the poverty bills made it to enrollment
  [SRC:gov/racial-justice-council/2025-12-10_education-committee-minutes-and-materials.pdf p.3].
- In April 2026, according to the notes, the department's Vanessa Clark said statute requires the Census estimate
  but not how it's used ("We have room for how we change it"), and that without legislative action the department can't shift entirely to another data
  source [SRC:gov/racial-justice-council/2026-04-27_education-committee-minutes-and-materials.pdf p.2].

## Derived figures

| Figure | Value | Tag |
|---|---|---|
| Districts compared (March 2026 percentages) | 170 | [DER:poverty_count/districts_2026] |
| Their share of the statewide resident count | 95.5% | [DER:poverty_count/coverage_2026] |
| Formula count in those districts | 58,254.92 | [DER:poverty_count/formula_count_2026] |
| Identified students those percentages imply | 220,605 | [DER:poverty_count/dc_estimate_2026] |
| Gap | 162,351 | [DER:poverty_count/gap_2026] |
| Formula count as a share of identified students | 26.4% | [DER:poverty_count/recognized_2026] |
| Same, spring 2024 percentages | 26.5% | [DER:poverty_count/recognized_2024] |
| Gap, spring 2024 percentages | 158,759 | [DER:poverty_count/gap_2024] |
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
| No new money: districts compared gaining, losing | 82, 88 | [DER:poverty_count/reshuffle_gainers] [DER:poverty_count/reshuffle_losers] |
| Salem-Keizer's 114,000 at 0.25 and $10,518 | $299.8 million | [DER:poverty_count/sk_cost_check] |
| Our gap at 0.25 and $10,518 | $426.9 million | [DER:poverty_count/cost_gap_2026] |
| That cost against the poverty weight's 2024-25 dollars | 2.54 times | [DER:poverty_count/cost_gap_2026_vs_poverty_2024_25] |

Assumptions for the estimates are in each row of `derived/poverty_count.csv`: the percentage applies to the
district's 2025-26 resident count less its online charters; the no-new-money count covers only the districts
compared and ignores the extended count and the teacher-experience adjustment.
