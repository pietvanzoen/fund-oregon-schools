"""Expected values are worked out by hand from the fixture below, not copied from the script's output."""

import unittest

from helpers import ArchiveTest

DATA = """id,biennium,period,item,stage,amount_million,note,source
lfo-2025-27-state,2025-27,biennium,s,x,1100.0,,x
lfo-2025-27-local,2025-27,biennium,l,x,550.0,,x
lfo-2025-27-general-fund,2025-27,biennium,s,x,900.1,,x
lfo-2025-27-lottery,2025-27,biennium,s,x,100.0,,x
lfo-2025-27-other-funds,2025-27,biennium,s,x,100.0,,x
lfo-2025-27-common-school-fund,2025-27,biennium,l,x,20.5,,x
lfo-2025-27-county-school-fund,2025-27,biennium,l,x,3.1,,x
lfo-2025-27-state-timber,2025-27,biennium,l,x,6.0,,x
ode-2025-26-state,2025-27,2025-26,s,x,500.0,,x
ode-2025-26-local,2025-27,2025-26,l,x,250.0,,x
ode-2025-26-total,2025-27,2025-26,t,x,750.0,,x
ode-2026-27-state,2025-27,2026-27,s,x,550.0,,x
ode-2026-27-local,2025-27,2026-27,l,x,290.0,,x
ode-2026-27-total,2025-27,2026-27,t,x,840.0,,x
qec-2027-29-local,2027-29,biennium,l,x,600.0,,x
gb-2027-29-ssf,2027-29,biennium,s,x,1400.0,,x
"""


class DeriveFormula(ArchiveTest):
    fetch = False

    def test_values(self):
        self.write("analysis/data/formula_revenue.csv", DATA)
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
            "lfo_2025_27_state_lines": 1100.1,  # 900.1 + 100 + 100
            "lfo_2025_27_other_local": 29.6,  # 20.5 + 3.1 + 6.0
        }, got


if __name__ == "__main__":
    unittest.main()
