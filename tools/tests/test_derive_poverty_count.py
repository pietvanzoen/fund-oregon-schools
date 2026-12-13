"""Expected values are worked out by hand from the fixture below, not copied from the script's output.

Six districts. A-E have a 2026 identified student percentage (ISP); C has none for 2024; F has neither. D is
Mitchell SD 55 (on Salem-Keizer's list), with 1,000 of its 1,500 resident students in a virtual charter, so its own
count is 500. B is Salem-Keizer SD 24J, one of the ten districts on ODE's direct-certification slide. Per-ADMw constants: 0.25 x 10,518 = 2,629.5 per student in poverty."""

import unittest

from helpers import ArchiveTest

SSF = """id,district,admr_2025_26,poverty_2025_26,admw_2025_26
1,A SD,1000,50,1200
2,Salem-Keizer SD 24J,2000,100,2500
3,C SD,500,10,600
4,Mitchell SD 55,1500,20,1700
5,E SD,400,40,500
6,F SD,100,5,130
"""
ISP = """id,district,cep_lea_id,cep_lea_name,isp_2024,isp_2026,source
1,A SD,x,x,0.25,0.2,x
2,Salem-Keizer SD 24J,x,x,0.3,0.4,x
3,C SD,x,x,,0.6,x
4,Mitchell SD 55,x,x,0.5,0.5,x
5,E SD,x,x,0.4,0.3,x
"""
IDS = """id,district,nces_locale
1,A SD,11
2,Salem-Keizer SD 24J,21
3,C SD,41
4,Mitchell SD 55,43
5,E SD,32
6,F SD,42
"""
VC = """institution_id,virtual_charter,sponsor_district,admr_2025_26
9,V,Mitchell SD 55,1000
"""


class DerivePovertyCount(ArchiveTest):
    fetch = False

    def setUp(self):
        super().setUp()
        self.write("analysis/data/ssf_districts_2026-27.csv", SSF)
        self.write("analysis/data/cep_isp.csv", ISP)
        self.write("analysis/data/district_ids.csv", IDS)
        self.write("analysis/data/virtual_charters_2025-26.csv", VC)
        self.got = {k: r["value"] for k, r in self.derive("poverty_count").items()}

    def test_values(self):
        # 2026: own counts A 1,000, B 2,000, C 500, D 500, E 400 = 4,400 of 5,500; formula 50+100+10+20+40 = 220;
        # direct-cert estimate 200+800+300+250+120 = 1,670; gap 1,450. 2024 (no C): own 3,900; formula 210;
        # estimate 250+600+250+160 = 1,260; gap 1,050.
        expected = {
            "sk_cost_check": 299.8,
            "districts_2026": 5,
            "own_admr_2026": 4400,
            "coverage_2026": 80,
            "formula_count_2026": 220,
            "dc_estimate_2026": 1670,
            "gap_2026": 1450,
            "cost_gap_2026": 3.8,
            "districts_2024": 4,
            "own_admr_2024": 3900,
            "formula_count_2024": 210,
            "dc_estimate_2024": 1260,
            "gap_2024": 1050,
            "cost_gap_2024": 2.8,
            # quintiles by 2026 ISP: A .2, E .3, B .4, D .5, C .6, one district each
            "coverage_2024": 70.9,  # 3,900 / 5,500, one decimal
            "isp_q1": 20,
            "isp_q2": 30,
            "isp_q3": 40,
            "isp_q4": 50,
            "cost_gap_2026_vs_poverty_2024_25": 0.02,  # 1,450 x 0.25 x 10,518 = 3,812,775; / 167,751,582 = 0.0227
            "isp_q5": 60,
            "points_gap_q1": 15,  # (200 - 50) / 1,000
            "points_gap_q2": 20,  # (120 - 40) / 400
            "points_gap_q3": 35,  # (800 - 100) / 2,000
            "points_gap_q4": 46,  # (250 - 20) / 500
            "points_gap_q5": 58,  # (300 - 10) / 500
            "sk_top10_virtual_sponsors": 1,
            "isp_over_dc_min": -1,  # B is Salem-Keizer: 0.40 against ODE's 0.41
            "isp_over_dc_max": -1,
            "reshuffle_gainers": 2,  # B and C; A, D and E lose share (worked out in test_reshuffle); F isn't compared
            "reshuffle_losers": 3,
        }
        for k, v in expected.items():
            self.assertAlmostEqual(self.got[k], v, places=3, msg=k)

    def test_shares(self):
        expected = {
            "recognized_2026": 220 / 1670,
            "recognized_2024": 210 / 1260,
            "recognized_q1": 0.25,
            "recognized_q2": 40 / 120,
            "recognized_q3": 0.125,
            "recognized_q4": 0.08,
            "recognized_q5": 10 / 300,
            "recognized_city": 0.25,
            "recognized_suburb": 0.125,
            "recognized_town": 40 / 120,
            "recognized_rural": 30 / 550,
            "sk_top10_virtual_admr_share": 1000 / 1500,
        }
        for k, v in expected.items():  # percentages, rounded to one decimal
            self.assertAlmostEqual(self.got[k], 100 * v, delta=0.05, msg=k)

    def test_reshuffle(self):
        # ADMw 6,630 -> 6,992.5 (+0.25 x gap per district). B: 2,500/6,630 = .3771 -> 2,675/6,992.5 = .3826 (gains);
        # A: .1810 -> 1,237.5/6,992.5 = .1770 (loses). Gainers plus losers cover the five compared districts.
        self.assertEqual(self.got["reshuffle_gainers"] + self.got["reshuffle_losers"], 5)


if __name__ == "__main__":
    unittest.main()
