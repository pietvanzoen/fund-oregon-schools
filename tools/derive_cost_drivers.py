#!/usr/bin/env python3
"""Write analysis/derived/cost_drivers.csv: our sums and estimates for topics/cost-drivers.md."""

import csv
import os

from common import ROOT

DATA = "data/cost_drivers.csv"
OUT = os.path.join(ROOT, "analysis", "derived", "cost_drivers.csv")

v = {
    r["id"]: float(r["value"])
    for r in csv.DictReader(open(os.path.join(ROOT, "analysis", DATA), newline="", encoding="utf-8"))
}
inp = lambda *ids: "; ".join(f"{DATA}/{i}" for i in ids)

PAY = "pers_sd_payroll_2026"
PAY_ASSUMPTION = (
    "the PERS school district pool's projected 2026 payroll ($5.4 billion) held flat for both budget periods; "
    "pool-average rates, which vary by district; before the SB 849 reduction; pension costs only (no retiree "
    "health care, no pension bond debt service)"
)
dollars = lambda rate_id: round(v[rate_id] / 100 * v[PAY], 2)
net_25, net_27 = dollars("pers_sd_net_employer_2025_27"), dollars("pers_sd_net_employer_2027_29")

out = [
    (
        "side_offset_drop_pts",
        round(v["pers_sd_side_offset_2027_29"] - v["pers_sd_side_offset_2025_27"], 2),
        "percentage points",
        "derived",
        "Fall in the PERS school district pool's average side account offset, 2025-27 to 2027-29",
        "side offset 2027-29 - side offset 2025-27 (offsets are negative)",
        inp("pers_sd_side_offset_2025_27", "pers_sd_side_offset_2027_29"),
        "",
    ),
    (
        "sample_district_rise_pts",
        round(v["pers_sample_net_2027_29"] - v["pers_sample_net_2025_27"], 2),
        "percentage points",
        "derived",
        "Rise in the net PERS rate of the actuary's sample school district whose side account runs out in 2027",
        "sample net 2027-29 - sample net 2025-27",
        inp("pers_sample_net_2025_27", "pers_sample_net_2027_29"),
        "before the SB 849 reduction; one illustrative district, and side account offsets vary by district",
    ),
    (
        "net_contrib_2025_27_per_year",
        net_25,
        "$B per year",
        "est",
        "School districts' yearly PERS pension contributions at the 2025-27 pool-average net rate",
        "net rate 2025-27 x projected 2026 payroll",
        inp("pers_sd_net_employer_2025_27", PAY),
        PAY_ASSUMPTION,
    ),
    (
        "net_contrib_2027_29_per_year",
        net_27,
        "$B per year",
        "est",
        "School districts' yearly PERS pension contributions at the 2027-29 pool-average net rate",
        "net rate 2027-29 x projected 2026 payroll",
        inp("pers_sd_net_employer_2027_29", PAY),
        PAY_ASSUMPTION,
    ),
    (
        "net_contrib_rise_per_year",
        round((v["pers_sd_net_employer_2027_29"] - v["pers_sd_net_employer_2025_27"]) / 100 * v[PAY] * 1000),
        "$M per year",
        "est",
        "Rise in school districts' yearly PERS pension contributions from the change in net rate, 2025-27 to 2027-29",
        "(net 2027-29 - net 2025-27) x projected 2026 payroll",
        inp("pers_sd_net_employer_2025_27", "pers_sd_net_employer_2027_29", PAY),
        PAY_ASSUMPTION,
    ),
    (
        "sb849_offset_per_year",
        round(v["pers_sd_sb849_offset_2027_29"] / 100 * v[PAY] * 1000),
        "$M per year",
        "est",
        "Yearly value of the preliminary 2027-29 SB 849 rate reduction for school districts",
        "SB 849 offset 2027-29 x projected 2026 payroll",
        inp("pers_sd_sb849_offset_2027_29", PAY),
        "the offset is preliminary and is to be recalculated in early 2027; payroll held at the 2026 projection",
    ),
    (
        "pps_obligation_jump_2026_27_2027_28_pts",
        round(v["pps_pension_obligation_2027_28"] - v["pps_pension_obligation_2026_27"], 2),
        "percentage points",
        "est",
        "Rise in Portland Public Schools' projected pension obligation (PERS rate plus pension bond debt service), 2026-27 to 2027-28",
        "obligation 2027-28 - obligation 2026-27",
        inp("pps_pension_obligation_2026_27", "pps_pension_obligation_2027_28"),
        "both years are PPS projections",
    ),
    (
        "pps_obligation_above_pool_2027_28_pts",
        round(v["pps_pension_obligation_2027_28"] - v["pps_school_pool_rate_2027_28"], 2),
        "percentage points",
        "est",
        "Portland Public Schools' projected 2027-28 pension obligation above the school pool rate on its chart",
        "obligation 2027-28 - school pool rate 2027-28",
        inp("pps_pension_obligation_2027_28", "pps_school_pool_rate_2027_28"),
        "PPS projections; the obligation includes bond debt service, the pool rate doesn't",
    ),
    (
        "oebb_pepm_change_2013_14_2019_20_pct",
        round(100 * (v["oebb_pepm_2019_20"] / v["oebb_pepm_2013_14"] - 1), 1),
        "%",
        "derived",
        "Change in OEBB's composite premium per employee per month, 2013-14 to 2019-20 (not adjusted for inflation)",
        "premium per employee per month 2019-20 / same 2013-14 - 1",
        inp("oebb_pepm_2013_14", "oebb_pepm_2019_20"),
        "",
    ),
    (
        "oebb_board_reduction_pts",
        round(v["oebb_third_round_2026_27"] - v["oebb_increase_2026_27"], 1),
        "percentage points",
        "derived",
        "Gap between OEBB's third-round 2026-27 renewal and the 3.4% increase the Board adopted",
        "third-round increase - adopted increase",
        inp("oebb_third_round_2026_27", "oebb_increase_2026_27"),
        "",
    ),
]
with open(OUT, "w", newline="", encoding="utf-8") as f:
    w = csv.writer(f, lineterminator="\n")
    w.writerow(["id", "value", "unit", "kind", "label", "method", "inputs", "assumptions"])
    w.writerows(out)
