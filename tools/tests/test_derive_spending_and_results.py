"""Expected values are worked out by hand from the fixture below, not copied from the script's output."""

import unittest

from helpers import ArchiveTest

VALUES = {
    "census_ppcs_fy2010": 1600,
    "census_ppcs_fy2013": 1000,
    "census_salaries_fy2013": 500,
    "census_benefits_fy2013": 300,
    "census_gen_admin_fy2013": 10,
    "census_school_admin_fy2013": 40,
    "census_instruction_fy2013": 600,
    "census_support_fy2013": 350,
    "census_ppcs_fy2023": 2000,
    "census_instruction_fy2023": 1100,
    "census_support_fy2023": 750,
    "census_salaries_fy2023": 1000,
    "census_benefits_fy2023": 550,
    "census_gen_admin_fy2023": 30,
    "census_school_admin_fy2023": 70,
    "ode_support_2021_22": 100,
    "ode_support_2022_23": 120,
    "ode_teachers_2023_24": 50,
    "ode_district_admin_2023_24": 1.5,
    "ode_school_admin_2023_24": 2.5,
    "ode_teachers_2025_26": 45,
    "ode_enrollment_2023_24": 1000,
    "ode_enrollment_2025_26": 900,
    "ode_teachers_2013_14": 40,
    "ode_district_admin_2013_14": 1,
    "ode_school_admin_2013_14": 2,
    "ode_support_2013_14": 80,
    "ode_support_2023_24": 130,
    "ode_total_staff_2013_14": 200,
    "ode_total_staff_2023_24": 250,
    "ode_enrollment_2013_14": 1200,
    "ode_enrollment_2018_19": 1100,
}
DATA = "id,measure,year,value,unit,note,source\n" + "".join(f"{k},m,y,{v},u,,x\n" for k, v in VALUES.items())
# CPI-U 80 in every month of fiscal 2010, alternating 110 and 90 in fiscal 2013 (average 100) and 125 in fiscal 2023
MONTHS10 = [f"2009-{m:02d}" for m in range(7, 13)] + [f"2010-{m:02d}" for m in range(1, 7)]
MONTHS = [f"2012-{m:02d}" for m in range(7, 13)] + [f"2013-{m:02d}" for m in range(1, 7)]
MONTHS23 = [f"2022-{m:02d}" for m in range(7, 13)] + [f"2023-{m:02d}" for m in range(1, 7)]
CPI = (
    "month,cpi_u,source\n"
    + "".join(f"{m},80,x\n" for m in MONTHS10)
    + "".join(f"{m},{90 if i % 2 else 110},x\n" for i, m in enumerate(MONTHS))
    + "".join(f"{m},125,x\n" for m in MONTHS23)
)


class DeriveSpendingAndResults(ArchiveTest):
    fetch = False

    def test_values(self):
        self.write("analysis/data/spending_and_results.csv", DATA)
        self.write("analysis/data/cpi_u_monthly.csv", CPI)
        got = {k: r["value"] for k, r in self.derive("spending_and_results").items()}
        assert got == {
            "ppcs_change_nominal_pct_fy2013_fy2023": 100.0,  # 2000 / 1000 - 1
            "cpi_change_pct_fy2013_fy2023": 25.0,  # 125 / 100 - 1
            "ppcs_fy2013_in_fy2023_dollars": 1250,  # 1000 x 1.25
            "ppcs_change_real_pct_fy2013_fy2023": 60.0,  # 2000 / 1250 - 1
            "ppcs_change_nominal_pct_fy2010_fy2023": 25.0,  # 2000 / 1600 - 1
            "ppcs_change_real_pct_fy2010_fy2023": -20.0,  # 2000 / (1600 x 125 / 80 = 2500) - 1
            "ppcs_rise_fy2013_fy2023": 1000,  # 2000 - 1000
            "salaries_share_of_rise_pct": 50.0,  # 500 / 1000
            "benefits_share_of_rise_pct": 25.0,  # 250 / 1000
            "other_share_of_rise_pct": 25.0,  # 100 - 50 - 25
            "support_services_share_of_rise_pct": 40.0,  # (750 - 350) / 1000
            "instruction_share_fy2013_pct": 60.0,  # 600 / 1000
            "instruction_share_fy2023_pct": 55.0,  # 1100 / 2000
            "benefits_share_fy2013_pct": 30.0,  # 300 / 1000
            "benefits_share_fy2023_pct": 27.5,  # 550 / 2000
            "admin_share_of_rise_pct": 5.0,  # (100 - 50) / 1000
            "teachers_change_2013_14_2023_24_pct": 25.0,  # 50 / 40 - 1
            "admin_2013_14": 3.0,  # 1 + 2
            "admin_2023_24": 4.0,  # 1.5 + 2.5
            "admin_change_2013_14_2023_24_pct": 33.3,  # 4 / 3 - 1
            "support_change_2013_14_2023_24_pct": 62.5,  # 130 / 80 - 1
            "support_change_2013_14_2021_22_pct": 25.0,  # 100 / 80 - 1
            "support_jump_2021_22_to_2022_23": 20,  # 120 - 100
            "support_jump_share_of_rise_pct": 40.0,  # 20 / (130 - 80)
            "total_staff_change_2013_14_2023_24_pct": 25.0,  # 250 / 200 - 1
            "enrollment_decline_2013_14_2023_24_pct": 16.7,  # 1 - 1000 / 1200
            "enrollment_drop_2018_19_2023_24": 100,  # 1100 - 1000
            "students_per_teacher_2013_14": 30.0,  # 1200 / 40
            "students_per_teacher_2023_24": 20.0,  # 1000 / 50
            "students_per_teacher_2025_26": 20.0,  # 900 / 45
            "teachers_decline_2023_24_to_2025_26_pct": 10.0,  # 1 - 45 / 50
        }, got


if __name__ == "__main__":
    unittest.main()
