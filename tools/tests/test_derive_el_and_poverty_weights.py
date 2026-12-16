"""Expected values are worked out by hand from the two-district fixture below, not copied from the script's output.

District A ("Reynolds SD 7"): ADMr 1,000, 200 English learners, 400 in poverty; ADMw 1,200 this year
(1,000 + 0.5 x 200 + 0.25 x 400), 1,100 last year. District B ("Portland SD 1J"): 1,000 students, no weights.
Target $4,500, funding ratio 2, no transportation or local revenue, so the pot is 4,500 x 2 x 2,200 = $19.8M."""

import unittest

from helpers import ArchiveTest

COLS = (
    "id,district,county,admr_2026_27,admr_2025_26,el_2026_27,el_2025_26,pregnant_parenting_2026_27,"
    "pregnant_parenting_2025_26,sped_2026_27,sped_2025_26,sped_above_cap_2026_27,sped_above_cap_2025_26,"
    "poverty_2026_27,poverty_2025_26,foster_nd_2026_27,foster_nd_2025_26,remote_elem_2026_27,remote_elem_2025_26,"
    "small_hs_2026_27,small_hs_2025_26,postgrad_2026_27,postgrad_2025_26,admw_2026_27,admw_2025_26,extended_admw,"
    "target_per_admw,general_purpose_grant,transportation_grant,local_revenue,revenue_adjustment,ssf_grant,source\n"
)
DATA = (
    COLS + "1,Reynolds SD 7,M,1000,900,200,200,0,0,0,0,0,0,400,400,0,0,0,0,0,0,0,0,1200,1100,1200,4500,10800000,"
    "0,0,0,10800000,x\n"
    "2,Portland SD 1J,M,1000,1000,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1000,1000,1000,4500,9000000,0,0,0,9000000,x\n"
)
STATE = "id,value,label,source\ndistrict_pot,19800000,p,x\nfunding_ratio,2,r,x\n"


class DeriveElAndPovertyWeights(ArchiveTest):
    fetch = False

    def test_values(self):
        self.write("analysis/data/ssf_districts_2026-27.csv", DATA)
        self.write("analysis/data/ssf_statewide_2026-27.csv", STATE)
        got = {k: r["value"] for k, r in self.derive("el_and_poverty_weights").items()}
        assert got == {
            "el_students": 200.0,
            "poverty_students": 400.0,
            "poverty_share_admr": 20.0,  # 400 / 2,000
            "el_share_admr": 10.0,  # 200 / 2,000
            "el_share_admw": 4.5,  # 100 / 2,200 = 4.55%
            "poverty_share_admw": 4.5,  # 100 / 2,200
            "el_gpg_m": 1.0,  # 0.5 x 200 x 4,500 x 2 = $0.9M
            "poverty_gpg_m": 1.0,  # 0.25 x 400 x 4,500 x 2 = $0.9M
            "per_weighted_student": 9000.0,  # 4,500 x 2
            "el_extra_per_student": 4500.0,
            "poverty_extra_per_student": 2250.0,
            "poverty_uplift_max": 10.0,  # A: 0.25 x 400 / 1,000
            "poverty_uplift_statewide": 5.0,  # 0.25 x 400 / 2,000
            "el_formula_uplift_10": 5.0,
            "el_air_uplift_10": 5.3,  # 1.682^0.10 = e^(0.10 x 0.52) = 1.0534
            "el_formula_uplift_25": 12.5,
            "el_air_uplift_25": 13.9,  # e^(0.25 x 0.52) = 1.1388
            "el_formula_uplift_45": 22.5,
            "el_air_uplift_45": 26.4,  # e^(0.45 x 0.52) = 1.2636
            # SB 401: A's two years become 1,300 and 1,200, so extended ADMw 1,300; ratio 19.8M / (4,500 x 2,300)
            # = 1.913043; A's grant 4,500 x 1,300 x 1.913043 = 11,191,304; B's 8,608,696
            "sb401_districts_up": 1.0,
            "sb401_districts_down": 1.0,
            "sb401_gain_m": 0.4,  # 391,304
            "sb401_loss_m": 0.4,
            "sb401_outside_m": 0.0,  # no students outside the district pages: 19.8M / 2 = 4,500 x 2,200
            "sb401_floor_m": 0.0,  # both grants are above $0
            "sb401_per_weighted_student": 8609.0,  # 4,500 x 1.913043
            "sb401_poverty_extra_per_student": 4304.0,  # 0.5 x 8,608.7
            "sb401_added_cost_m": 1.0,  # 4,500 x 100 x 2 = $0.9M
            "sb401_top_gain_m": 0.39,
            "sb401_top_loss_m": 0.39,
            "sb401_reynolds_gain_m": 0.39,
            "sb401_reynolds_gain_per_admw": 326.0,  # 391,304 / 1,200
            "reynolds_poverty_share_admr": 40.0,
            "sb401_portland_loss_m": 0.39,
            "sb401_portland_loss_per_admw": 391.0,  # 391,304 / 1,000
            "portland_poverty_share_admr": 0.0,
            "sb401_break_even_share": 20.0,
        }, got

    def test_local_revenue_and_zero_floor(self):
        """A: 400 in poverty, ADMw 1,100 both years, $0.1M transportation, $2M local revenue. B: no weights, $1M
        local. C ("Lake Oswego SD 7J"): no weights, $20M local, so a $0 grant. Ratio 2; pot 4,500 x 2 x 3,100 + 0.1M
        = $28.0M. Today: A 9.9M + 0.1M - 2M = $8.0M, B 9M - 1M = $8.0M, C $0.
        SB 401: A's ADMw 1,200; ratio 27.9M / (4,500 x 3,200) = 1.9375. A 10,462,500 + 0.1M - 2M = 8,562,500 (+562,500);
        B 8,718,750 - 1M = 7,718,750 (-281,250); C's formula falls 281,250 but its grant stays $0."""
        cols = COLS.rstrip("\n").split(",")

        def row(id_, name, pov, admw, trans, local, grant):
            v = dict.fromkeys(cols, "0")
            v.update(id=id_, district=name, county="M", admr_2026_27="1000", admr_2025_26="1000", source="x")
            v.update(poverty_2026_27=pov, poverty_2025_26=pov, admw_2026_27=admw, admw_2025_26=admw)
            v.update(extended_admw=admw, target_per_admw="4500", transportation_grant=trans, local_revenue=local)
            v.update(ssf_grant=grant)
            return ",".join(v[c] for c in cols) + "\n"

        data = (
            COLS
            + row("1", "Reynolds SD 7", "400", "1100", "100000", "2000000", "8000000")
            + row("2", "Portland SD 1J", "0", "1000", "0", "1000000", "8000000")
            + row("3", "Lake Oswego SD 7J", "0", "1000", "0", "20000000", "0")
        )
        self.write("analysis/data/ssf_districts_2026-27.csv", data)
        self.write(
            "analysis/data/ssf_statewide_2026-27.csv",
            "id,value,label,source\ndistrict_pot,28000000,p,x\nfunding_ratio,2,r,x\n",
        )
        got = {k: r["value"] for k, r in self.derive("el_and_poverty_weights").items()}
        want = {
            "sb401_districts_up": 1.0,  # A
            "sb401_districts_down": 1.0,  # B; C stays at $0
            "sb401_gain_m": 0.6,  # 562,500
            "sb401_loss_m": 0.3,  # 281,250
            "sb401_outside_m": 0.0,
            "sb401_floor_m": -0.3,  # formula changes net 0, grant changes net +281,250
        }
        assert {k: got[k] for k in want} == want, got


if __name__ == "__main__":
    unittest.main()
