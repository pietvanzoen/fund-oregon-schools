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

# p.1 of each State School Fund estimate against the sum of its district pages (#367): weighted students funded
# outside the district pages, such as youth corrections and juvenile detention education programs
ST = "data/ssf_estimate_statewide.csv"
PG = "data/ssf_estimate_district_pages.csv"
JJ = "data/juvenile_justice_education_adm.csv"
JDEP_WEIGHT = 1.5  # [SRC:ode/grants/2026-08-31_juvenile-justice-education-funding-report.pdf p.10]
YCEP_WEIGHT = 2.0  # [SRC:ode/grants/2026-08-31_juvenile-justice-education-funding-report.pdf p.10]


def rows(name):
    return list(csv.DictReader(open(os.path.join(ROOT, "analysis", name), newline="", encoding="utf-8")))


st = {r["id"]: float(r["value"]) for r in rows(ST)}
pages = {}
for r in rows(PG):
    t = pages.setdefault(r["estimate"], [0.0, 0.0])
    t[0] += float(r["extended_admw"])
    t[1] += float(r["formula_revenue"])
jj = {}
for r in rows(JJ):
    jj[(r["list"], r["program"])] = jj.get((r["list"], r["program"]), 0.0) + float(r["adm"])

gap_admw = {}
for d, (admw, rev) in sorted(pages.items()):
    k = d.replace("-", "_")
    gap_d = st[f"{d}-district-formula-revenue"] - rev
    gap_admw[d] = st[f"{d}-admw"] - admw
    src = f"{PG}: estimate {d}"
    p1 = f"{ST}: {d}-*"
    out += [
        (
            f"pages_admw_{k}",
            round(admw, 2),
            "ADMw",
            "derived",
            f"Extended ADMw on the district pages of ODE's {d} State School Fund estimate, all districts",
            "sum of the 197 district pages",
            src,
            "",
        ),
        (
            f"gap_dollars_{k}",
            round(gap_d / 1e6, 1),
            "$M",
            "derived",
            f"ODE's {d} estimate: formula revenue for school districts on p.1 minus the district pages' formula revenue",
            "p.1 district formula revenue - sum of district pages' total formula revenue",
            f"{p1}; {src}",
            "",
        ),
        (
            f"gap_admw_{k}",
            round(gap_admw[d], 1),
            "ADMw",
            "derived",
            f"ODE's {d} estimate: estimated ADMw on p.1 minus the district pages' extended ADMw",
            "p.1 estimated ADMw - sum of district pages' extended ADMw",
            f"{p1}; {src}",
            "",
        ),
        (
            f"gap_admw_at_rate_{k}",
            round(gap_d / st[f"{d}-ycep-jdep-rate"], 1),
            "ADMw",
            "derived",
            f"ODE's {d} estimate: the dollar gap divided by p.1's YCEP/JDEP amount per ADMw",
            "gap in dollars / YCEP/JDEP amount per ADMw",
            f"{p1}; {src}",
            "p.1 prints the per-ADMw amount rounded to the dollar",
        ),
    ]


def jj_admw(lst):
    return jj[(lst, "JDEP")] * JDEP_WEIGHT + jj[(lst, "YCEP")] * YCEP_WEIGHT


gap_d_2026_27 = st["2026-11-16-district-formula-revenue"] - pages["2026-11-16"][1]
out += [
    (
        "gap_share_2026_11_16",
        round(100 * gap_d_2026_27 / st["2026-11-16-district-formula-revenue"], 1),
        "%",
        "derived",
        "ODE's Nov. 16, 2026 estimate: the dollar gap as a share of p.1's formula revenue for school districts",
        "gap in dollars / p.1 district formula revenue",
        f"{ST}: 2026-11-16-*; {PG}: estimate 2026-11-16",
        "",
    ),
    (
        "gap_admw_nov_2026_vs_nov_2025",
        round(gap_admw["2026-11-16"] / gap_admw["2025-11-17"], 1),
        "times",
        "derived",
        "The ADMw gap in ODE's Nov. 16, 2026 estimate of 2026-27 as a multiple of the gap in its Nov. 17, 2025 estimate of 2025-26",
        "gap_admw_2026_11_16 / gap_admw_2025_11_17",
        "derived/formula: gap_admw_2026_11_16, gap_admw_2025_11_17",
        "",
    ),
]

JJ_NOTE = (
    "weights as in ODE's Juvenile Justice Education Funding Report (1.5 and 2.0); ORS 327.026 also multiplies youth "
    "corrections ADM by an additional per-student weight, left out here"
)
jj_rep = jj_admw("report-2025-26")
jj_alloc = jj_admw("allocations-2026-27")
rest_2026_27 = gap_admw["2026-11-16"] - jj_alloc
out += [
    (
        "jj_admw_2025_26",
        round(jj_rep, 1),
        "ADMw",
        "derived",
        "Youth corrections and juvenile detention education programs, July 2025-June 2026 ADM, weighted",
        "JDEP ADM x 1.5 + YCEP ADM x 2.0",
        f"{JJ}: report-2025-26",
        JJ_NOTE,
    ),
    (
        "jj_admw_alloc_2026_27",
        round(jj_alloc, 1),
        "ADMw",
        "derived",
        "Youth corrections and juvenile detention education programs, Jul-Feb ADM listed for the 2026-27 allocations, weighted",
        "JDEP ADM x 1.5 + YCEP ADM x 2.0",
        f"{JJ}: allocations-2026-27",
        JJ_NOTE + "; the summaries, dated May 26, 2026, list Jul-Feb ADM",
    ),
    (
        "gap_rest_admw_2025_26_spring",
        round(gap_admw["2026-05-01"] - jj_rep, 1),
        "ADMw",
        "est",
        "ODE's May 1, 2026 estimate of 2025-26: p.1 ADMw not on the district pages, less the corrections programs' ADMw",
        "gap_admw_2026_05_01 - jj_admw_2025_26",
        "derived/formula: gap_admw_2026_05_01, jj_admw_2025_26",
        (
            "assumes ODE funds the corrections programs on the weighted ADM in the Juvenile Justice Education report; "
            "the law funds them on extended ADMw (current or prior year, whichever is greater)"
        ),
    ),
    (
        "gap_rest_admw_2026_27",
        round(rest_2026_27, 1),
        "ADMw",
        "est",
        "ODE's Nov. 16, 2026 estimate of 2026-27: p.1 ADMw not on the district pages, less the corrections programs' ADMw",
        "gap_admw_2026_11_16 - jj_admw_alloc_2026_27",
        "derived/formula: gap_admw_2026_11_16, jj_admw_alloc_2026_27",
        "assumes the corrections programs' 2026-27 weighted ADM is about the Jul-Feb ADM ODE lists for its 2026-27 allocations",
    ),
    (
        "gap_rest_dollars_2026_27",
        round(rest_2026_27 * st["2026-11-16-ycep-jdep-rate"] / 1e6, 1),
        "$M",
        "est",
        "ODE's Nov. 16, 2026 estimate of 2026-27: dollars for the p.1 ADMw that neither the district pages nor the corrections programs account for",
        "gap_rest_admw_2026_27 x YCEP/JDEP amount per ADMw",
        f"derived/formula: gap_rest_admw_2026_27; {ST}: 2026-11-16-ycep-jdep-rate",
        "as gap_rest_admw_2026_27; the per-ADMw amount is $4,500 times the funding ratio, before any teacher experience adjustment",
    ),
]

with open(OUT, "w", newline="", encoding="utf-8") as f:
    w = csv.writer(f, lineterminator="\n")
    w.writerow(["id", "value", "unit", "kind", "label", "method", "inputs", "assumptions"])
    w.writerows(out)
