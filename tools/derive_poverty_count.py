#!/usr/bin/env python3
"""Write analysis/derived/poverty_count.csv: the formula's poverty count set beside ODE's direct-certification
percentages, for topics/poverty-count.md."""

import csv
import os

from common import ROOT

SSF = "data/ssf_districts_2026-27.csv"
ISP = "data/cep_isp.csv"
IDS = "data/district_ids.csv"
VC = "data/virtual_charters_2025-26.csv"
OUT = os.path.join(ROOT, "analysis", "derived", "poverty_count.csv")

WEIGHT = 0.25  # extra weight per student in poverty [SRC:legislature/ors/ors327.html]
POVERTY_DOLLARS = 167751582  # 2024-25 poverty weight dollars [SRC:gov/racial-justice-council/2025-12-10_education-committee-minutes-and-materials.pdf p.20]
PER_ADMW = 10518  # 2024-25 State School Fund dollars per ADMw [SRC:gov/racial-justice-council/2025-12-10_education-committee-minutes-and-materials.pdf p.20]
SK_GAP = 114000  # Salem-Keizer's 2023-24 undercount [SRC:gov/racial-justice-council/2025-12-10_education-committee-minutes-and-materials.pdf p.8]
# Salem-Keizer's ten most undercounted districts, in ODE's spelling [SRC:gov/racial-justice-council/2025-12-10_education-committee-minutes-and-materials.pdf p.9] [... p.10]
SK_TOP10 = [
    "Mitchell SD 55",
    "Prairie City SD 4",
    "Fossil SD 21J",
    "Harney County Union High SD 1J",
    "Santiam Canyon SD 129J",
    "Blachly SD 90",
    "Harney County SD 4",
    "Marcola SD 79J",
    "Scio SD 95",
    "Banks SD 13",
]
# ODE's direct-certification rates for ten districts [SRC:gov/racial-justice-council/2025-12-10_education-committee-minutes-and-materials.pdf p.32]
ODE_DC = {
    "Salem-Keizer SD 24J": 0.41,
    "Portland SD 1J": 0.24,
    "Beaverton SD 48J": 0.22,
    "Medford SD 549C": 0.41,
    "Hillsboro SD 1J": 0.28,
    "Reynolds SD 7": 0.51,
    "Eugene SD 4J": 0.29,
    "Gresham-Barlow SD 10J": 0.38,
    "David Douglas SD 40": 0.50,
    "North Clackamas SD 12": 0.25,
}
LOCALES = {"1": "city", "2": "suburb", "3": "town", "4": "rural"}  # first digit of the NCES locale code


def load(path):
    return list(csv.DictReader(open(os.path.join(ROOT, "analysis", path), newline="", encoding="utf-8")))


ssf = load(SSF)
isp = {r["id"]: r for r in load(ISP)}
locale = {r["id"]: LOCALES.get(r["nces_locale"][:1], "") for r in load(IDS)}
virtual = {}
for r in load(VC):
    virtual[r["sponsor_district"]] = virtual.get(r["sponsor_district"], 0) + float(r["admr_2025_26"])

admr = {r["id"]: float(r["admr_2025_26"]) for r in ssf}
count = {r["id"]: float(r["poverty_2025_26"]) for r in ssf}
# Virtual charter students aren't in a sponsor's meal-program enrollment, so the percentage applies to the rest.
own = {r["id"]: admr[r["id"]] - virtual.get(r["district"], 0) for r in ssf}


def compared(year):
    """Districts with a percentage for that year and students of their own: id -> direct-certification estimate."""
    out = {}
    for i, students in own.items():
        v = isp.get(i, {}).get(f"isp_{year}", "")
        if v and students > 0:
            out[i] = float(v) * students
    return out


ASSUME = (
    "the percentage, which ODE estimates over each sponsor's meal-program enrollment (pre-K included), applies "
    "to the district's 2025-26 resident count less its virtual charters' students"
)
COUNTS = {
    "2026": "; ODE's March 2026 percentages count students directly certified through SNAP or Medicaid, homeless and "
    "migrant students, so they run above a count of families under the poverty line",
    "2024": "; ODE describes its spring 2024 percentages as calculated from direct certification data, which reach "
    "families above the poverty line",
}
INPUTS = f"{SSF}; {ISP}; {VC}"
out = [
    (
        "sk_cost_check",
        round(SK_GAP * WEIGHT * PER_ADMW / 1e6, 1),
        "$M",
        "derived",
        "Salem-Keizer's 114,000 students at the 0.25 poverty weight and ODE's 2024-25 dollars per ADMw",
        "114,000 x 0.25 x 10,518",
        "constants in the script",
        "",
    ),
]
dc26 = compared("2026")
compared_gap = sum(dc26.values()) - sum(count[i] for i in dc26)
out.append(
    (
        "cost_gap_2026_vs_poverty_2024_25",
        round(compared_gap * WEIGHT * PER_ADMW / POVERTY_DOLLARS, 2),
        "times",
        "est",
        "Cost of weighting the 2026 gap with new money, as a multiple of the poverty weight's 2024-25 dollars",
        "cost_gap_2026 / 167,751,582",
        INPUTS,
        ASSUME + COUNTS["2026"],
    )
)
for year in ("2026", "2024"):
    dc = compared(year)
    f_sum = sum(count[i] for i in dc)
    dc_sum = sum(dc.values())
    own_sum = sum(own[i] for i in dc)
    gap = dc_sum - f_sum
    released = "revised March 2026" if year == "2026" else "released spring 2024"
    out += [
        (
            "districts_" + year,
            len(dc),
            "districts",
            "derived",
            f"Districts compared (ODE percentages {released})",
            "count of districts with a percentage and students of their own",
            INPUTS,
            "",
        ),
        (
            "own_admr_" + year,
            round(own_sum, 2),
            "students",
            "derived",
            "2025-26 resident count of the districts compared, less virtual charters",
            "sum of admr_2025_26 less sponsored virtual charters' admr_2025_26",
            INPUTS,
            "",
        ),
        (
            "coverage_" + year,
            round(100 * own_sum / sum(admr.values()), 1),
            "%",
            "derived",
            "Share of the statewide 2025-26 resident count the comparison covers",
            "own_admr / sum of all districts' admr_2025_26",
            INPUTS,
            "",
        ),
        (
            "formula_count_" + year,
            round(f_sum, 2),
            "students",
            "derived",
            "Formula poverty count of the districts compared, 2025-26",
            "sum of poverty_2025_26",
            INPUTS,
            "",
        ),
        (
            "dc_estimate_" + year,
            round(dc_sum),
            "students",
            "est",
            f"Students ODE's identified percentages ({released}) imply in the districts compared",
            "sum of isp x own count",
            INPUTS,
            ASSUME + COUNTS[year],
        ),
        (
            "gap_" + year,
            round(gap),
            "students",
            "est",
            f"Identified students the formula doesn't count ({released} percentages)",
            "dc_estimate - formula_count",
            INPUTS,
            ASSUME + COUNTS[year],
        ),
        (
            "recognized_" + year,
            round(100 * f_sum / dc_sum, 1),
            "%",
            "est",
            f"Formula count as a share of identified students ({released} percentages)",
            "formula_count / dc_estimate",
            INPUTS,
            ASSUME + COUNTS[year],
        ),
        (
            "cost_gap_" + year,
            round(gap * WEIGHT * PER_ADMW / 1e6, 1),
            "$M",
            "est",
            f"Yearly cost of weighting the gap at 0.25 with new money ({released} percentages)",
            "gap x 0.25 x 10,518 (ODE's 2024-25 dollars per ADMw)",
            INPUTS,
            ASSUME + COUNTS[year] + "; 2024-25 dollars per ADMw",
        ),
    ]

dc = compared("2026")
ranked = sorted(dc, key=lambda i: (float(isp[i]["isp_2026"]), i))
n = len(ranked)
for q in range(5):
    g = ranked[q * n // 5 : (q + 1) * n // 5]
    f_sum, dc_sum, own_sum = sum(count[i] for i in g), sum(dc[i] for i in g), sum(own[i] for i in g)
    label = f"fifth {q + 1} of the districts compared, ranked by 2026 identified percentage (1 = lowest)"
    out += [
        (
            f"isp_q{q + 1}",
            round(100 * dc_sum / own_sum, 1),
            "%",
            "est",
            "Identified percentage, " + label,
            "dc_estimate / own count",
            INPUTS,
            ASSUME + COUNTS["2026"],
        ),
        (
            f"recognized_q{q + 1}",
            round(100 * f_sum / dc_sum, 1),
            "%",
            "est",
            "Formula count as a share of identified students, " + label,
            "formula_count / dc_estimate",
            INPUTS,
            ASSUME + COUNTS["2026"],
        ),
        (
            f"points_gap_q{q + 1}",
            round(100 * (dc_sum - f_sum) / own_sum, 1),
            "percentage points",
            "est",
            "Gap as a share of all students, " + label,
            "(dc_estimate - formula_count) / own count",
            INPUTS,
            ASSUME + COUNTS["2026"],
        ),
    ]
for name in ("city", "suburb", "town", "rural"):
    g = [i for i in dc if locale.get(i) == name]
    out.append(
        (
            f"recognized_{name}",
            round(100 * sum(count[i] for i in g) / sum(dc[i] for i in g), 1),
            "%",
            "est",
            f"Formula count as a share of identified students, {name} districts (NCES locale)",
            "formula_count / dc_estimate",
            INPUTS + f"; {IDS}",
            ASSUME + COUNTS["2026"],
        )
    )

top = [r for r in ssf if r["district"] in SK_TOP10]
sponsors = [r for r in top if r["district"] in virtual]
out += [
    (
        "sk_top10_virtual_sponsors",
        len(sponsors),
        "districts",
        "est",
        "Districts on Salem-Keizer's most-undercounted list that sponsor a virtual charter",
        "count",
        f"{SSF}; {VC}",
        "the paper's cut-off 'Harney County S' row read as Harney County SD 4; the count is 7 if it is SD 3, which sponsors no online charter",
    ),
    (
        "sk_top10_virtual_admr_share",
        round(100 * sum(virtual[r["district"]] for r in sponsors) / sum(admr[r["id"]] for r in sponsors), 1),
        "%",
        "est",
        "Virtual charter students' share of those sponsors' 2025-26 resident count",
        "sum of virtual charters' admr_2025_26 / sum of sponsors' admr_2025_26",
        f"{SSF}; {VC}",
        "the paper's cut-off 'Harney County S' row read as Harney County SD 4; if it is SD 3, which sponsors no online charter; the share is then over seven districts, not eight",
    ),
]

diffs = [
    float(isp[r["id"]]["isp_2026"]) - ODE_DC[r["district"]]
    for r in ssf
    if r["district"] in ODE_DC and isp.get(r["id"], {}).get("isp_2026")
]
for k, v, what in (("isp_over_dc_min", min(diffs), "smallest"), ("isp_over_dc_max", max(diffs), "largest")):
    out.append(
        (
            k,
            round(100 * v, 1),
            "percentage points",
            "derived",
            f"The {what} gap between a district's 2026 identified percentage and its rate on ODE's December 2025 direct-certification slide (ten districts)",
            "isp_2026 - ODE slide rate",
            f"{ISP}; ODE slide rates in the script",
            "",
        )
    )

# No new money: swap each compared district's count for its estimate and see whose share of all ADMw rises.
admw = {r["id"]: float(r["admw_2025_26"]) for r in ssf}
new = {i: admw[i] + WEIGHT * (dc[i] - count[i]) if i in dc else admw[i] for i in admw}
old_t, new_t = sum(admw.values()), sum(new.values())
gainers = sum(new[i] / new_t > admw[i] / old_t for i in dc)
for k, v, what in (("reshuffle_gainers", gainers, "gain"), ("reshuffle_losers", len(dc) - gainers, "lose")):
    out.append(
        (
            k,
            v,
            "districts",
            "est",
            f"Districts compared that would {what} with no new money if the formula counted identified students (2026 percentages)",
            "share of total ADMw before and after adding 0.25 x gap to each compared district",
            INPUTS,
            ASSUME
            + COUNTS["2026"]
            + "; districts not compared keep their count and aren't counted here; ignores the extended ADMw and teacher-experience adjustments",
        )
    )

with open(OUT, "w", newline="", encoding="utf-8") as f:
    w = csv.writer(f, lineterminator="\n")
    w.writerow(["id", "value", "unit", "kind", "label", "method", "inputs", "assumptions"])
    w.writerows(out)
