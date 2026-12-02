"""Expected values are worked out by hand from the fixture below, not copied from the script's output."""

import unittest

from helpers import ArchiveTest

DATA = """id,metric,rate_2024_25,target_2029_30,report_card_2024_25,rate_2025_26,note,source
a,Metric A,60.0,70.0,,,,x
b,Metric B,28.9,52.0,29,30,,x
"""


class DeriveSb141(ArchiveTest):
    fetch = False

    def test_values(self):
        self.write("analysis/data/sb141_targets.csv", DATA)
        got = {k: r["value"] for k, r in self.derive("sb141").items()}
        assert got == {
            "a_yearly_gain_needed": 2.0,  # (70 - 60) / 5
            "b_yearly_gain_needed": 4.6,  # (52.0 - 28.9) / 5 = 4.62
        }, got


if __name__ == "__main__":
    unittest.main()
