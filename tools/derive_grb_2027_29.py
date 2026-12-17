#!/usr/bin/env python3
# pattern: mixed (needs refactoring): reads, sums and writes at module level
"""Write analysis/derived/grb_2027_29.csv: our comparisons of the 2027-29 Governor's Budget State School Fund
amount with the comparison set (topics/grb-2027-29.md)."""

import csv
import os

from common import ROOT

DATA = os.path.join(ROOT, "analysis", "data")
OUT = os.path.join(ROOT, "analysis", "derived", "grb_2027_29.csv")


def row(path, id_):
    with open(os.path.join(DATA, path), encoding="utf-8") as f:
        return next(r for r in csv.DictReader(f) if r["id"] == id_)


qem_full = float(row("qem_gap.csv", "qem-2027-29-full")["amount_billion"]) * 1000  # $M; the report prints $16.21B

# Exact figures; the data files hold them rounded to $0.01B, so the asserts tie these constants to those rows.
GRB = 12606.0  # $M, recommended State School Fund, 2027-29 [SRC:gov/budget/2027-29_gb_education.pdf p.2]
CSL = 12558.429348  # $M, DAS SSF current service level incl. SSA transfer, 2027-29 [SRC:ode/qec/2026_qem_report.pdf p.103]
ADOPTED = 11359.442690  # $M, SSF adopted for 2025-27, SB 5516 [SRC:fiscal/lfo/2025-07_lab-summary-2025-27.pdf p.1]
SIA_DAYS = 275.0  # $M of existing Student Investment Account money for added instructional days [SRC:gov/budget/2027-29_gb_education.pdf p.5]
DAYS_2028_29 = 4  # instructional days districts are to add in 2028-29 [SRC:gov/budget/2027-29_gb_education.pdf p.5]
STATUS_QUO = 13775.890564  # $M, QEM status quo core state funding, 2027-29 [SRC:ode/qec/2026_qem_report.pdf p.103]
assert round(GRB / 1000, 2) == float(row("ssf_history.csv", "ssf-2027-29-grb")["amount_billion"])
assert round(CSL / 1000, 2) == float(row("ssf_history.csv", "ssf-2027-29-csl")["amount_billion"])
assert round(ADOPTED / 1000, 2) == float(row("ssf_history.csv", "ssf-2025-27-adopted")["amount_billion"])
assert round(STATUS_QUO / 1000, 2) == float(row("qem_gap.csv", "qem-2027-29-status-quo")["amount_billion"])

QEM_NOTE = (
    "not a like-for-like gap: the Quality Education Model figure counts state money beyond the State School Fund, "
    "the Governor's figure is the State School Fund alone"
)
out = [
    (
        "grb_ssf_minus_csl",
        round(GRB - CSL, 1),
        "$M",
        "est",
        "Governor's recommended State School Fund for 2027-29 minus its current service level",
        "recommended - current service level",
        "data/ssf_history.csv (ssf-2027-29-grb, ssf-2027-29-csl); ode/qec/2026_qem_report.pdf p.103",
        (
            "the budget prints no State School Fund current service level, so this uses the Department of "
            "Administrative Services' estimate in the August 2026 Quality Education Model report (including the "
            "Student Success Act transfer); assumes the recommended amount counts the same things and that the "
            "estimate wasn't revised for the budget"
        ),
    ),
    (
        "grb_ssf_minus_csl_pct",
        round(100 * (GRB - CSL) / CSL, 2),
        "%",
        "est",
        "Governor's recommended State School Fund for 2027-29 above its current service level, as a share of it",
        "(recommended - current service level) / current service level",
        "data/ssf_history.csv (ssf-2027-29-grb, ssf-2027-29-csl); ode/qec/2026_qem_report.pdf p.103",
        "same as grb_ssf_minus_csl",
    ),
    (
        "grb_ssf_minus_2025_27",
        round(GRB - ADOPTED, 1),
        "$M",
        "derived",
        "Governor's recommended State School Fund for 2027-29 minus the amount adopted for 2025-27",
        "recommended - adopted 2025-27",
        "data/ssf_history.csv (ssf-2027-29-grb, ssf-2025-27-adopted); fiscal/lfo/2025-07_lab-summary-2025-27.pdf p.1",
        "not adjusted for inflation or enrollment",
    ),
    (
        "grb_ssf_change_pct_2025_27",
        round(100 * (GRB - ADOPTED) / ADOPTED, 1),
        "%",
        "derived",
        "Change from the 2025-27 adopted State School Fund to the Governor's 2027-29 recommendation",
        "(recommended - adopted 2025-27) / adopted 2025-27",
        "data/ssf_history.csv (ssf-2027-29-grb, ssf-2025-27-adopted); fiscal/lfo/2025-07_lab-summary-2025-27.pdf p.1",
        "not adjusted for inflation or enrollment",
    ),
    (
        "qem_status_quo_minus_grb_ssf",
        round(STATUS_QUO - GRB, 1),
        "$M",
        "derived",
        "Quality Education Model status quo for 2027-29 minus the Governor's recommended State School Fund",
        "status quo - recommended",
        "data/qem_gap.csv (qem-2027-29-status-quo); data/ssf_history.csv (ssf-2027-29-grb); ode/qec/2026_qem_report.pdf p.103",
        QEM_NOTE,
    ),
    (
        "qem_status_quo_minus_grb_ssf_billion",
        round((STATUS_QUO - GRB) / 1000, 2),
        "$B",
        "derived",
        "Quality Education Model status quo for 2027-29 minus the Governor's recommended State School Fund, in billions",
        "(status quo - recommended) / 1,000",
        "data/qem_gap.csv (qem-2027-29-status-quo); data/ssf_history.csv (ssf-2027-29-grb); ode/qec/2026_qem_report.pdf p.103",
        QEM_NOTE + "; same as qem_status_quo_minus_grb_ssf, in billions",
    ),
    (
        "qem_full_minus_grb_ssf",
        round((qem_full - GRB) / 1000, 2),
        "$B",
        "derived",
        "Full Quality Education Model for 2027-29 minus the Governor's recommended State School Fund",
        "full model - recommended",
        "data/qem_gap.csv (qem-2027-29-full); data/ssf_history.csv (ssf-2027-29-grb); ode/qec/2026_qem_report.pdf p.117",
        QEM_NOTE + "; the full model is printed to $0.01 billion",
    ),
    (
        "grb_ssf_minus_2025_27_billion",
        round((GRB - ADOPTED) / 1000, 2),
        "$B",
        "derived",
        "Governor's recommended State School Fund for 2027-29 minus the amount adopted for 2025-27, in billions",
        "(recommended - adopted 2025-27) / 1,000",
        "data/ssf_history.csv (ssf-2027-29-grb, ssf-2025-27-adopted); fiscal/lfo/2025-07_lab-summary-2025-27.pdf p.1",
        "not adjusted for inflation or enrollment; same as grb_ssf_minus_2025_27, in billions",
    ),
    (
        "sia_days_per_added_day",
        round(SIA_DAYS / DAYS_2028_29, 1),
        "$M",
        "est",
        (
            "Existing Student Investment Account money the budget directs to added instructional time, per added "
            "school day in 2028-29, statewide"
        ),
        "$275.0M / 4 added days",
        "gov/budget/2027-29_gb_education.pdf p.5; gov/budget/2027-29_grb_building_oregons_future_together.pdf p.12",
        (
            "assumes all $275.0M pays for the four days districts are to add in 2028-29 (the summary book ties the "
            "money to those days but doesn't break down how it's spent or shared among districts)"
        ),
    ),
]
with open(OUT, "w", newline="", encoding="utf-8") as f:
    w = csv.writer(f, lineterminator="\n")
    w.writerow(["id", "value", "unit", "kind", "label", "method", "inputs", "assumptions"])
    w.writerows(out)
