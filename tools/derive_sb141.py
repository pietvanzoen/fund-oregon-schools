#!/usr/bin/env python3
# pattern: mixed (needs refactoring): reads, sums and writes at module level
"""Write analysis/derived/sb141.csv: the average yearly gain each SB 141 statewide target needs, for topics/sb141-accountability.md."""

import csv
import os

from common import ROOT

DATA = "data/sb141_targets.csv"
OUT = os.path.join(ROOT, "analysis", "derived", "sb141.csv")
YEARS = (
    5  # 2024-25 rates to 2029-30 targets [SRC:ode/accountability/2026-05_statewide-performance-growth-targets.pdf p.1]
)

rows = list(csv.DictReader(open(os.path.join(ROOT, "analysis", DATA), newline="", encoding="utf-8")))
out = [
    (
        f"{r['id']}_yearly_gain_needed",
        round((float(r["target_2029_30"]) - float(r["rate_2024_25"])) / YEARS, 1),
        "percentage points a year",
        "derived",
        f"{r['metric']}: average yearly gain from the 2024-25 rate to the 2029-30 statewide target",
        "(target_2029_30 - rate_2024_25) / 5",
        DATA,
        "a straight-line average; the department set the targets by an effect-size method, not equal yearly steps",
    )
    for r in rows
]
with open(OUT, "w", newline="", encoding="utf-8") as f:
    w = csv.writer(f, lineterminator="\n")
    w.writerow(["id", "value", "unit", "kind", "label", "method", "inputs", "assumptions"])
    w.writerows(out)
