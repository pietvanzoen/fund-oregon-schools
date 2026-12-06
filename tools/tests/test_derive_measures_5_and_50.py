"""Expected values are worked out by hand from the fixture below, not copied from the script's output."""

import unittest

from helpers import ArchiveTest

DATA = """id,law,item,value,unit,source
lro-2026-base,new,base,100,USD,x
lro-2026-first-year,new,first,2020-21,year,x
lro-2026-rate,new,rate,10,%,x
hb4117-first-distributions,new,law first,2020-21,year,x
lro-2018-old-base,old,base,50,USD,x
lro-2018-old-first-year,old,first,2015-16,year,x
lro-2018-old-rate,old,rate,10,%,x
lro-2018-old-2017-18,old,2017-18,66.55,USD,x
"""

GRANTS = """id,year,item,district_id,value,unit,source
grant-2023-24-a,2023-24,A,1,30,USD,x
grant-2023-24-b,2023-24,B,2,70,USD,x
total-2023-24,2023-24,total,,100,USD,x
ssf-deduction-2025-26,2025-26,deduction,,40,USD,x
ssf-deduction-2026-27,2026-27,deduction,,25,USD,x
ssf-appropriation-2025-26,2025-26,appropriation,,8000,USD,x
lpro-funding-2025-27,2025-27,funding,,60,USD,x
"""


class DeriveMeasures5And50(ArchiveTest):
    fetch = False

    def test_values(self):
        # old: 50 x 1.1^3 (2015-16, 2016-17, 2017-18) = 66.55
        # first raise 2020-21: 2025-26 = 100 x 1.1^6 = 177.1561; 2026-27 = 100 x 1.1^7 = 194.87171
        # first raise 2021-22 (the year after the law's first year): 2025-26 = 100 x 1.1^5 = 161.051; 2026-27 = 177.1561
        self.write("analysis/data/local_option_limit.csv", DATA)
        self.write("analysis/data/local_option_equalization_grants.csv", GRANTS)
        got = {k: r["value"] for k, r in self.derive("measures_5_and_50").items()}
        self.assertEqual(got["old_limit_2017_18_check"], 66.55)
        self.assertEqual(got["local_option_limit_2025_26_first_raise_2020_21"], 177.16)
        self.assertEqual(got["local_option_limit_2026_27_first_raise_2020_21"], 194.87)
        self.assertEqual(got["local_option_limit_2025_26_first_raise_2021_22"], 161.05)
        self.assertEqual(got["local_option_limit_2026_27_first_raise_2021_22"], 177.16)
        # grant: 40 + 25 = 65; 40 / 8000 x 100 = 0.5%
        self.assertEqual(got["loeg_ssf_deductions_2025_27"], 65)
        self.assertEqual(got["loeg_share_of_appropriation_2025_26"], 0.5)

    def test_grant_rows_must_match_printed_total(self):
        self.write("analysis/data/local_option_limit.csv", DATA)
        self.write("analysis/data/local_option_equalization_grants.csv", GRANTS.replace(",70,", ",71,"))
        with self.assertRaises(AssertionError):
            self.derive("measures_5_and_50")


if __name__ == "__main__":
    unittest.main()
