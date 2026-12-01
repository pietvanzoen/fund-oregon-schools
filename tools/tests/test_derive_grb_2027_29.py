"""Expected values are worked out by hand from the fixtures below and the script's source constants
(current service level $12,558.429348M, 2025-27 adopted $11,359.442690M, QEM status quo $13,775.890564M),
not copied from the script's output."""

import unittest

from helpers import ArchiveTest

SSF = """id,biennium,stage,amount_billion,note,source
ssf-2025-27-adopted,2025-27,legislatively_adopted,11.36,x,x
ssf-2027-29-csl,2027-29,current_service_level,12.56,x,x
ssf-2027-29-grb,2027-29,governor_recommended,12.7,x,x
"""
QEM = """id,biennium,report,measure,amount_billion,note,source
qem-2027-29-status-quo,2027-29,QEM 2026,status_quo_state_funding,13.78,x,x
qem-2027-29-full,2027-29,QEM 2026,full_qem_state_funding,16.0,x,x
"""


class DeriveGrb(ArchiveTest):
    fetch = False

    def test_values(self):
        self.write("analysis/data/ssf_history.csv", SSF)
        self.write("analysis/data/qem_gap.csv", QEM)
        got = {k: r["value"] for k, r in self.derive("grb_2027_29").items()}
        assert got == {
            "grb_ssf_minus_csl": 141.6,  # 12,700 - 12,558.429348 = 141.570652
            "grb_ssf_minus_csl_pct": 1.13,  # 141.570652 / 12,558.429348 = 0.011273
            "grb_ssf_minus_2025_27": 1340.6,  # 12,700 - 11,359.442690 = 1,340.557310
            "grb_ssf_change_pct_2025_27": 11.8,  # 1,340.557310 / 11,359.442690 = 0.118012
            "qem_status_quo_minus_grb_ssf": 1075.9,  # 13,775.890564 - 12,700 = 1,075.890564
            "qem_full_minus_grb_ssf": 3.3,  # (16,000 - 12,700) / 1,000
        }, got


if __name__ == "__main__":
    unittest.main()
