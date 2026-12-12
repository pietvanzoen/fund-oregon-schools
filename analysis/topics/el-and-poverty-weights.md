---
title: >
  English learner and poverty weights in the formula
description: >
  How the formula weights English learners and students in poverty, what a cost study for lawmakers
  found, and who gains if the poverty weight doubles.
summary: >
  The formula counts each English learner as 1.5 students and each student counted in poverty as 1.25. A 2025 cost
  study for the Legislature found the English learner weight close to its estimate and state funding barely tied to
  poverty.
group: How it's shared
---
# English learner and poverty weights in the formula

Decision this informs: `decisions.md#formula-2027`. Our calculations: `derived/el_and_poverty_weights.csv`, written by
`tools/derive_el_and_poverty_weights.py` from ODE's Nov. 16, 2026 estimate of 2026-27 (`data/ssf_districts_2026-27.csv`).

## Analysis

### The formula adds half a student for each English learner and a quarter for each student counted in poverty

State law adds 0.5 to a district's weighted count for each student in an English language learner program, and 0.25
for each student the Oregon Department of Education counts in a poverty family, each child in foster care and each
child in a facility for neglected and delinquent children [SRC:legislature/ors/ors327.html]. The poverty count rests
on U.S. Census Bureau data [SRC:legislature/ors/ors327.html], at 100% of the federal poverty level
[SRC:legislature/olis/2025I1/317452_hed-new-mexico-family-income-index-staff-chart.pdf p.1].

In the department's 2026-27 estimate, 57,645 English learners [DER:el_and_poverty_weights/el_students] and 57,941
students counted in poverty [DER:el_and_poverty_weights/poverty_students] add 4.4%
[DER:el_and_poverty_weights/el_share_admw] and 2.2% [DER:el_and_poverty_weights/poverty_share_admw] to all
districts' weighted count. The department's own breakdown for 2024-25 is close: 4.55% and 2.41%
[SRC:gov/racial-justice-council/2026-04-27_education-committee-minutes-and-materials.pdf p.29].

In dollars, at the statewide target of $11,638 per weighted student [DER:el_and_poverty_weights/per_weighted_student],
each English learner brings about $5,819 more [DER:el_and_poverty_weights/el_extra_per_student] and each student
counted in poverty about $2,909 more [DER:el_and_poverty_weights/poverty_extra_per_student]. By our rough estimate,
that is about $336 million [DER:el_and_poverty_weights/el_gpg_m] and $168 million
[DER:el_and_poverty_weights/poverty_gpg_m] of 2026-27 formula money, state and local together; the estimate counts
only this year's students.

The formula counts 11.0% of resident students in poverty [DER:el_and_poverty_weights/poverty_share_admr]. The
department's own measure for tracking results, which counts students whose families get benefits such as food
assistance, put about a third, 33.4%, in poverty in 2024-25 [SRC:ode/qec/2026_qem_report.pdf p.20]. The two count
different things; how far the formula's count falls short district by district is separate research.

Two other state grants already use a poverty weight of 0.5 instead of 0.25: the Student Investment Account's grants
to districts [SRC:legislature/ors/ors327.html] and the Statewide Education Initiatives Account's payments to education
service districts [SRC:legislature/ors/ors327.html].

### Only one archived study tests the weights against costs, and it rates the English learner weight close

The American Institutes for Research (AIR) cost study for the Legislature's research office, January 2025, estimated
what each district would need to reach an outcome target AIR recommends: one standard deviation above Oregon's
average [SRC:legislature/lpro/2025-01_air_cost-of-adequacy.pdf p.36]. It is the archive's only test of the weights
against costs. The 2026 Quality Education Model report describes the 0.5 English learner weight but doesn't test it
[SRC:ode/qec/2026_qem_report.pdf p.27], and the model offers no distribution formula
[SRC:legislature/lpro/2025-01_air_cost-of-adequacy.pdf p.43].

For English learners, AIR's figure and the formula's are close where English learners are few, and AIR's is higher
where they are many. Our comparison: in a district where 10% of students are English learners, the formula adds 5.0%
per student [DER:el_and_poverty_weights/el_formula_uplift_10] and AIR's model 5.3%
[DER:el_and_poverty_weights/el_air_uplift_10]; at 25%, 12.5% [DER:el_and_poverty_weights/el_formula_uplift_25] and
13.9% [DER:el_and_poverty_weights/el_air_uplift_25]; at 45%, 22.5%
[DER:el_and_poverty_weights/el_formula_uplift_45] and 26.4% [DER:el_and_poverty_weights/el_air_uplift_45]. AIR's 5.3%
for 10% is its own worked example [SRC:legislature/lpro/2025-01_air_cost-of-adequacy.pdf p.35].

For poverty, no figure-for-figure comparison is possible: AIR measures need with an index that mixes Census poverty,
neighbourhood income and regional wages [SRC:legislature/lpro/2025-01_air_cost-of-adequacy.pdf p.13], while the
formula counts students. AIR's findings point one way:

- State and local spending per student barely moved with district Census child poverty in 2022-23 (a correlation of
  0.005) [SRC:legislature/lpro/2025-01_air_cost-of-adequacy.pdf p.20], and AIR concluded that the distribution "is not
  progressive enough with regards to student needs" [SRC:legislature/lpro/2025-01_air_cost-of-adequacy.pdf p.47].
- Its estimated shortfall was $2,702 per student in the least needy fifth of districts and $7,992 in the neediest
  [SRC:legislature/lpro/2025-01_air_cost-of-adequacy.pdf p.42].
- Its companion report found Oregon's state and local funding regressive by poverty since 2013-14 on one national
  measure, and noted the formula adds nothing for a high concentration of need
  [SRC:legislature/lpro/2024-10_air_funding-alternatives.pdf p.34] [SRC:legislature/lpro/2024-10_air_funding-alternatives.pdf p.35].
- On that same kind of measure, the formula's poverty weight is small: it adds at most 7.7% to any district's count
  among districts with 1,000 or more students [DER:el_and_poverty_weights/poverty_uplift_max].

What weighs against reading too much into this: AIR's figures are statistical estimates of what reaching its chosen
target would cost, not what districts spend, and AIR itself says the Legislature must decide whether to use them
[SRC:legislature/lpro/2024-10_air_funding-alternatives.pdf p.36]. Its 2024 comparison table lists Oregon's poverty
weight as 1.5 [SRC:legislature/lpro/2024-10_air_funding-alternatives.pdf p.28], which doesn't match the 0.25 in law;
its 2025 formula review gives 0.25 [SRC:legislature/olis/2025R1/292380_air-current-formula-review.pdf p.15]. Money
outside the formula, such as the Student Investment Account above, also follows poverty, and AIR's spending figures
include it.

### Most states weight both groups; Oregon uses one flat weight for each

AIR's 2024 survey found 45 states add money for economically disadvantaged students and 48 for English learners.
Oregon is among 19 states with a single weight for each; 20 states use several weights for poverty, often rising with
its concentration [SRC:legislature/lpro/2024-10_air_funding-alternatives.pdf p.10]
[SRC:legislature/lpro/2024-10_air_funding-alternatives.pdf p.11]. California adds 65% of its base grant for each
student above a 55% share of high-need students [SRC:legislature/lpro/2024-10_air_funding-alternatives.pdf p.10], and
Colorado's weight for low-income students ran from 1.12 to 1.30 with concentration
[SRC:legislature/lpro/2024-10_air_funding-alternatives.pdf p.22]. The Education Commission of the States' 50-state
tables, which AIR drew on, could not be fetched for this page.

The Education Law Center, a school-funding advocacy group, grades states on how their state and local funding varies
with Census poverty. In its 2026 report, on 2024 data, it estimated that a high-poverty Oregon district gets 5% less
per student than a low-poverty one ($18,374 against $19,367), ranked Oregon 37th of 48 and graded it F
[SRC:orgs/elc/2026-11_making-the-grade-2026.pdf p.19]. Like AIR's national measure, that counts all state and local
money, not only the formula.

### Doubling the poverty weight would move about $28 million among districts

Senate Bill 401 (2025), sponsored by Sen. Fred Girod, would raise the poverty weight from 0.25 to 0.5, leaving foster
care and neglected and delinquent children at 0.25 [SRC:legislature/bills/2025R1_SB401_introduced.pdf p.1]
[SRC:legislature/bills/2025R1_SB401_introduced.pdf p.2]. It stayed in the Senate Committee on Education
[SRC:legislature/bills/2025R1_SB401_overview.html]. Two 2021 bills proposed the same doubling and also stayed in
committee: House Bill 2501, whose sponsors included Reps. Ricki Ruiz and Zach Hudson
[SRC:legislature/bills/2021R1_HB2501_introduced.pdf p.1] [SRC:legislature/bills/2021R1_HB2501_overview.html], and
Senate Bill 444, which also doubled the foster care and neglected and delinquent weights
[SRC:legislature/bills/2021R1_SB444_introduced.pdf p.1] [SRC:legislature/bills/2021R1_SB444_overview.html].

Our estimate runs SB 401 through the department's 2026-27 estimate with the same total and the same student counts:

- 90 districts would gain [DER:el_and_poverty_weights/sb401_districts_up] and 103 would lose
  [DER:el_and_poverty_weights/sb401_districts_down]. About $28.0 million would go to districts that gain
  [DER:el_and_poverty_weights/sb401_gain_m], and $27.0 million would come from districts that lose
  [DER:el_and_poverty_weights/sb401_loss_m]; the rest comes from students the department funds outside the district
  pages and from districts whose local taxes cover their formula amount.
- Roughly, districts where more than about 11.0% of students are counted in poverty gain
  [DER:el_and_poverty_weights/sb401_break_even_share]. Each student counted in poverty would bring about $5,694 more
  [DER:el_and_poverty_weights/sb401_poverty_extra_per_student], while the amount per weighted student falls from
  $11,638 [DER:el_and_poverty_weights/per_weighted_student] to $11,388
  [DER:el_and_poverty_weights/sb401_per_weighted_student].
- The largest gain is David Douglas's, $2.02 million [DER:el_and_poverty_weights/sb401_top_gain_m]; the largest loss is
  Beaverton's, $4.09 million [DER:el_and_poverty_weights/sb401_top_loss_m]. Reynolds,
  where 17.3% of students are counted in poverty [DER:el_and_poverty_weights/reynolds_poverty_share_admr], gains $1.56
  million [DER:el_and_poverty_weights/sb401_reynolds_gain_m], $121 per weighted student
  [DER:el_and_poverty_weights/sb401_reynolds_gain_per_admw]. Salem-Keizer gains $1.95 million
  [DER:el_and_poverty_weights/sb401_salem_keizer_gain_m]. Portland, at 8.4%
  [DER:el_and_poverty_weights/portland_poverty_share_admr], loses $2.75 million
  [DER:el_and_poverty_weights/sb401_portland_loss_m], $53 per weighted student
  [DER:el_and_poverty_weights/sb401_portland_loss_per_admw].
- If no district were to lose, the cost is either about $27.0 million to make up the losses, or about $170 million of
  added formula money, state and local, to fund the extra weight at today's rate
  [DER:el_and_poverty_weights/sb401_added_cost_m].

Analysis: if the Legislature doubles the weight without changing how poverty is counted, then the change is modest
next to a district's budget, and districts with lower poverty pay for it unless money is added. Counting students
the way the department's own measure does would be a different and larger change: a Salem-Keizer model reported in
the press would add all directly certified students at the current weight, cutting the base by about $400 per
student [NEWS:NEWS-20260709-oregonian-1]. The [formula calculator](/tools/formula-calculator/) runs other weights the
same way.

### Where the 2027 decision stands

In July 2026, House Education chair Hudson said he would work toward a broader formula rewrite for the 2027 session,
with changes in effect by 2029-30; Speaker Julie Fahey said the goal is broader than measuring poverty; a spokesperson
for Gov. Tina Kotek said she is open to talks on poverty weighting and the special education cap; and the department
said it would weigh targeted investments before broader structural changes [NEWS:NEWS-20260709-oregonian-1]. The
Coalition of Oregon School Administrators warned that past bills stalled without new money to soften the losses
[NEWS:NEWS-20260709-oregonian-1]. As of Dec. 12, 2026, the archive has no 2027 bill text on the weights.

## What the sources say

### The weights in law

- ADMw adds "0.5 for each student in average daily membership eligible for and enrolled in an English language learner
  program" and 0.25 times the sum of students in poverty families (as the department determines under State Board
  rules that use Census Bureau poverty data, district student data and other data), children in foster homes and
  children in facilities for neglected and delinquent children [SRC:legislature/ors/ors327.html].
- The total extra weight for any student may not exceed 2.0, not counting the poverty and small school weights
  [SRC:legislature/ors/ors327.html].
- Student Investment Account grants use ADMw "except that the additional amount allowed for students who are in
  poverty families ... shall be 0.5" [SRC:legislature/ors/ors327.html]; so do the Statewide Education Initiatives
  Account's payments to education service districts [SRC:legislature/ors/ors327.html].
- A Legislative Policy and Research Office chart for the House Education Committee (Sept. 8, 2026) contrasts the
  formula's poverty weight (Census data only, 100% of the federal poverty level, used to distribute funding) with the
  department's Students Experiencing Poverty measure (direct certification of program enrollment, 130% to 200% of the
  federal poverty level, used to track outcomes)
  [SRC:legislature/olis/2025I1/317452_hed-new-mexico-family-income-index-staff-chart.pdf p.1].
- The department's 2024-25 breakdown of weighted students: English learners 30,167 (4.55%), poverty 15,946 (2.41%),
  foster 588 (0.09%) [SRC:gov/racial-justice-council/2026-04-27_education-committee-minutes-and-materials.pdf p.29].
- The 2026 Quality Education Model report: English learners in programs "receive additional 0.5 weight in the State
  School Fund distribution formula to provide specialized language development support"
  [SRC:ode/qec/2026_qem_report.pdf p.27]; under the 2022 definition, 33.4% of enrolled students experience poverty
  [SRC:ode/qec/2026_qem_report.pdf p.20].

### The AIR studies for the Legislature

- Cost study: the English learner raw weight is 1.682 and the economic disadvantage index's 1.452 in the model for
  the higher target [SRC:legislature/lpro/2025-01_air_cost-of-adequacy.pdf p.34]; effective weight = raw weight raised
  to the district's share, so 10% English learners gives 1.053, "5.3% more per pupil"
  [SRC:legislature/lpro/2025-01_air_cost-of-adequacy.pdf p.35]. AIR recommends the base and weights for the target of
  one standard deviation above the statewide average [SRC:legislature/lpro/2025-01_air_cost-of-adequacy.pdf p.36].
- The index combines the income-to-poverty ratio, the Census poverty rate and a wage index
  [SRC:legislature/lpro/2025-01_air_cost-of-adequacy.pdf p.13].
- Correlation of state and local spending per pupil with district Census child poverty: 0.005
  [SRC:legislature/lpro/2025-01_air_cost-of-adequacy.pdf p.20]. "In general, the current funding model in Oregon does
  not appear to lead to substantial differentiation in state and local expenditures per pupil with respect to either
  the ODE-reported economic disadvantage rates or the EDI measure"
  [SRC:legislature/lpro/2025-01_air_cost-of-adequacy.pdf p.21].
- Average additional funding needed: $2,702 per pupil in the lowest fifth of districts by economic need, $7,992 in the
  highest [SRC:legislature/lpro/2025-01_air_cost-of-adequacy.pdf p.42]. "The results also suggest that the distribution
  of funding is not progressive enough with regards to student needs and other district characteristics"
  [SRC:legislature/lpro/2025-01_air_cost-of-adequacy.pdf p.47].
- The Quality Education Model "does not offer recommendations on a particular formula"
  [SRC:legislature/lpro/2025-01_air_cost-of-adequacy.pdf p.43].
- Funding alternatives report: 45 states adjust for economically disadvantaged or at-risk students; 19 with a single
  weight or dollar amount, Oregon among them, and 20 with multiple weights [SRC:legislature/lpro/2024-10_air_funding-alternatives.pdf p.10];
  48 adjust for English learners, Oregon among 19 with a single weight [SRC:legislature/lpro/2024-10_air_funding-alternatives.pdf p.11].
  California's concentration grant adds 65% of the base grant for each student above 55% at-risk
  [SRC:legislature/lpro/2024-10_air_funding-alternatives.pdf p.10]. Colorado's at-risk weight runs 1.12 to 1.30 by
  concentration [SRC:legislature/lpro/2024-10_air_funding-alternatives.pdf p.22]; its English learner weight is 1.08
  [SRC:legislature/lpro/2024-10_air_funding-alternatives.pdf p.23].
- Its comparison table lists Oregon's economic disadvantage weight as "Weight = 1.5" and English learners as "Weight =
  1.5" [SRC:legislature/lpro/2024-10_air_funding-alternatives.pdf p.28]. AIR's formula review lists 0.25 for students
  in families experiencing poverty and 0.50 for English learners
  [SRC:legislature/olis/2025R1/292380_air-current-formula-review.pdf p.15].
- On the School Finance Indicators Database's measure, Oregon's funding has been regressive by poverty since 2013-14
  [SRC:legislature/lpro/2024-10_air_funding-alternatives.pdf p.34]. "Oregon’s school funding system also does not
  account for the concentration of student populations" [SRC:legislature/lpro/2024-10_air_funding-alternatives.pdf p.35].
  "State policymakers will ultimately need to decide whether and how best to incorporate these factors"
  [SRC:legislature/lpro/2024-10_air_funding-alternatives.pdf p.36].

### Other states and national rankings

- The Education Law Center's Making the Grade 2026 ranks states by predicted state and local funding in a
  high-poverty district (30% Census poverty) against a low-poverty one (5%) [SRC:orgs/elc/2026-11_making-the-grade-2026.pdf p.19];
  states at least 5% lower are "regressive" [SRC:orgs/elc/making-the-grade-2026.html]. Oregon: low-poverty $19,367,
  high-poverty $18,374, -5%, 37th, grade F, regressive [SRC:orgs/elc/2026-11_making-the-grade-2026.pdf p.19].
- The report notes Oregon and Pennsylvania use the Census Small Area Income and Poverty Estimates to allocate
  supplemental funding for students in poverty [SRC:orgs/elc/2026-11_making-the-grade-2026.pdf p.6].

### Bills to double the poverty weight

- SB 401 (2025), sponsored by Sen. Girod: "Increases the weight allotted for children in poverty"
  [SRC:legislature/bills/2025R1_SB401_introduced.pdf p.1]; changes "[0.25] 0.5" for students in poverty families and
  keeps 0.25 for foster care and neglected and delinquent children [SRC:legislature/bills/2025R1_SB401_introduced.pdf p.2].
  Current location: in Senate Committee, Senate Committee On Education [SRC:legislature/bills/2025R1_SB401_overview.html].
- HB 2501 (2021), sponsored by Representatives Neron, Campos and Ruiz and Representatives Hudson, McLain and Wilde,
  "Increases formula weight for students in poverty families" [SRC:legislature/bills/2021R1_HB2501_introduced.pdf p.1];
  current location: in House Committee, House Committee On Rules [SRC:legislature/bills/2021R1_HB2501_overview.html].
- SB 444 (2021), sponsored by Sen. Knopp, "Increases formula weight for students in poverty families, in foster homes
  and in certain state-recognized facilities" [SRC:legislature/bills/2021R1_SB444_introduced.pdf p.1]; current
  location: in Senate Committee, Senate Committee On Finance and Revenue [SRC:legislature/bills/2021R1_SB444_overview.html].

### Positions reported in July 2026

- The Oregonian (July 9, 2026) reports Rep. Hudson plans to build consensus on a broad formula rewrite before the 2027
  session, aiming for changes in effect by 2029-30; Speaker Fahey said the goal is broader than measuring poverty; a
  Kotek spokesperson said she is open to conversation on poverty weighting and the special education cap; the
  department said future changes could include evaluating targeted investments before broader structural changes; and
  the Coalition of Oregon School Administrators said past bills stalled without new money [NEWS:NEWS-20260709-oregonian-1].
- It reports a Salem-Keizer model: adding all directly certified students at the current extra amount, at the same
  total, would cut the base by about $400 per student [NEWS:NEWS-20260709-oregonian-1].

## Derived figures

| Figure | Value | Tag |
|---|---|---|
| English learners, 2026-27 | 57,645 | [DER:el_and_poverty_weights/el_students] |
| Students counted in poverty, 2026-27 | 57,941 | [DER:el_and_poverty_weights/poverty_students] |
| Share of resident students counted in poverty | 11.0% | [DER:el_and_poverty_weights/poverty_share_admr] |
| English learners as a share of resident students | 10.9% | [DER:el_and_poverty_weights/el_share_admr] |
| Share of weighted count from the English learner weight | 4.4% | [DER:el_and_poverty_weights/el_share_admw] |
| Share of weighted count from the poverty weight | 2.2% | [DER:el_and_poverty_weights/poverty_share_admw] |
| Formula money following the English learner weight (est.) | $336 million | [DER:el_and_poverty_weights/el_gpg_m] |
| Formula money following the poverty weight (est.) | $168 million | [DER:el_and_poverty_weights/poverty_gpg_m] |
| Per weighted student at the statewide target | $11,638 | [DER:el_and_poverty_weights/per_weighted_student] |
| Extra per English learner | $5,819 | [DER:el_and_poverty_weights/el_extra_per_student] |
| Extra per student counted in poverty | $2,909 | [DER:el_and_poverty_weights/poverty_extra_per_student] |
| Largest poverty addition, districts of 1,000+ | 7.7% | [DER:el_and_poverty_weights/poverty_uplift_max] |
| Poverty addition, all districts together | 2.7% | [DER:el_and_poverty_weights/poverty_uplift_statewide] |
| English learners 10%: formula / AIR (est.) | 5.0% / 5.3% | [DER:el_and_poverty_weights/el_formula_uplift_10] [DER:el_and_poverty_weights/el_air_uplift_10] |
| English learners 25%: formula / AIR (est.) | 12.5% / 13.9% | [DER:el_and_poverty_weights/el_formula_uplift_25] [DER:el_and_poverty_weights/el_air_uplift_25] |
| English learners 45%: formula / AIR (est.) | 22.5% / 26.4% | [DER:el_and_poverty_weights/el_formula_uplift_45] [DER:el_and_poverty_weights/el_air_uplift_45] |
| SB 401: districts gaining / losing (est.) | 90 / 103 | [DER:el_and_poverty_weights/sb401_districts_up] [DER:el_and_poverty_weights/sb401_districts_down] |
| SB 401: total gains / losses (est.) | $28.0 million / $27.0 million | [DER:el_and_poverty_weights/sb401_gain_m] [DER:el_and_poverty_weights/sb401_loss_m] |
| SB 401: per weighted student (est.) | $11,388 | [DER:el_and_poverty_weights/sb401_per_weighted_student] |
| SB 401: extra per student counted in poverty (est.) | $5,694 | [DER:el_and_poverty_weights/sb401_poverty_extra_per_student] |
| SB 401: added money for no district to lose at today's rate (est.) | $170 million | [DER:el_and_poverty_weights/sb401_added_cost_m] |
| SB 401: David Douglas (largest gain) (est.) | $2.02 million | [DER:el_and_poverty_weights/sb401_top_gain_m] |
| SB 401: Beaverton's loss, the largest (est.) | $4.09 million | [DER:el_and_poverty_weights/sb401_top_loss_m] |
| SB 401: Reynolds (est.) | $1.56 million; $121 per weighted student | [DER:el_and_poverty_weights/sb401_reynolds_gain_m] [DER:el_and_poverty_weights/sb401_reynolds_gain_per_admw] |
| SB 401: Salem-Keizer (est.) | $1.95 million; $42 per weighted student | [DER:el_and_poverty_weights/sb401_salem_keizer_gain_m] [DER:el_and_poverty_weights/sb401_salem_keizer_gain_per_admw] |
| SB 401: Portland's loss (est.) | $2.75 million; $53 per weighted student | [DER:el_and_poverty_weights/sb401_portland_loss_m] [DER:el_and_poverty_weights/sb401_portland_loss_per_admw] |
| Share counted in poverty: Reynolds / Salem-Keizer / Portland | 17.3% / 13.3% / 8.4% | [DER:el_and_poverty_weights/reynolds_poverty_share_admr] [DER:el_and_poverty_weights/salem_keizer_poverty_share_admr] [DER:el_and_poverty_weights/portland_poverty_share_admr] |
| SB 401: rough break-even poverty share (est.) | 11.0% | [DER:el_and_poverty_weights/sb401_break_even_share] |
