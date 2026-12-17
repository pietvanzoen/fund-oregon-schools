#!/usr/bin/env python3
# pattern: mixed (needs refactoring): reads, sums and writes at module level
"""Write analysis/derived/measures_5_and_50.csv for topics/measures-5-and-50.md: the per-student local option limit
by year, and sums and a share for the Local Option Equalization Grant.

The law (ORS 327.011) raises the $2,000 amount 3% a year over the prior year but doesn't say from which year, and
no published document prints a recent dollar figure. Two readings fit the sources, so we give both:
- first increase in 2018-19: the Revenue Office's 2026 summary says the increase begins in 2018-19, and its 2018
  wording for the old $1,000 amount ("by 3% per year beginning in 2008-09") meant 2008-09 was the first raised year
  (it printed $1,343.92 for 2017-18, which is $1,000 raised ten times; checked below);
- first increase in 2019-20: HB 4117 applies the $2,000 to distributions starting with 2018-19, so $2,000 would
  itself be the 2018-19 limit, as the old $1,000 was set in 2007 and first raised the year after.
"""

import csv
import os

from common import ROOT

DATA = "data/local_option_limit.csv"
OUT = os.path.join(ROOT, "analysis", "derived", "measures_5_and_50.csv")

with open(os.path.join(ROOT, "analysis", DATA), newline="", encoding="utf-8") as f:
    d = {r["id"]: r["value"] for r in csv.DictReader(f)}

rate = 1 + float(d["lro-2026-rate"]) / 100
old_rate = 1 + float(d["lro-2018-old-rate"]) / 100
start = lambda y: int(y[:4])  # "2018-19" -> 2018
money = lambda x: f"{float(x):,.0f}"


def raises(first, year):
    """Number of yearly increases by school year `year` when the first one applies in `first`."""
    return start(year) - start(first) + 1


# The 2018 reading of the old wording must reproduce the printed 2017-18 old limit.
old_first, old_base = d["lro-2018-old-first-year"], d["lro-2018-old-base"]
n_old = raises(old_first, "2017-18")
old = round(float(old_base) * old_rate**n_old, 2)
assert abs(old - float(d["lro-2018-old-2017-18"])) < 0.01, (old, d["lro-2018-old-2017-18"])

out = [
    (
        "old_limit_2017_18_check",
        old,
        "USD per extended ADMw",
        "derived",
        f"Old per-student limit in 2017-18, worked out from the ${money(old_base)} amount raised 3% a year from {old_first}",
        f"{money(old_base)} x {old_rate:g}^{n_old} ({old_first} to 2017-18)",
        f"{DATA}: lro-2018-old-base, lro-2018-old-first-year, lro-2018-old-rate",
        "",
    )
]

base, lro_first, law_first = d["lro-2026-base"], d["lro-2026-first-year"], d["hb4117-first-distributions"]
next_year = f"{start(law_first) + 1}-{str(start(law_first) + 2)[2:]}"
readings = (
    (
        lro_first,
        "lro-2026-first-year",
        (
            f"the first 3% increase applies in {lro_first}, reading the Revenue Office's 'beginning in {lro_first}' "
            "as its 2018 wording for the old amount is read"
        ),
    ),
    (
        next_year,
        "hb4117-first-distributions",
        (
            f"${money(base)} is itself the {law_first} limit, the first year HB 4117 applies; the first 3% increase "
            f"comes in {next_year}"
        ),
    ),
)
for year in ("2025-26", "2026-27"):
    for first, ref, assumption in readings:
        n = raises(first, year)
        out.append(
            (
                f"local_option_limit_{year.replace('-', '_')}_first_raise_{first.replace('-', '_')}",
                round(float(base) * rate**n, 2),
                "USD per extended ADMw",
                "est",
                f"Per-student local option limit, {year}, if the first 3% increase is in {first}",
                f"{money(base)} x {rate:g}^{n} ({first} to {year})",
                f"{DATA}: lro-2026-base, lro-2026-rate, {ref}",
                assumption,
            )
        )

# Local Option Equalization Grant (ORS 327.336). ODE's district lists print a total; check our rows add up to it.
GRANTS = "data/local_option_equalization_grants.csv"
with open(os.path.join(ROOT, "analysis", GRANTS), newline="", encoding="utf-8") as f:
    g = list(csv.DictReader(f))
gv = {r["id"]: float(r["value"]) for r in g}
for year in sorted({r["year"] for r in g if r["id"].startswith("grant-")}):
    rows = sum(float(r["value"]) for r in g if r["id"].startswith(f"grant-{year}-"))
    assert rows == gv[f"total-{year}"], (year, rows, gv[f"total-{year}"])

ded = ("ssf-deduction-2025-26", "ssf-deduction-2026-27")
out.append(
    (
        "loeg_ssf_deductions_2025_27",
        int(sum(gv[k] for k in ded)),
        "USD",
        "derived",
        "Local Option Equalization Grant: ODE's State School Fund deductions for 2025-26 and 2026-27 added together",
        f"{money(gv[ded[0]])} + {money(gv[ded[1]])}",
        f"{GRANTS}: {', '.join(ded)}",
        "",
    )
)
out.append(
    (
        "loeg_share_of_appropriation_2025_26",
        round(gv["ssf-deduction-2025-26"] / gv["ssf-appropriation-2025-26"] * 100, 3),
        "%",
        "derived",
        "Local Option Equalization Grant deduction as a share of the 2025-26 State School Fund appropriation for districts and ESDs",
        f"{money(gv['ssf-deduction-2025-26'])} / {money(gv['ssf-appropriation-2025-26'])} x 100",
        f"{GRANTS}: ssf-deduction-2025-26, ssf-appropriation-2025-26",
        "",
    )
)

# The State School Fund's share of formula revenue once Measure 5's limits were fully phased in (1995-96, DOR's
# history p.7): its lowest and highest years in the Revenue Office's series (Basic Facts 2026, Exhibit G-2, p.62).
SHARE = "data/state_local_share.csv"
with open(os.path.join(ROOT, "analysis", SHARE), newline="", encoding="utf-8") as f:
    ssf = [
        r
        for r in csv.DictReader(f)
        if r["series"] == "ssf_share_of_formula_revenue" and start(r["school_year"]) >= 1995
    ]
years = f"{ssf[0]['school_year']} to {ssf[-1]['school_year']}"
for name, pick in (("lowest", min), ("highest", max)):
    r = pick(ssf, key=lambda r: float(r["state_share_percent"]))
    out.append(
        (
            f"ssf_share_{name}_since_1995_96",
            float(r["state_share_percent"]),
            "% of formula revenue",
            "derived",
            f"{name.capitalize()} State School Fund share of formula revenue, {years} (in {r['school_year']})",
            f"{name} state_share_percent of the {len(ssf)} ssf_share_of_formula_revenue rows from 1995-96 on",
            f"{SHARE}: ssf-* rows {years}",
            "",
        )
    )

with open(OUT, "w", newline="", encoding="utf-8") as f:
    w = csv.writer(f, lineterminator="\n")
    w.writerow(["id", "value", "unit", "kind", "label", "method", "inputs", "assumptions"])
    w.writerows(out)
