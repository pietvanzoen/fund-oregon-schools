"""Expected values are worked out by hand from the fake pages below, not copied from the script's output.

Two fake districts: 1001 prints its own block, then a charter block whose prior-year ADMw is the larger, then one
whose lines have students but whose printed ADMw is 0 (ODE leaves it out, as on Crook County SD's page); 1002's page
prints a charter block before the district's own block (as ODE's Spray SD 1 page does). Each block prints its special
education child count before the cap ("120 IEP Students capped at 11% of District ADMr:"); a charter's is 0, as
ODE prints it. The 2025-26 child counts come from the 2025-26 breakout (PRIOR)."""

import csv
import os
import unittest

import helpers  # puts tools/ on the path
import parse_ssf_districts as p

WEIGHTS = (1.00, 0.50, 1.00, 1.00, 1.00, 0.25, 0.25, 1.00, 1.00, -0.25)


def block(name, kind, counts, admw_cur, admw_prior, child=0):
    """One block as ODE's breakout prints it: counts is ten (2026-27, 2025-26) pairs in the report's order."""
    head = (
        "District total extended ADMw for funding calculations" if kind == "d" else "Charter ADMw for information only"
    )
    out = [f"{name}: {head}", "2026-2027", "", "2025-2026", ""]
    for n, ((cur, prior), w) in enumerate(zip(counts, WEIGHTS, strict=True)):
        if n == 3:
            out += [f"{child:g} IEP Students capped at 11% of District ADMr:", ""]
        x = f"X{w:.2f}" if w < 0 else f"X {w:.2f}"
        out += [f"{cur:,.2f} {x}", "", f"{cur * w:,.2f}", "", f"{prior:,.2f} {x}", "", f"{prior * w:,.2f}", ""]
    out += [f"2026-2027 ADMw {admw_cur:,.2f}", "", "2025-2026 ADMw", "", f"{admw_prior:,.2f}", ""]
    return "\n".join(out)


Z = (0, 0)
D1 = block(
    "One SD 1", "d", [(1000, 900), (40, 30), (2, 0), (100, 90), (5, 0), (200, 100), (4, 4), Z, Z, Z], 1178, 1031, 120
)
C1 = block("One Charter", "c", [(0, 600), Z, Z, Z, Z, (0, 40), Z, Z, Z, (0, 8)], 0, 608)
C3 = block("Left Out Charter", "c", [(0, 50), Z, Z, Z, Z, (0, 8), Z, Z, Z, Z], 0, 0)
C2 = block("Two Charter", "c", [(0, 10), Z, Z, Z, Z, Z, Z, (0, 1.5), Z, Z], 0, 11.5)
D2 = block("Two SD 2", "d", [(50, 48), (0, 0), Z, (6, 5), Z, (20, 16), Z, Z, (12.25, 12.25), Z], 73.25, 69.25, 6.5)
BREAKOUT = (
    "STATE SCHOOL FUND GRANT\nAs of 11/16/2026\n\n2026-2027\nAny County, One SD 1\n\nDistrict ID: 1001\n\n"
    f"2026-2027 Extended ADMw\n{D1}\nOne SD 1 Extended ADMw\n\n1,639.00\n\n{C1}\n{C3}\nPage 1 of 3\n\f"
    "STATE SCHOOL FUND GRANT\nAs of 11/16/2026\n\nOne SD 1 Extended ADMw\n\n1,639.00\n\nPage 2 of 3\n\f"
    "STATE SCHOOL FUND GRANT\n\n2026-2027\nOther County, Two SD 2\n\nAs of 11/16/2026\n\nDistrict ID: 1002\n\n"
    f"2026-2027 Extended ADMw\n{C2}\n{D2}\nTwo SD 2 Extended ADMw\n\n80.75\n\nPage 3 of 3\n"
)

# The 2025-26 breakout: only its child counts are read (1001's charter prints 0; 1002 is on its second page)
PRIOR = (
    "STATE SCHOOL FUND GRANT\n2025-2026\nAny County, One SD 1\n\nDistrict ID: 1001\n\n"
    "95 IEP Students capped at 11% of District ADMr:\n\n0 IEP Students capped at 11% of District ADMr:\n\f"
    "STATE SCHOOL FUND GRANT\n2025-2026\nOther County, Two SD 2\n\nDistrict ID: 1002\n\n"
    "5.25 IEP Students capped at 11% of District ADMr:\n"
)


def estimate(county, name, did, exp, target, ext, gpg, trans, tfr, local, ssf, adj="$0.00"):
    return (
        "STATE SCHOOL FUND GRANT\n2026-2027\nBased on $11,359,400,000 Budget with a 49/51 split as of 11/16/2026\n\n"
        f"{county} County, {name} - {did}\n2026-2027 Local Revenue\n\n2026-2027 Transportation Grant\n\n"
        f"Revenue Adjustments = {adj} Non-Reimburseable = N/A\n\n"
        f"2026-2027 General Purpose Grant\nMultiply the Teacher Experience Adjustment of {exp} by $25 then add $4500\n"
        f"to the result = {target}\nThen multiply {target} by the Extended ADMw {ext} and then by the funding ratio\n"
        f"2.586196751366 = {gpg}\n\n2026-2027 Total Formula Revenue\nAdd the General Purpose Grant {gpg} to the\n"
        f"Transportation Grant {trans} = {tfr}\n\n2026-2027 State School Fund Grant\nSubtract the Local Revenue {local}"
        f" from the Total Formula Revenue {tfr} = {ssf}\n"
    )


ESTIMATES = (
    "Date: 11/16/2026\nSchool District Funding Ratio:\n2.586196751\n\f"
    + estimate(
        "Any",
        "One SD 1",
        "1001",
        "1.11",
        "$4,527.75",
        "1639.0000",
        "$13,735,000.00",
        "$1,000,000.00",
        "$14,735,000.00",
        "$4,000,000.00",
        "$10,735,000.00",
    )
    + "\f"
    + estimate(
        "Other",
        "Two SD 2",
        "1002",
        "-2",
        "$4,450.00",
        "80.7500",
        "$843,000.00",
        "$0.00",
        "$843,000.00",
        "$843,000.00",
        "$0.00",
        "($57,000.00)",  # ODE caps a $0 district's local revenue at its formula revenue with a negative adjustment
    )
)


class ParseSsfDistricts(unittest.TestCase):
    def setUp(self):
        self.rows = {r["id"]: r for r in p.rows(BREAKOUT, ESTIMATES, PRIOR)}

    def test_counts_add_the_district_and_its_charter_blocks(self):
        one, two = self.rows["1001"], self.rows["1002"]
        assert one["admr_2026_27"] == "1000.00" and one["admr_2025_26"] == "1500.00"  # 900 + 600
        assert one["poverty_2025_26"] == "140.00"  # 100 + 40; the left-out charter's 8 aren't counted
        assert one["postgrad_2025_26"] == "8.00"
        assert one["sped_above_cap_2026_27"] == "5.00"
        assert two["admr_2025_26"] == "58.00"  # charter 10 printed before the district's 48
        assert two["remote_elem_2025_26"] == "1.50" and two["small_hs_2026_27"] == "12.25"

    def test_admw_totals_add_every_block(self):
        one, two = self.rows["1001"], self.rows["1002"]
        assert one["admw_2026_27"] == "1178.00" and one["admw_2025_26"] == "1639.00"  # 1031 + 608
        assert two["admw_2026_27"] == "73.25" and two["admw_2025_26"] == "80.75"  # 11.5 + 69.25

    def test_estimate_page_figures(self):
        one, two = self.rows["1001"], self.rows["1002"]
        assert (one["district"], one["county"]) == ("One SD 1", "Any")
        assert one["target_per_admw"] == "4527.75" and one["extended_admw"] == "1639.0000"
        assert one["general_purpose_grant"] == "13735000.00" and one["transportation_grant"] == "1000000.00"
        assert one["local_revenue"] == "4000000.00" and one["ssf_grant"] == "10735000.00"
        assert two["target_per_admw"] == "4450.00" and two["ssf_grant"] == "0.00"
        assert one["revenue_adjustment"] == "0.00" and two["revenue_adjustment"] == "-57000.00"

    def test_source_names_each_districts_pages(self):
        one, two = self.rows["1001"], self.rows["1002"]
        assert "ode/ssf/2026-27_ssf-estimates_2026-11-16.pdf p.2]" in one["source"]
        assert "ode/ssf/2026-27_admw-breakout_2026-11-16.pdf p.1]" in one["source"]
        assert "estimates_2026-11-16.pdf p.3]" in two["source"] and "breakout_2026-11-16.pdf p.3]" in two["source"]

    def test_a_line_with_an_unexpected_weight_fails(self):
        with self.assertRaises(ValueError):
            p.rows(BREAKOUT.replace("X 0.50", "X 0.60", 1), ESTIMATES, PRIOR)

    def test_a_district_missing_from_either_report_fails(self):
        with self.assertRaises(ValueError):
            p.rows(BREAKOUT.split("\f")[0], ESTIMATES, PRIOR)
        with self.assertRaises(ValueError):
            p.rows(BREAKOUT, ESTIMATES, PRIOR.split("\f")[0])

    def test_child_counts_before_the_cap_for_both_years(self):
        one, two = self.rows["1001"], self.rows["1002"]
        assert one["sped_child_count_2026_27"] == "120.00" and one["sped_child_count_2025_26"] == "95.00"
        assert two["sped_child_count_2026_27"] == "6.50" and two["sped_child_count_2025_26"] == "5.25"
        assert "ode/ssf/2025-26_admw-breakout_2026-05-01.pdf p.2]" in two["source"]


class RealData(unittest.TestCase):
    """The committed CSV is what the parser writes from the archived pages, and it ties to ODE's printed totals."""

    def setUp(self):
        root = os.path.dirname(helpers.TOOLS)
        with open(os.path.join(root, p.OUT), newline="", encoding="utf-8") as f:
            self.csv = list(csv.DictReader(f))
        with open(os.path.join(root, p.STATEWIDE), newline="", encoding="utf-8") as f:
            self.state = {r["id"]: float(r["value"]) for r in csv.DictReader(f)}

    def test_csv_is_current(self):
        assert self.csv == p.rows(*p.read_reports()), f"rerun python3 tools/parse_ssf_districts.py; commit {p.OUT}"

    def test_ties_to_page_one_totals(self):
        assert len(self.csv) == 197
        trans = sum(float(r["transportation_grant"]) for r in self.csv)
        assert abs(trans - self.state["transportation_total"]) < 0.01
        # What the pot leaves after every district's formula revenue funds about 5,087.5 weighted students outside
        # the district pages (#367); a parse that drops or doubles a district moves it by thousands
        formula = sum(float(r["general_purpose_grant"]) + float(r["transportation_grant"]) for r in self.csv)
        outside = (self.state["district_pot"] - formula) / self.state["funding_ratio"] / 4500
        assert 5087.4 < outside < 5087.6, outside

    def test_each_district_ties_to_its_printed_figures(self):
        for r in self.csv:
            f = {k: float(v) for k, v in r.items() if k not in ("id", "district", "county", "source")}
            for y in ("2026_27", "2025_26"):
                weighted = sum(f[f"{c}_{y}"] * w for c, w in zip(p.CATEGORIES, WEIGHTS, strict=True))
                # each printed line is rounded to the cent, so allow half a cent per line and block
                assert abs(weighted - f[f"admw_{y}"]) < 0.15, (r["district"], y)
            # ODE prints extended ADMw to 4 decimals and each block's ADMw to 2, so sums of several blocks drift
            assert abs(max(f["admw_2026_27"], f["admw_2025_26"]) - f["extended_admw"]) < 0.02, r["district"]
            gpg = f["target_per_admw"] * f["extended_admw"] * self.state["funding_ratio"]
            assert abs(gpg - f["general_purpose_grant"]) < 0.01, r["district"]
            grant = f["general_purpose_grant"] + f["transportation_grant"] - f["local_revenue"]
            assert abs(max(grant, 0) - f["ssf_grant"]) < 0.011, r["district"]

    def test_capped_counts_are_the_child_count_up_to_11_percent_of_admr(self):
        # The calculator's special education cap (#396) rests on this: each year's printed capped count is
        # min(child count, 11% of ADMr, charters included), so a capped count below the child count is 11% of ADMr.
        # Seven Harney County elementary districts have their cap figured on ADMr before the 0.9 "ADM Factor" ODE
        # folds into it [SRC:ode/ssf/2025-26_ssf-estimates-supporting-data_2025-03-01.pdf p.1-2]
        before_factor = {str(i) for i in range(2016, 2023)}
        # Crook County SD's 2025-26 cap also counts the 202.10 ADMr of the charter block ODE prints 0 ADMw for
        left_out = {("1970", "2025_26"): 202.10}
        for r in self.csv:
            for y in ("2026_27", "2025_26"):
                admr = float(r[f"admr_{y}"]) / (0.9 if r["id"] in before_factor else 1) + left_out.get((r["id"], y), 0)
                child = float(r[f"sped_child_count_{y}"])
                assert float(r[f"sped_{y}"]) == min(child, round(0.11 * admr + 1e-9, 2)), (r["district"], y)

    def test_revenue_adjustments_only_cap_zero_grant_districts(self):
        # Our reading (#395): ODE's only non-zero Revenue Adjustments bring a $0 district's local revenue down to its
        # formula revenue, so local revenue before the adjustment is what the district actually has
        capped = [r for r in self.csv if float(r["revenue_adjustment"])]
        assert len(capped) == 5
        for r in capped:
            f = {k: float(r[k]) for k in ("general_purpose_grant", "transportation_grant", "local_revenue")}
            assert float(r["revenue_adjustment"]) < 0 and float(r["ssf_grant"]) == 0, r["district"]
            assert abs(f["general_purpose_grant"] + f["transportation_grant"] - f["local_revenue"]) < 0.011


if __name__ == "__main__":
    unittest.main()
