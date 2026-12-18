#!/usr/bin/env python3
"""Write analysis/derived/staff_salaries.csv: ODE's average salaries in 2012-13 dollars, adjusted by us with the
West Region CPI averaged over each school year, for every year the nominal series has (#288)."""

import csv
import os

from common import ROOT

DATA = "data/staff_salaries.csv"
CPI = "data/cpi_west_monthly.csv"
OUT = os.path.join(ROOT, "analysis", "derived", "staff_salaries.csv")
CATEGORIES = {
    "superintendents": "superintendents",
    "principals": "principals",
    "assistant_principals": "assistant principals",
    "teachers": "teachers",
}


def read(name):
    with open(os.path.join(ROOT, "analysis", name), newline="", encoding="utf-8") as f:
        return list(csv.DictReader(f))


cpi = {r["month"]: float(r["cpi_west"]) if r["cpi_west"] else None for r in read(CPI)}


def school_year_cpi(year):
    """Average West Region CPI, July through June, for a school year written "2015-16", and the months the source
    leaves blank (averaged over the rest). A month with no row at all is an error."""
    start = int(year[:4])
    months = [f"{start}-{m:02d}" for m in range(7, 13)] + [f"{start + 1}-{m:02d}" for m in range(1, 7)]
    missing = [m for m in months if m not in cpi]
    if missing:
        raise SystemExit(f"{CPI} has no row for {', '.join(missing)}")
    values = [cpi[m] for m in months if cpi[m] is not None]
    return sum(values) / len(values), [m for m in months if cpi[m] is None]


base, _ = school_year_cpi("2012-13")
rows = read(DATA)
out = []
for r in rows:
    if r["basis"] != "nominal":
        continue
    y = r["school_year"]
    index, blank = school_year_cpi(y)
    note = "ODE doesn't say how it averages the index over a school year; a July-to-June average is our choice"
    if blank:
        note += f"; the source has no value for {', '.join(blank)}, so {y} averages the other months"
    for k, name in CATEGORIES.items():
        out.append(
            (
                f"adj_{k}_{y.replace('-', '_')}",
                round(int(r[k]) * base / index),
                "$",
                "est",
                f"Average salary of {name} in {y}, in 2012-13 dollars (our adjustment)",
                f"{k} {y} x West Region CPI averaged July 2012 to June 2013 / the same averaged over {y}",
                f"{DATA}; {CPI}",
                note,
            )
        )
# teachers stand for all four: the gap to ODE's printed figures is the same in each category to within rounding
adjusted = {o[0]: o[1] for o in out}
for r in rows:
    if r["basis"] == "nominal":
        continue
    y = r["school_year"].replace("-", "_")
    out.append(
        (
            f"gap_vs_ode_{y}",
            round(100 * (adjusted[f"adj_teachers_{y}"] / int(r["teachers"]) - 1), 1),
            "%",
            "est",
            f"Our adjusted teacher average for {r['school_year']} against the figure ODE prints in 2012-13 dollars",
            f"adj_teachers_{y} / ODE's adjusted teachers {r['school_year']} - 1",
            DATA,
            "ODE doesn't publish how it averages the index or which months it uses",
        )
    )
with open(OUT, "w", newline="", encoding="utf-8") as f:
    w = csv.writer(f, lineterminator="\n")
    w.writerow(["id", "value", "unit", "kind", "label", "method", "inputs", "assumptions"])
    w.writerows(out)
