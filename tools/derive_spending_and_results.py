#!/usr/bin/env python3
"""Write analysis/derived/spending_and_results.csv: our checks of the "spending rose, results fell" claims for
topics/spending-and-results.md (Census per-pupil spending, CPI-U, ODE staff counts)."""

import csv
import os

from common import ROOT

DATA = "data/spending_and_results.csv"
CPI = "data/cpi_u_monthly.csv"
OUT = os.path.join(ROOT, "analysis", "derived", "spending_and_results.csv")


def read(name, key):
    with open(os.path.join(ROOT, "analysis", name), newline="", encoding="utf-8") as f:
        return {r[key]: float(r["value" if key == "id" else "cpi_u"]) for r in csv.DictReader(f)}


v = read(DATA, "id")
cpi = read(CPI, "month")


def fy_cpi(fy):
    """Average CPI-U over a school fiscal year, July of the prior year through June."""
    months = [f"{fy - 1}-{m:02d}" for m in range(7, 13)] + [f"{fy}-{m:02d}" for m in range(1, 7)]
    return sum(cpi[m] for m in months) / 12


pct = lambda new, old: round((new / old - 1) * 100, 1)
share = lambda part, whole: round(part / whole * 100, 1)

p10, p13, p23 = v["census_ppcs_fy2010"], v["census_ppcs_fy2013"], v["census_ppcs_fy2023"]
cpi10, cpi13, cpi23 = fy_cpi(2010), fy_cpi(2013), fy_cpi(2023)
p13_real = p13 * cpi23 / cpi13
rise = p23 - p13
sal = v["census_salaries_fy2023"] - v["census_salaries_fy2013"]
ben = v["census_benefits_fy2023"] - v["census_benefits_fy2013"]
admin13 = v["census_gen_admin_fy2013"] + v["census_school_admin_fy2013"]
admin23 = v["census_gen_admin_fy2023"] + v["census_school_admin_fy2023"]
csi_support_rise = v["csi_support_2023"] - v["csi_support_2013"]
support_jump = v["ode_support_2022_23_est"] - v["ode_support_2021_22"]

CENSUS = "census_ppcs_fy2013; census_ppcs_fy2023"
NOMINAL = "Census figures are not adjusted for inflation"
CPI_NOTE = "CPI-U (U.S. city average, all items) averaged July to June; a general price index, not a school-cost index"

out = [
    (
        "ppcs_change_nominal_pct_fy2013_fy2023",
        pct(p23, p13),
        "%",
        "derived",
        "Change in Oregon current spending per pupil, fiscal 2013 to fiscal 2023, not adjusted for inflation",
        "FY2023 / FY2013 - 1",
        CENSUS,
        NOMINAL,
    ),
    (
        "cpi_change_pct_fy2013_fy2023",
        pct(cpi23, cpi13),
        "%",
        "derived",
        "Change in consumer prices (CPI-U), fiscal 2013 to fiscal 2023",
        "average CPI-U July 2022-June 2023 / average July 2012-June 2013 - 1",
        CPI,
        CPI_NOTE,
    ),
    (
        "ppcs_fy2013_in_fy2023_dollars",
        round(p13_real),
        "$",
        "derived",
        "Oregon current spending per pupil in fiscal 2013, in fiscal 2023 dollars",
        "FY2013 per pupil x CPI-U ratio",
        f"census_ppcs_fy2013; {CPI}",
        CPI_NOTE,
    ),
    (
        "ppcs_change_real_pct_fy2013_fy2023",
        pct(p23, p13_real),
        "%",
        "derived",
        "Change in Oregon current spending per pupil, fiscal 2013 to fiscal 2023, adjusted for inflation",
        "FY2023 / (FY2013 in FY2023 dollars) - 1",
        f"{CENSUS}; {CPI}",
        CPI_NOTE,
    ),
    (
        "ppcs_change_nominal_pct_fy2010_fy2023",
        pct(p23, p10),
        "%",
        "derived",
        "Change in Oregon current spending per pupil, fiscal 2010 to fiscal 2023, not adjusted for inflation",
        "FY2023 / FY2010 - 1",
        "census_ppcs_fy2010; census_ppcs_fy2023",
        NOMINAL,
    ),
    (
        "ppcs_change_real_pct_fy2010_fy2023",
        pct(p23, p10 * cpi23 / cpi10),
        "%",
        "derived",
        "Change in Oregon current spending per pupil, fiscal 2010 to fiscal 2023, adjusted for inflation",
        "FY2023 / (FY2010 x CPI-U ratio) - 1",
        f"census_ppcs_fy2010; census_ppcs_fy2023; {CPI}",
        CPI_NOTE,
    ),
    (
        "ppcs_rise_fy2013_fy2023",
        round(rise),
        "$",
        "derived",
        "Rise in Oregon current spending per pupil, fiscal 2013 to fiscal 2023, not adjusted for inflation",
        "FY2023 - FY2013",
        CENSUS,
        NOMINAL,
    ),
    (
        "salaries_share_of_rise_pct",
        share(sal, rise),
        "%",
        "derived",
        "Share of the per-pupil rise, fiscal 2013 to 2023, that went to salaries and wages",
        "(salaries FY2023 - FY2013) / (total FY2023 - FY2013)",
        f"census_salaries_fy2013; census_salaries_fy2023; {CENSUS}",
        NOMINAL,
    ),
    (
        "benefits_share_of_rise_pct",
        share(ben, rise),
        "%",
        "derived",
        "Share of the per-pupil rise, fiscal 2013 to 2023, that went to employee benefits (pensions, health and other)",
        "(benefits FY2023 - FY2013) / (total FY2023 - FY2013)",
        f"census_benefits_fy2013; census_benefits_fy2023; {CENSUS}",
        "Census current spending excludes debt service, so payments on pension bonds aren't in employee benefits",
    ),
    (
        "other_share_of_rise_pct",
        round(100 - share(sal, rise) - share(ben, rise), 1),
        "%",
        "derived",
        "Share of the per-pupil rise, fiscal 2013 to 2023, that went to everything other than salaries and benefits",
        "100 - salaries share - benefits share",
        "salaries_share_of_rise_pct; benefits_share_of_rise_pct",
        NOMINAL,
    ),
    (
        "benefits_share_fy2013_pct",
        share(v["census_benefits_fy2013"], p13),
        "%",
        "derived",
        "Employee benefits as a share of Oregon current spending per pupil, fiscal 2013",
        "benefits / total",
        "census_benefits_fy2013; census_ppcs_fy2013",
        "",
    ),
    (
        "benefits_share_fy2023_pct",
        share(v["census_benefits_fy2023"], p23),
        "%",
        "derived",
        "Employee benefits as a share of Oregon current spending per pupil, fiscal 2023",
        "benefits / total",
        "census_benefits_fy2023; census_ppcs_fy2023",
        "",
    ),
    (
        "admin_share_of_rise_pct",
        share(admin23 - admin13, rise),
        "%",
        "derived",
        "Share of the per-pupil rise, fiscal 2013 to 2023, in general and school administration",
        "((general + school administration) FY2023 - FY2013) / (total FY2023 - FY2013)",
        f"census_gen_admin_fy2013; census_school_admin_fy2013; census_gen_admin_fy2023; census_school_admin_fy2023; {CENSUS}",
        "administration is a function (what the money is for), so it overlaps salaries and benefits (what it buys)",
    ),
    (
        "csi_teachers_change_pct",
        pct(v["csi_teachers_2023"], v["csi_teachers_2013"]),
        "%",
        "derived",
        "Teacher growth by the Common Sense Institute's own counts, 2013 to 2023",
        "2023 / 2013 - 1",
        "csi_teachers_2013; csi_teachers_2023",
        "the institute's counts, as published",
    ),
    (
        "csi_admin_change_pct",
        pct(v["csi_admin_2023"], v["csi_admin_2013"]),
        "%",
        "derived",
        "Administrator growth by the Common Sense Institute's own counts, 2013 to 2023",
        "2023 / 2013 - 1",
        "csi_admin_2013; csi_admin_2023",
        "the institute's counts, as published",
    ),
    (
        "csi_support_change_pct",
        pct(v["csi_support_2023"], v["csi_support_2013"]),
        "%",
        "derived",
        "Support staff growth by the Common Sense Institute's own counts, 2013 to 2023",
        "2023 / 2013 - 1",
        "csi_support_2013; csi_support_2023",
        "the institute's counts, as published",
    ),
    (
        "ode_admin_2023_24",
        round(v["ode_district_admin_2023_24"] + v["ode_school_admin_2023_24"], 1),
        "FTE",
        "derived",
        "District and school administrators, 2023-24 (FTE)",
        "district + school administrators",
        "ode_district_admin_2023_24; ode_school_admin_2023_24",
        "",
    ),
    (
        "support_jump_2021_22_to_2022_23",
        round(support_jump),
        "FTE",
        "derived",
        "Rise in support staff from 2021-22 to 2022-23, the year ODE changed how contracted employees are reported",
        "ODE's 2022-23 estimate - 2021-22 count",
        "ode_support_2021_22; ode_support_2022_23_est",
        "ODE's 2022-23 figure is an estimate that uses one large district's 2021-22 data",
    ),
    (
        "support_jump_share_of_csi_rise_pct",
        share(support_jump, csi_support_rise),
        "%",
        "est",
        "That one-year rise as a share of the Common Sense Institute's 2013-2023 support staff increase",
        "support_jump_2021_22_to_2022_23 / (CSI 2023 - CSI 2013)",
        "support_jump_2021_22_to_2022_23; csi_support_2013; csi_support_2023",
        "assumes the institute's 2013 count is on the same basis as ODE's later counts; the archive doesn't hold its source",
    ),
    (
        "students_per_teacher_2023_24",
        round(v["ode_enrollment_2023_24"] / v["ode_teachers_2023_24"], 1),
        "students",
        "derived",
        "Students per teacher FTE, 2023-24",
        "enrollment / teacher FTE",
        "ode_enrollment_2023_24; ode_teachers_2023_24",
        "a staffing ratio, not class size",
    ),
    (
        "students_per_teacher_2025_26",
        round(v["ode_enrollment_2025_26"] / v["ode_teachers_2025_26"], 1),
        "students",
        "derived",
        "Students per teacher FTE, 2025-26",
        "enrollment / teacher FTE",
        "ode_enrollment_2025_26; ode_teachers_2025_26",
        "a staffing ratio, not class size",
    ),
    (
        "teachers_decline_2023_24_to_2025_26_pct",
        -pct(v["ode_teachers_2025_26"], v["ode_teachers_2023_24"]),
        "%",
        "derived",
        "Decline in teacher FTE, 2023-24 to 2025-26",
        "1 - 2025-26 / 2023-24",
        "ode_teachers_2023_24; ode_teachers_2025_26",
        "",
    ),
]

with open(OUT, "w", newline="", encoding="utf-8") as f:
    w = csv.writer(f, lineterminator="\n")
    w.writerow(["id", "value", "unit", "kind", "label", "method", "inputs", "assumptions"])
    w.writerows(out)
