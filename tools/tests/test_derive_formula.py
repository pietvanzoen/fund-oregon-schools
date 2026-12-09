"""Expected values are worked out by hand from the fixture below, not copied from the script's output."""

import unittest

from helpers import ArchiveTest

DATA = """id,biennium,period,item,stage,amount_million,note,source
lfo-2025-27-state,2025-27,biennium,s,x,1100.0,,x
lfo-2025-27-local,2025-27,biennium,l,x,550.0,,x
lfo-2025-27-general-fund,2025-27,biennium,s,x,900.1,,x
lfo-2025-27-lottery,2025-27,biennium,s,x,100.0,,x
lfo-2025-27-other-funds,2025-27,biennium,s,x,100.0,,x
lfo-2025-27-total,2025-27,biennium,t,x,2000.0,,x
lfo-2025-27-fund-for-student-success,2025-27,biennium,s,x,90.0,,x
lfo-2025-27-marijuana-taxes,2025-27,biennium,s,x,9.2,,x
lfo-2025-27-timber-revenues,2025-27,biennium,s,x,1.2,,x
lfo-2025-27-property-taxes,2025-27,biennium,l,x,500.0,,x
lfo-2025-27-common-school-fund,2025-27,biennium,l,x,30.0,,x
lfo-2025-27-county-school-fund,2025-27,biennium,l,x,6.0,,x
lfo-2025-27-state-timber,2025-27,biennium,l,x,15.0,,x
ode-2025-26-state,2025-27,2025-26,s,x,500.0,,x
ode-2025-26-local,2025-27,2025-26,l,x,250.0,,x
ode-2025-26-total,2025-27,2025-26,t,x,750.0,,x
ode-2026-27-state,2025-27,2026-27,s,x,550.0,,x
ode-2026-27-local,2025-27,2026-27,l,x,290.0,,x
ode-2026-27-total,2025-27,2026-27,t,x,840.0,,x
qec-2027-29-local,2027-29,biennium,l,x,600.0,,x
gb-2027-29-ssf,2027-29,biennium,s,x,1400.0,,x
"""
EXAMPLE = """id,district,school_year,item,value,weight,weighted,unit,source
experience-adjustment,d,y,i,-2.5,,,years,x
experience-rate,d,y,i,25,,,$,x
local-revenue,d,y,i,1000.50,,,$,x
property-taxes,d,y,i,900.25,,,$,x
base,d,y,i,4500,,,$,x
funding-ratio,d,y,i,2.5,,,,x
"""
STATEWIDE = """id,estimate,school_year,item,value,unit,source
2025-11-17-district-formula-revenue,2025-11-17,y,i,50000000,$,x
2025-11-17-admw,2025-11-17,y,i,30,ADMw,x
2025-11-17-ycep-jdep-rate,2025-11-17,y,i,1000000,$,x
2026-05-01-district-formula-revenue,2026-05-01,y,i,100000000,$,x
2026-05-01-admw,2026-05-01,y,i,140,ADMw,x
2026-05-01-ycep-jdep-rate,2026-05-01,y,i,1000000,$,x
2026-11-16-district-formula-revenue,2026-11-16,y,i,200000000,$,x
2026-11-16-admw,2026-11-16,y,i,250,ADMw,x
2026-11-16-ycep-jdep-rate,2026-11-16,y,i,2000000,$,x
"""
PAGES = """estimate,school_year,district_id,district,extended_admw,formula_revenue,source
2025-11-17,y,1,a,10,20000000,x
2025-11-17,y,2,b,10.1,20000000,x
2026-05-01,y,1,a,50,40000000,x
2026-05-01,y,2,b,55,55000000,x
2026-11-16,y,1,a,100,90000000,x
2026-11-16,y,2,b,100.5,70000000,x
"""
JJ = """list,program,site,adm,source
report-2025-26,JDEP,a,4,x
report-2025-26,JDEP,b,6,x
report-2025-26,YCEP,c,5,x
allocations-2026-27,JDEP,a,8,x
allocations-2026-27,YCEP,c,6,x
"""


class DeriveFormula(ArchiveTest):
    fetch = False

    def test_values(self):
        self.write("analysis/data/formula_revenue.csv", DATA)
        self.write("analysis/data/formula_example.csv", EXAMPLE)
        self.write("analysis/data/ssf_estimate_statewide.csv", STATEWIDE)
        self.write("analysis/data/ssf_estimate_district_pages.csv", PAGES)
        self.write("analysis/data/juvenile_justice_education_adm.csv", JJ)
        got = {k: r["value"] for k, r in self.derive("formula").items()}
        assert got == {
            "ode_2025_27_state_bn": 1.05,  # (500 + 550) / 1000
            "ode_2025_27_local_bn": 0.54,  # (250 + 290) / 1000
            "ode_2025_27_total_bn": 1.59,  # (750 + 840) / 1000
            "ode_2025_27_state_share": 66.0,  # 1050 / 1590 = 66.04%
            "ssf_2025_27_outside_formula": 50.0,  # 1100 - 1050
            "lfo_minus_ode_2025_27_local": 10.0,  # 550 - 540
            "gb_2027_29_total_est_bn": 2.0,  # (1400 + 600) / 1000
            "gb_2027_29_state_share_est": 70.0,  # 1400 / 2000
            "local_2027_29_vs_2025_27": 50.0,  # 600 - 550
            "lfo_2025_27_state_lines": 1100.5,  # 900.1 + 100 + 90 + 9.2 + 1.2
            "molalla_2026_27_experience_dollars": -62.5,  # -2.5 x 25
            "molalla_2026_27_other_local": 100.25,  # 1000.50 - 900.25
            "base_times_ratio_2026_27": 11250.0,  # 4500 x 2.5
            # shares of the 2000.0 total
            "lfo_2025_27_share_state": 55.0,  # 1100 / 2000
            "lfo_2025_27_share_local": 27.5,  # 550 / 2000
            "lfo_2025_27_share_general_fund": 45.0,  # 900.1 / 2000 = 45.005%
            "lfo_2025_27_share_lottery": 5.0,  # 100 / 2000
            "lfo_2025_27_share_fund_for_student_success": 4.5,  # 90 / 2000
            "lfo_2025_27_share_marijuana_taxes": 0.5,  # 9.2 / 2000 = 0.46%
            "lfo_2025_27_share_timber_revenues": 0.1,  # 1.2 / 2000 = 0.06%
            "lfo_2025_27_share_property_taxes": 25.0,  # 500 / 2000
            "lfo_2025_27_share_common_school_fund": 1.5,  # 30 / 2000
            "lfo_2025_27_share_county_school_fund": 0.3,  # 6 / 2000
            "lfo_2025_27_share_state_timber": 0.8,  # 15 / 2000 = 0.75%
            # p.1 of each estimate against its district pages
            "pages_admw_2025_11_17": 20.1,  # 10 + 10.1
            "gap_dollars_2025_11_17": 10.0,  # (50M - 40M) / 1M
            "gap_admw_2025_11_17": 9.9,  # 30 - 20.1
            "gap_admw_at_rate_2025_11_17": 10.0,  # 10M / 1M per ADMw
            "gap_share_2026_11_16": 20.0,  # 40M / 200M
            "gap_admw_nov_2026_vs_nov_2025": 5.0,  # 49.5 / 9.9
            "pages_admw_2026_05_01": 105.0,  # 50 + 55
            "gap_dollars_2026_05_01": 5.0,  # (100M - 95M) / 1M
            "gap_admw_2026_05_01": 35.0,  # 140 - 105
            "gap_admw_at_rate_2026_05_01": 5.0,  # 5M / 1M per ADMw
            "pages_admw_2026_11_16": 200.5,  # 100 + 100.5
            "gap_dollars_2026_11_16": 40.0,  # (200M - 160M) / 1M
            "gap_admw_2026_11_16": 49.5,  # 250 - 200.5
            "gap_admw_at_rate_2026_11_16": 20.0,  # 40M / 2M per ADMw
            "jj_admw_2025_26": 25.0,  # (4 + 6) x 1.5 + 5 x 2.0
            "jj_admw_alloc_2026_27": 24.0,  # 8 x 1.5 + 6 x 2.0
            "gap_rest_admw_2025_26_spring": 10.0,  # 35 - 25
            "gap_rest_admw_2026_27": 25.5,  # 49.5 - 24
            "gap_rest_dollars_2026_27": 51.0,  # 25.5 x 2M / 1M
        }, got


if __name__ == "__main__":
    unittest.main()
