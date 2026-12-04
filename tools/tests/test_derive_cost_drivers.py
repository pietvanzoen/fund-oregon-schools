"""Expected values are worked out by hand from the fixture below, not copied from the script's output."""

import unittest

from helpers import ArchiveTest

DATA = """id,period,measure,value,unit,note,source
pers_sd_side_offset_2025_27,a,x,-6.00,%,,x
pers_sd_side_offset_2027_29,b,x,-2.00,%,,x
pers_sd_net_employer_2025_27,a,x,20.00,%,,x
pers_sd_net_employer_2027_29,b,x,25.00,%,,x
pers_sd_sb849_offset_2027_29,b,x,1.50,%,,x
pers_sample_net_2025_27,a,x,24.00,%,,x
pers_sample_net_2027_29,b,x,26.50,%,,x
pers_sd_payroll_2026,c,x,4.0,$B,,x
oebb_increase_2026_27,d,x,3.4,%,,x
oebb_pepm_2013_14,e,x,1000,$,,x
pps_pension_obligation_2026_27,g,x,24.00,%,,x
pps_pers_net_t1t2_2025_27,a,x,7.00,%,,x
pps_pers_net_t1t2_2027_29,b,x,21.00,%,,x
pps_pers_net_opsrp_2025_27,a,x,4.00,%,,x
pps_pers_net_opsrp_2027_29,b,x,18.50,%,,x
pps_side_offset_03818_01,a,x,6.00,%,,x
pps_side_offset_03818_02,a,x,8.50,%,,x
pps_pension_obligation_2027_28,h,x,33.00,%,,x
oebb_pepm_2019_20,f,x,1250,$,,x
oebb_third_round_2026_27,d,x,10.4,%,,x
"""


class DeriveCostDrivers(ArchiveTest):
    fetch = False

    def test_values(self):
        self.write("analysis/data/cost_drivers.csv", DATA)
        got = {k: r["value"] for k, r in self.derive("cost_drivers").items()}
        assert got == {
            "side_offset_drop_pts": 4.0,  # -2 - (-6)
            "sample_district_rise_pts": 2.5,  # 26.5 - 24
            "net_contrib_2025_27_per_year": 0.8,  # 20% of $4.0B
            "net_contrib_2027_29_per_year": 1.0,  # 25% of $4.0B
            "net_contrib_rise_per_year": 200,  # 5% of $4.0B, in $M
            "sb849_offset_per_year": 60,  # 1.5% of $4.0B, in $M
            "pps_pers_rise_t1t2_pts": 14.0,  # 21 - 7
            "pps_pers_rise_opsrp_pts": 14.5,  # 18.5 - 4
            "pps_expiring_credits_sum_pts": 14.5,  # 6 + 8.5
            "pps_obligation_jump_2026_27_2027_28_pts": 9.0,  # 33 - 24
            "oebb_pepm_change_2013_14_2019_20_pct": 25.0,  # 1250 / 1000 - 1
            "oebb_board_reduction_pts": 7.0,  # 10.4 - 3.4
        }, got


if __name__ == "__main__":
    unittest.main()
