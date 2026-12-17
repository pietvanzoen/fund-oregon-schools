#!/usr/bin/env python3
# pattern: mixed (needs refactoring): reads, sums and writes at module level
"""Write analysis/derived/school_revenue.csv: our shares for topics/school-revenue.md."""

import csv
import os

from common import ROOT

DATA = "data/school_revenue.csv"
FORMULA = "data/formula_revenue.csv"
TITLE_I = "data/title_ia_allocations_2025-26.csv"
OUT = os.path.join(ROOT, "analysis", "derived", "school_revenue.csv")


def load(name):
    with open(os.path.join(ROOT, "analysis", name), newline="", encoding="utf-8") as f:
        return {r["id"]: float(r["amount_million"]) for r in csv.DictReader(f)}


rev = load(DATA)
frm = load(FORMULA)
pct = lambda a, b: round(100 * a / b, 1)

out = []
for b in ("2025_27", "2027_29"):
    p = b.replace("_", "-")
    out.append(
        (
            f"pit_share_gross_gf_{b}",
            pct(rev[f"oea-{p}-pit"], rev[f"oea-{p}-gross"]),
            "%",
            "derived",
            f"Personal income taxes as a share of gross General Fund revenue, {p}",
            "personal income taxes / gross General Fund revenue",
            f"{DATA}: oea-{p}-pit, oea-{p}-gross",
            "December 2026 forecast; current law",
        )
    )
    for key, label, measure in (
        ("corporate", "Corporate income taxes", "corporate income taxes"),
        ("other", "All other General Fund revenue", "all other General Fund revenue"),
    ):
        out.append(
            (
                f"{key}_share_gross_gf_{b}",
                pct(rev[f"oea-{p}-{key}"], rev[f"oea-{p}-gross"]),
                "%",
                "derived",
                f"{label} as a share of gross General Fund revenue, {p}",
                f"{measure} / gross General Fund revenue",
                f"{DATA}: oea-{p}-{key}, oea-{p}-gross",
                "December 2026 forecast; current law",
            )
        )

state = frm["lfo-2025-27-state"]
for key, label in (
    ("general-fund", "General Fund"),
    ("lottery", "Lottery Funds"),
    ("other-funds", "Other Funds"),
):
    out.append(
        (
            f"ssf_2025_27_share_{key.replace('-', '_')}",
            pct(frm[f"lfo-2025-27-{key}"], state),
            "%",
            "derived",
            f"{label} as a share of the 2025-27 State School Fund (state formula resources)",
            f"{label} / total state resources",
            f"{FORMULA}: lfo-2025-27-{key}, lfo-2025-27-state",
            "",
        )
    )

out.append(
    (
        "ssf_gf_share_of_gf_appropriations_2025_27",
        pct(frm["lfo-2025-27-general-fund"], rev["oea-2025-27-appropriations"]),
        "%",
        "est",
        "General Fund in the 2025-27 State School Fund as a share of all 2025-27 General Fund appropriations",
        "State School Fund General Fund / General Fund appropriations",
        f"{FORMULA}: lfo-2025-27-general-fund; {DATA}: oea-2025-27-appropriations",
        "both figures are as adopted in 2025: the fund's General Fund from the Legislative Fiscal Office's formula revenue table, appropriations from the forecast's close-of-session column",
    )
)

out.append(
    (
        "federal_grants_2025_27",
        round(rev["sb5515-2025-27-federal-grants"] + rev["sb5515-2025-27-federal-usda"], 1),
        "$M",
        "derived",
        "Federal grants budgeted through the Department of Education to schools and other local programs, 2025-27 as adopted",
        "federal funds limit for grants + nonlimited USDA federal funds for grants",
        f"{DATA}: sb5515-2025-27-federal-grants, sb5515-2025-27-federal-usda",
        "spending authority, not receipts; the USDA part has no limit and is the budget's estimate",
    )
)

with open(os.path.join(ROOT, "analysis", TITLE_I), newline="", encoding="utf-8") as f:
    title_i = sum(int(r["allocation_revised_feb_2026"]) for r in csv.DictReader(f))
out.append(
    (
        "title_ia_2025_26_total_m",
        round(title_i / 1e6, 1),
        "$M",
        "derived",
        "Title I, Part A allocations to Oregon school districts, 2025-26 (revised final, February 2026)",
        "sum of every district's revised final allocation",
        f"{TITLE_I}: all rows",
        "",
    )
)
out.append(
    (
        "idea_2025_26_total_m",
        round(rev["ode-2025-26-idea-611-gross"] + rev["ode-2025-26-idea-619-gross"], 1),
        "$M",
        "derived",
        "IDEA Part B awards to Oregon districts and state-run programs, 2025-26 final (Section 611 plus Section 619, gross totals)",
        "Section 611 gross total + Section 619 gross total",
        f"{DATA}: ode-2025-26-idea-611-gross, ode-2025-26-idea-619-gross",
        "",
    )
)
out.append(
    (
        "idea_2025_26_net_districts_m",
        round(rev["ode-2025-26-idea-611-net"] + rev["ode-2025-26-idea-619-net"], 1),
        "$M",
        "derived",
        "IDEA Part B net awards to Oregon school districts, 2025-26 final (Section 611 plus Section 619)",
        "Section 611 net award to school districts + Section 619 net award to school districts",
        f"{DATA}: ode-2025-26-idea-611-net, ode-2025-26-idea-619-net",
        "",
    )
)

out.append(
    (
        "child_nutrition_fy2025_total_m",
        round(rev["usda-fy2025-school-lunch-cash"] + rev["usda-fy2025-school-breakfast-cash"], 1),
        "$M",
        "derived",
        "Federal cash payments to Oregon for the National School Lunch Program and School Breakfast Program, FY 2025 (USDA tables)",
        "school lunch cash payments + school breakfast cash payments",
        f"{DATA}: usda-fy2025-school-lunch-cash, usda-fy2025-school-breakfast-cash",
        "USDA data as of Nov. 13, 2026, subject to revision",
    )
)

with open(OUT, "w", newline="", encoding="utf-8") as f:
    w = csv.writer(f, lineterminator="\n")
    w.writerow(["id", "value", "unit", "kind", "label", "method", "inputs", "assumptions"])
    w.writerows(out)
