#!/usr/bin/env python3
"""Write analysis/derived/formula.csv: our sums and shares of the money the school funding formula shares out
(state and local), for topics/formula.md, and the steps of the worked example in visuals/formula-worked-example."""

import csv
import os

from common import ROOT

DATA = "data/formula_revenue.csv"
OUT = os.path.join(ROOT, "analysis", "derived", "formula.csv")

v = {
    r["id"]: float(r["amount_million"])
    for r in csv.DictReader(open(os.path.join(ROOT, "analysis", DATA), newline="", encoding="utf-8"))
}

EX = "data/formula_example.csv"
ex = {
    r["id"]: float(r["value"])
    for r in csv.DictReader(open(os.path.join(ROOT, "analysis", EX), newline="", encoding="utf-8"))
}

ode_state = v["ode-2025-26-state"] + v["ode-2026-27-state"]
ode_local = v["ode-2025-26-local"] + v["ode-2026-27-local"]
ode_total = v["ode-2025-26-total"] + v["ode-2026-27-total"]
gb_total = v["gb-2027-29-ssf"] + v["qec-2027-29-local"]
ODE_IN = f"{DATA}: ode-2025-26-*, ode-2026-27-*"
ODE_NOTE = (
    "the archived ODE estimates for each year (May 1, 2026, and Nov. 16, 2026); local revenue is estimated in both"
)
GB_IN = f"{DATA}: gb-2027-29-ssf, qec-2027-29-local"
GB_NOTE = (
    "the Governor's budget prints no local revenue figure; this adds the Quality Education Commission's August 2026 "
    "projection of local formula revenue to the budget's State School Fund amount, and assumes the fund amount is "
    "counted the way the Legislative Fiscal Office counts state formula resources (the whole fund, including amounts "
    "set aside before the formula)"
)

STATE_LINES = (
    "lfo-2025-27-general-fund",
    "lfo-2025-27-lottery",
    "lfo-2025-27-fund-for-student-success",
    "lfo-2025-27-marijuana-taxes",
    "lfo-2025-27-timber-revenues",
)

out = [
    (
        "ode_2025_27_state_bn",
        round(ode_state / 1000, 2),
        "$B",
        "derived",
        "State revenue for the formula, 2025-26 plus 2026-27 (ODE estimates)",
        "sum of the two years",
        ODE_IN,
        ODE_NOTE,
    ),
    (
        "ode_2025_27_local_bn",
        round(ode_local / 1000, 2),
        "$B",
        "derived",
        "Local revenue for the formula, districts and ESDs, 2025-26 plus 2026-27 (ODE estimates)",
        "sum of the two years",
        ODE_IN,
        ODE_NOTE,
    ),
    (
        "ode_2025_27_total_bn",
        round(ode_total / 1000, 2),
        "$B",
        "derived",
        "Total revenue for the formula, 2025-26 plus 2026-27 (ODE estimates)",
        "sum of the two years",
        ODE_IN,
        ODE_NOTE,
    ),
    (
        "ode_2025_27_state_share",
        round(100 * ode_state / ode_total, 1),
        "%",
        "derived",
        "State share of revenue for the formula, 2025-27 (ODE estimates)",
        "state / total",
        ODE_IN,
        ODE_NOTE,
    ),
    (
        "ssf_2025_27_outside_formula",
        round(v["lfo-2025-27-state"] - ode_state, 1),
        "$M",
        "derived",
        "2025-27 State School Fund minus ODE's state revenue for the formula: transfers and deductions taken out first",
        "LFO state resources - ODE state revenue for formula (both years)",
        f"{DATA}: lfo-2025-27-state, ode-2025-26-state, ode-2026-27-state",
        "LFO's figure is rounded to $0.1 million",
    ),
    (
        "lfo_minus_ode_2025_27_local",
        round(v["lfo-2025-27-local"] - ode_local, 1),
        "$M",
        "derived",
        "Local formula revenue in the 2025-27 adopted budget minus ODE's estimates for the two years",
        "LFO local - ODE local (both years)",
        f"{DATA}: lfo-2025-27-local, ode-2025-26-local, ode-2026-27-local",
        ODE_NOTE,
    ),
    (
        "gb_2027_29_total_est_bn",
        round(gb_total / 1000, 2),
        "$B",
        "est",
        "Formula revenue in 2027-29 with the Governor's State School Fund amount",
        "GB SSF + QEC local formula revenue",
        GB_IN,
        GB_NOTE,
    ),
    (
        "gb_2027_29_state_share_est",
        round(100 * v["gb-2027-29-ssf"] / gb_total, 1),
        "%",
        "est",
        "State share of 2027-29 formula revenue with the Governor's State School Fund amount",
        "GB SSF / (GB SSF + QEC local)",
        GB_IN,
        GB_NOTE,
    ),
    (
        "local_2027_29_vs_2025_27",
        round(v["qec-2027-29-local"] - v["lfo-2025-27-local"], 1),
        "$M",
        "est",
        "Local formula revenue projected for 2027-29 minus the amount in the 2025-27 adopted budget",
        "QEC 2027-29 local - LFO 2025-27 local",
        f"{DATA}: qec-2027-29-local, lfo-2025-27-local",
        "a projection set against a budget estimate; both rest on Legislative Revenue Office local revenue estimates",
    ),
    (
        "lfo_2025_27_state_lines",
        round(sum(v[k] for k in STATE_LINES), 1),
        "$M",
        "derived",
        "The five state lines of the 2025-27 formula revenue table added up (General Fund, Lottery Funds and the three parts of Other Funds)",
        "sum of the five lines; the table prints a state total 0.1 lower",
        f"{DATA}: {', '.join(STATE_LINES)}",
        "",
    ),
]
# Steps of the worked example (Molalla River SD 35, 2026-27) that ODE's district page doesn't print
out += [
    (
        "molalla_2026_27_experience_dollars",
        round(ex["experience-adjustment"] * ex["experience-rate"], 2),
        "$",
        "derived",
        "Molalla River SD 35, 2026-27: teacher experience adjustment in dollars per weighted student",
        "experience adjustment (years) x dollars per year",
        f"{EX}: experience-adjustment, experience-rate",
        "",
    ),
    (
        "molalla_2026_27_other_local",
        round(ex["local-revenue"] - ex["property-taxes"], 2),
        "$",
        "derived",
        "Molalla River SD 35, 2026-27: local revenue other than property taxes (Common School Fund, state managed timber)",
        "sum of local revenue - property taxes",
        f"{EX}: local-revenue, property-taxes",
        "",
    ),
    (
        "base_times_ratio_2026_27",
        round(ex["base"] * ex["funding-ratio"], 2),
        "$",
        "derived",
        "2026-27 statewide target per weighted student times the funding ratio, before any teacher experience adjustment",
        "statewide target x funding ratio",
        f"{EX}: base, funding-ratio",
        "",
    ),
]
IDS = "data/district_ids.csv"
ids = list(csv.DictReader(open(os.path.join(ROOT, "analysis", IDS), newline="", encoding="utf-8")))
out += [
    (
        "district_ids_nces",
        sum(1 for r in ids if r["nces_leaid"]),
        "districts",
        "derived",
        "Districts on the Department of Education's 2026-27 estimate pages found in the NCES 2024-25 preliminary district directory by the Department of Education's district number",
        "count of rows with an NCES ID",
        f"{IDS}: nces_leaid",
        "",
    ),
    (
        "district_ids_census",
        sum(1 for r in ids if r["census_geoid"]),
        "districts",
        "derived",
        "Of those, districts with a Census TIGER/Line 2026 boundary under the same seven digits as their NCES number",
        "count of rows with a Census GEOID",
        f"{IDS}: census_geoid",
        "",
    ),
    (
        "district_ids_not_unified",
        sum(1 for r in ids if r["tiger_layer"] in ("elementary", "secondary")),
        "districts",
        "derived",
        "Of those, districts mapped in the Census elementary or secondary school district files, not the unified file",
        "count of rows whose layer is elementary or secondary",
        f"{IDS}: tiger_layer",
        "",
    ),
    (
        "secondary_minus_k8_elementary_land_m2",
        sum(int(r["tiger_land_m2"]) for r in ids if r["tiger_layer"] == "secondary")
        - sum(
            int(r["tiger_land_m2"]) for r in ids if r["tiger_layer"] == "elementary" and r["tiger_grades"] == "KG-08"
        ),
        "square meters",
        "derived",
        "Land area of the Census secondary (union high) district minus the land areas of the K-8 elementary districts added up",
        "secondary land area - sum of K-8 elementary land areas",
        f"{IDS}: tiger_layer, tiger_grades, tiger_land_m2",
        "Oregon's secondary file holds one district, Harney County Union High SD 1J, and all its K-8 elementary districts are in Harney County",
    ),
]
# Each line's and each part's share of 2025-27 formula revenue, for the pie chart's key (visuals/formula-revenue-2025-27)
SHARES = {
    "state": "state resources",
    "local": "local resources",
    "general-fund": "General Fund",
    "lottery": "Lottery Funds",
    "fund-for-student-success": "transfer from the Fund for Student Success",
    "marijuana-taxes": "marijuana taxes",
    "timber-revenues": "timber revenues",
    "property-taxes": "net property taxes",
    "common-school-fund": "Common School Fund",
    "county-school-fund": "County School Fund",
    "state-timber": "state timber",
}
for k, name in SHARES.items():
    out.append(
        (
            f"lfo_2025_27_share_{k.replace('-', '_')}",
            round(100 * v[f"lfo-2025-27-{k}"] / v["lfo-2025-27-total"], 1),
            "%",
            "derived",
            f"Share of 2025-27 formula revenue: {name}",
            "line / total K-12 formula resources",
            f"{DATA}: lfo-2025-27-{k}, lfo-2025-27-total",
            "",
        )
    )

with open(OUT, "w", newline="", encoding="utf-8") as f:
    w = csv.writer(f, lineterminator="\n")
    w.writerow(["id", "value", "unit", "kind", "label", "method", "inputs", "assumptions"])
    w.writerows(out)
