"""Expected values are worked out by hand from the fixture below, not copied from the script's output."""

import unittest

from helpers import ArchiveTest

REVENUE = """id,period,item,stage,amount_million,note,source
oea-2025-27-pit,2025-27,pit,x,80.0,,x
oea-2025-27-gross,2025-27,gross,x,100.0,,x
oea-2027-29-pit,2027-29,pit,x,90.0,,x
oea-2027-29-gross,2027-29,gross,x,120.0,,x
oea-2025-27-appropriations,2025-27,appropriations,x,400.0,,x
"""

FORMULA = """id,biennium,period,item,stage,amount_million,note,source
lfo-2025-27-state,2025-27,biennium,state,x,200.0,,x
lfo-2025-27-general-fund,2025-27,biennium,gf,x,150.0,,x
lfo-2025-27-lottery,2025-27,biennium,lottery,x,30.0,,x
lfo-2025-27-other-funds,2025-27,biennium,of,x,20.0,,x
"""


class DeriveSchoolRevenue(ArchiveTest):
    fetch = False

    def test_values(self):
        self.write("analysis/data/school_revenue.csv", REVENUE)
        self.write("analysis/data/formula_revenue.csv", FORMULA)
        got = {k: r["value"] for k, r in self.derive("school_revenue").items()}
        assert got == {
            "pit_share_gross_gf_2025_27": 80.0,  # 80 / 100
            "pit_share_gross_gf_2027_29": 75.0,  # 90 / 120
            "ssf_2025_27_share_general_fund": 75.0,  # 150 / 200
            "ssf_2025_27_share_lottery": 15.0,  # 30 / 200
            "ssf_2025_27_share_other_funds": 10.0,  # 20 / 200
            "ssf_gf_share_of_gf_appropriations_2025_27": 37.5,  # 150 / 400
        }, got


if __name__ == "__main__":
    unittest.main()
