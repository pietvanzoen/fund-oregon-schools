"""Expected values are worked out by hand from the fixture below, not copied from the script's output."""

import unittest

from helpers import ArchiveTest

SALARIES = """id,school_year,basis,superintendents,principals,assistant_principals,teachers,note,source
salaries-2013-14,2013-14,nominal,150000,120000,110000,60000,,x
salaries-adj-2013-14,2013-14,2012-13 dollars (West Region CPI),1,1,1,50000,,x
"""


def cpi(first, last, value):
    """Monthly rows from July of `first` through June of `last`, all at one value."""
    months = [f"{y}-{m:02d}" for y in range(first, last + 1) for m in range(1, 13)]
    months = [m for m in months if f"{first}-07" <= m <= f"{last}-06"]
    return "".join(f"{m},{value},,x\n" for m in months)


# 2012-13 averages 200; 2013-14 averages 250 (half its months at 240, half at 260)
CPI = (
    "month,cpi_west,note,source\n"
    + cpi(2012, 2013, 200)
    + "".join(f"2013-{m:02d},240,,x\n" for m in range(7, 13))
    + "".join(f"2014-{m:02d},260,,x\n" for m in range(1, 7))
)


class DeriveStaffSalaries(ArchiveTest):
    fetch = False

    def test_values(self):
        self.write("analysis/data/staff_salaries.csv", SALARIES)
        self.write("analysis/data/cpi_west_monthly.csv", CPI)
        got = {k: r["value"] for k, r in self.derive("staff_salaries").items()}
        assert got == {
            # nominal x 200 / 250; ODE's adjusted row is not an input to these
            "adj_superintendents_2013_14": 120000,
            "adj_principals_2013_14": 96000,
            "adj_assistant_principals_2013_14": 88000,
            "adj_teachers_2013_14": 48000,
            "gap_vs_ode_2013_14": -4.0,  # 48000 / 50000 - 1
        }, got

    def test_blank_month_is_left_out_of_the_average(self):
        self.write("analysis/data/staff_salaries.csv", SALARIES)
        # 2013-07 blank: the other 11 months average (5 x 240 + 6 x 260) / 11 = 2760 / 11
        self.write("analysis/data/cpi_west_monthly.csv", CPI.replace("2013-07,240,,x", "2013-07,,no value,x"))
        rows = self.derive("staff_salaries")
        assert rows["adj_teachers_2013_14"]["value"] == 47826, rows  # 60000 x 200 x 11 / 2760 = 47826.1
        assert "2013-07" in rows["adj_teachers_2013_14"]["assumptions"], rows

    def test_missing_month_fails(self):
        self.write("analysis/data/staff_salaries.csv", SALARIES)
        self.write("analysis/data/cpi_west_monthly.csv", CPI.replace("2014-03,260,,x\n", ""))
        r = self.run_tool("derive_staff_salaries.py")
        assert r.returncode != 0 and "2014-03" in r.stderr, r.stderr


if __name__ == "__main__":
    unittest.main()
