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
    "census_ppcs_fy2023": 2000,
    "census_salaries_fy2023": 1000,
    "census_benefits_fy2023": 550,
    "census_gen_admin_fy2023": 30,
    "census_school_admin_fy2023": 70,
    "ode_support_2021_22": 100,
    "ode_support_2022_23_est": 120,
    "ode_teachers_2023_24": 50,
    "ode_district_admin_2023_24": 1.5,
    "ode_school_admin_2023_24": 2.5,
    "ode_teachers_2025_26": 45,
    "ode_enrollment_2023_24": 1000,
    "ode_enrollment_2025_26": 900,
    "csi_teachers_2013": 100,
    "csi_teachers_2023": 120,
    "csi_admin_2013": 10,
    "csi_admin_2023": 15,
    "csi_support_2013": 200,
    "csi_support_2023": 300,
}
DATA = "id,measure,year,value,unit,note,source\n" + "".join(f"{k},m,y,{v},u,,x\n" for k, v in VALUES.items())
# CPI-U 80 in every month of fiscal 2010, 100 in fiscal 2013 and 125 in fiscal 2023
MONTHS10 = [f"2009-{m:02d}" for m in range(7, 13)] + [f"2010-{m:02d}" for m in range(1, 7)]
MONTHS = [f"2012-{m:02d}" for m in range(7, 13)] + [f"2013-{m:02d}" for m in range(1, 7)]
MONTHS23 = [f"2022-{m:02d}" for m in range(7, 13)] + [f"2023-{m:02d}" for m in range(1, 7)]
CPI = (
    "month,cpi_u,source\n"
    + "".join(f"{m},80,x\n" for m in MONTHS10)
    + "".join(f"{m},100,x\n" for m in MONTHS)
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
            "benefits_share_fy2013_pct": 30.0,  # 300 / 1000
            "benefits_share_fy2023_pct": 27.5,  # 550 / 2000
            "admin_share_of_rise_pct": 5.0,  # (100 - 50) / 1000
            "csi_teachers_change_pct": 20.0,  # 120 / 100 - 1
            "csi_admin_change_pct": 50.0,  # 15 / 10 - 1
            "csi_support_change_pct": 50.0,  # 300 / 200 - 1
            "ode_admin_2023_24": 4.0,  # 1.5 + 2.5
            "support_jump_2021_22_to_2022_23": 20,  # 120 - 100
            "support_jump_share_of_csi_rise_pct": 20.0,  # 20 / (300 - 200)
            "students_per_teacher_2023_24": 20.0,  # 1000 / 50
            "students_per_teacher_2025_26": 20.0,  # 900 / 45
            "teachers_decline_2023_24_to_2025_26_pct": 10.0,  # 1 - 45 / 50
        }, got


if __name__ == "__main__":
    unittest.main()
