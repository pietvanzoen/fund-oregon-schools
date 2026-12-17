"""Expected values are worked out by hand from the fixture below, not copied from the script's output."""

import unittest

from helpers import ArchiveTest

REVENUE = """id,period,item,stage,amount_million,note,source
oea-2025-27-pit,2025-27,pit,x,80.0,,x
oea-2025-27-corporate,2025-27,corporate,x,15.0,,x
oea-2025-27-other,2025-27,other,x,5.0,,x
oea-2025-27-gross,2025-27,gross,x,100.0,,x
oea-2027-29-pit,2027-29,pit,x,90.0,,x
oea-2027-29-corporate,2027-29,corporate,x,18.0,,x
oea-2027-29-other,2027-29,other,x,12.0,,x
oea-2027-29-gross,2027-29,gross,x,120.0,,x
oea-2025-27-appropriations,2025-27,appropriations,x,400.0,,x
ode-2025-26-idea-611-gross,2025-26,611,x,10.25,,x
ode-2025-26-idea-619-gross,2025-26,619,x,0.5,,x
ode-2025-26-idea-611-net,2025-26,611 net,x,8.0,,x
ode-2025-26-idea-619-net,2025-26,619 net,x,0.3,,x
usda-fy2025-school-lunch-cash,FY 2025,lunch,x,4.12,,x
usda-fy2025-school-breakfast-cash,FY 2025,breakfast,x,1.04,,x
sb5515-2025-27-federal-grants,2025-27,grants,x,7.26,,x
sb5515-2025-27-federal-usda,2025-27,usda,x,2.5,,x
"""

TITLE_I = """id,district,allocation_revised_feb_2026,source
1,A,1000000,x
2,B,2500000,x
3,C,0,x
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
        self.write("analysis/data/title_ia_allocations_2025-26.csv", TITLE_I)
        got = {k: r["value"] for k, r in self.derive("school_revenue").items()}
        assert got == {
            "pit_share_gross_gf_2025_27": 80.0,  # 80 / 100
            "pit_share_gross_gf_2027_29": 75.0,  # 90 / 120
            "corporate_share_gross_gf_2025_27": 15.0,  # 15 / 100
            "other_share_gross_gf_2025_27": 5.0,  # 5 / 100
            "corporate_share_gross_gf_2027_29": 15.0,  # 18 / 120
            "other_share_gross_gf_2027_29": 10.0,  # 12 / 120
            "ssf_2025_27_share_general_fund": 75.0,  # 150 / 200
            "ssf_2025_27_share_lottery": 15.0,  # 30 / 200
            "ssf_2025_27_share_other_funds": 10.0,  # 20 / 200
            "ssf_gf_share_of_gf_appropriations_2025_27": 37.5,  # 150 / 400
            "title_ia_2025_26_total_m": 3.5,  # (1,000,000 + 2,500,000 + 0) / 1e6
            "idea_2025_26_total_m": 10.8,  # 10.25 + 0.5 = 10.75, rounded
            "idea_2025_26_net_districts_m": 8.3,  # 8.0 + 0.3
            "child_nutrition_fy2025_total_m": 5.2,  # 4.12 + 1.04 = 5.16, rounded
            "federal_grants_2025_27": 9.8,  # 7.26 + 2.5 = 9.76, rounded
        }, got


if __name__ == "__main__":
    unittest.main()
