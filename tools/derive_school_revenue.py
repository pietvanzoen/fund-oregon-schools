#!/usr/bin/env python3
"""Write analysis/derived/school_revenue.csv: our shares for topics/school-revenue.md."""

import csv
import os

from common import ROOT

DATA = "data/school_revenue.csv"
FORMULA = "data/formula_revenue.csv"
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
    out.append((
        f"pit_share_gross_gf_{b}",
        pct(rev[f"oea-{p}-pit"], rev[f"oea-{p}-gross"]),
        "%",
        "derived",
        f"Personal income taxes as a share of gross General Fund revenue, {p}",
        "personal income taxes / gross General Fund revenue",
        f"{DATA}: oea-{p}-pit, oea-{p}-gross",
        "December 2026 forecast" + ("; current law" if b == "2027_29" else ""),
    ))

state = frm["lfo-2025-27-state"]
for key, label in (
    ("general-fund", "General Fund"),
    ("lottery", "Lottery Funds"),
    ("other-funds", "Other Funds"),
):
    out.append((
        f"ssf_2025_27_share_{key.replace('-', '_')}",
        pct(frm[f"lfo-2025-27-{key}"], state),
        "%",
        "derived",
        f"{label} as a share of the 2025-27 State School Fund (state formula resources)",
        f"{label} / total state resources",
        f"{FORMULA}: lfo-2025-27-{key}, lfo-2025-27-state",
        "",
    ))

out.append((
    "ssf_gf_share_of_gf_appropriations_2025_27",
    pct(frm["lfo-2025-27-general-fund"], rev["oea-2025-27-appropriations"]),
    "%",
    "est",
    "General Fund in the 2025-27 State School Fund as a share of all 2025-27 General Fund appropriations",
    "State School Fund General Fund / General Fund appropriations",
    f"{FORMULA}: lfo-2025-27-general-fund; {DATA}: oea-2025-27-appropriations",
    "both figures are as adopted in 2025: the fund's General Fund from the Legislative Fiscal Office's formula revenue table, appropriations from the forecast's close-of-session column",
))

with open(OUT, "w", newline="", encoding="utf-8") as f:
    w = csv.writer(f, lineterminator="\n")
    w.writerow(["id", "value", "unit", "kind", "label", "method", "inputs", "assumptions"])
    w.writerows(out)
