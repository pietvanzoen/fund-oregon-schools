#!/usr/bin/env python3
"""Write analysis/derived/measures_5_and_50.csv: the per-student local option limit by year (topics/measures-5-and-50.md).

The law (ORS 327.011) raises the amount 3% a year over the prior year but doesn't say from which year. The
Legislative Revenue Office says the increase begins in 2018-19. It used the same words for the old $1,000 amount
("by 3% per year beginning in 2008-09") and printed $1,343.92 for 2017-18, which is $1,000 raised ten times: the
first increase applied in 2008-09 itself. We read "beginning in 2018-19" the same way, and check that reading on
the old amount before using it.
"""

import csv
import os

from common import ROOT

DATA = "data/local_option_limit.csv"
OUT = os.path.join(ROOT, "analysis", "derived", "measures_5_and_50.csv")

with open(os.path.join(ROOT, "analysis", DATA), newline="", encoding="utf-8") as f:
    d = {r["id"]: r["value"] for r in csv.DictReader(f)}

rate = 1 + float(d["lro-2026-rate"]) / 100
start = lambda y: int(y[:4])  # "2018-19" -> 2018


def limit(base, first, year):
    """Amount in school year `year` when the yearly increase first applies in `first` (that year included)."""
    return round(float(base) * rate ** (start(year) - start(first) + 1), 2)


# The reading must reproduce the printed 2017-18 old limit, or the estimates below rest on nothing.
old = limit(d["lro-2018-old-base"], d["lro-2018-old-first-year"], "2017-18")
assert abs(old - float(d["lro-2018-old-2017-18"])) < 0.01, (old, d["lro-2018-old-2017-18"])

reading = (
    "the first 3% increase applies in 2018-19, as the Revenue Office's same wording for the old $1,000 amount "
    "gives its printed 2017-18 limit"
)
out = [
    (
        "old_limit_2017_18_check",
        old,
        "USD per extended ADMw",
        "derived",
        "Old per-student limit in 2017-18, worked out from the $1,000 amount raised 3% a year from 2008-09",
        "1,000 x 1.03^10 (2008-09 to 2017-18)",
        f"{DATA}: lro-2018-old-base, lro-2018-old-first-year, lro-2026-rate",
        "",
    )
]
for year in ("2025-26", "2026-27"):
    n = start(year) - start(d["lro-2026-first-year"]) + 1
    out.append(
        (
            f"local_option_limit_{year.replace('-', '_')}",
            limit(d["lro-2026-base"], d["lro-2026-first-year"], year),
            "USD per extended ADMw",
            "est",
            f"Per-student local option limit, {year}",
            f"2,000 x 1.03^{n} (2018-19 to {year})",
            f"{DATA}: lro-2026-base, lro-2026-first-year, lro-2026-rate",
            reading,
        )
    )

with open(OUT, "w", newline="", encoding="utf-8") as f:
    w = csv.writer(f, lineterminator="\n")
    w.writerow(["id", "value", "unit", "kind", "label", "method", "inputs", "assumptions"])
    w.writerows(out)
