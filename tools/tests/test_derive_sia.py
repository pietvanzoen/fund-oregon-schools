"""Expected values are worked out by hand from the fixture below, not copied from the script's output."""

import unittest

from helpers import ArchiveTest

DATA = """school_year,allocated,spent,health_safety,well_rounded,reduced_class_size,instructional_time,community_engagement,administration,uncategorized,source
2020-21,100000000,90000000,30000000,20000000,10000000,,,,,x
2021-22,200000000,200000000,50000000,50000000,50000000,10000000,20000000,5000000,,x
2024-25,300000000,250000000,100000000,75000000,60000000,20000000,10000000,5000000,1000000,x
"""


class DeriveSia(ArchiveTest):
    fetch = False

    def test_values(self):
        self.write("analysis/data/sia_spending.csv", DATA)
        got = {k: r["value"] for k, r in self.derive("sia").items()}
        assert got == {
            "spent_total_2020_25": 0.54,  # (90 + 200 + 250) million
            "allocated_total_2020_25": 0.6,  # (100 + 200 + 300) million
            "spent_growth_2021_22_to_2024_25": 25.0,  # 250 / 200 - 1
            "big3_share_2024_25": 94.0,  # (100 + 75 + 60) / 250
            "health_safety_growth_2021_22_to_2024_25": 100.0,  # 100 / 50 - 1
            "well_rounded_growth_2021_22_to_2024_25": 50.0,  # 75 / 50 - 1
            "reduced_class_size_growth_2021_22_to_2024_25": 20.0,  # 60 / 50 - 1
            # 2020-21 gives the smaller categories only as a range: no row
            "other_categories_2021_22": 35000000,  # 10 + 20 + 5 million, no uncategorized
            "other_categories_2024_25": 36000000,  # 20 + 10 + 5 + 1 million
        }, got


if __name__ == "__main__":
    unittest.main()
