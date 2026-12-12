"""Expected values are worked out by hand from the fake files below, not copied from the script's output.

Three fake ODE districts: 1001 is in the unified file, 1002 in the elementary file, and 1003 has an NCES row but no
Census boundary under its NCES ID (as Malheur County SD 51 has none) and no NCES locale."""

import csv
import io
import os
import struct
import unittest

import helpers  # puts tools/ on the path
import parse_district_ids as p


def dbf(fields, records):
    """A minimal dBASE III table, the format of a TIGER/Line shapefile's .dbf."""
    head = struct.pack(
        "<BBBBIHH20x", 3, 125, 1, 1, len(records), 32 + 32 * len(fields) + 1, 1 + sum(n for _, n in fields)
    )
    desc = b"".join(struct.pack("<11sc4xB15x", name.encode(), b"C", n) for name, n in fields)
    body = b"".join(b" " + b"".join(r[k].encode().ljust(n) for k, n in fields) for r in records)
    return head + desc + b"\r" + body + b"\x1a"


FIELDS = [("GEOID", 7), ("NAME", 30), ("LOGRADE", 2), ("HIGRADE", 2), ("ALAND", 14)]
UNSD = dbf(
    FIELDS, [{"GEOID": "4100100", "NAME": "One School District 1", "LOGRADE": "KG", "HIGRADE": "12", "ALAND": "1000"}]
)
ELSD = dbf(
    FIELDS, [{"GEOID": "4100200", "NAME": "Two School District 2", "LOGRADE": "KG", "HIGRADE": "08", "ALAND": "250"}]
)
SCSD = dbf(FIELDS, [])
CCD = (
    "ST,LEA_NAME,ST_LEAID,LEAID\n"
    "OR,One SD 1,OR-00000000001001,4100100\n"
    "OR,Two SD 2,OR-00000000001002,4100200\n"
    "OR,Three SD 3,OR-00000000001003,4100300\n"
    "OR,Some ESD,OR-00000000001900,4100900\n"
    "ID,Other State SD,ID-1001,1600100\n"
)
DISTRICTS = [
    {"id": "1001", "district": "One SD 1", "source": "[SRC:ode/ssf/x.pdf p.2] [SRC:ode/ssf/y.pdf p.1]"},
    {"id": "1002", "district": "Two SD 2", "source": "[SRC:ode/ssf/x.pdf p.3] [SRC:ode/ssf/y.pdf p.2]"},
    {"id": "1003", "district": "Three SD 3", "source": "[SRC:ode/ssf/x.pdf p.4] [SRC:ode/ssf/y.pdf p.3]"},
]
TIGER = {"unified": UNSD, "elementary": ELSD, "secondary": SCSD}
EDGE = dbf([("LEAID", 7), ("LOCALE", 2)], [{"LEAID": "4100100", "LOCALE": "13"}, {"LEAID": "4100200", "LOCALE": "43"}])


class ParseDistrictIds(unittest.TestCase):
    def setUp(self):
        self.rows = {r["id"]: r for r in p.rows(DISTRICTS, CCD, TIGER, EDGE)}

    def test_reads_a_dbf(self):
        assert p.dbf(ELSD) == [
            {"GEOID": "4100200", "NAME": "Two School District 2", "LOGRADE": "KG", "HIGRADE": "08", "ALAND": "250"}
        ]

    def test_ode_id_matches_the_state_id_nces_prints(self):
        assert list(self.rows) == ["1001", "1002", "1003"]  # the ESD and the other state's row are left out
        assert self.rows["1001"]["nces_leaid"] == "4100100" and self.rows["1001"]["ccd_name"] == "One SD 1"
        assert self.rows["1003"]["nces_leaid"] == "4100300"

    def test_nces_locale_by_nces_id(self):
        assert [self.rows[i]["nces_locale"] for i in ("1001", "1002", "1003")] == ["13", "43", ""]

    def test_census_boundary_by_nces_id_and_layer(self):
        one, two, three = self.rows["1001"], self.rows["1002"], self.rows["1003"]
        assert (one["census_geoid"], one["tiger_layer"], one["tiger_grades"]) == ("4100100", "unified", "KG-12")
        assert (two["census_geoid"], two["tiger_layer"], two["tiger_name"]) == (
            "4100200",
            "elementary",
            "Two School District 2",
        )
        assert three["census_geoid"] == three["tiger_layer"] == three["tiger_name"] == ""
        assert one["tiger_land_m2"] == "1000" and two["tiger_land_m2"] == "250" and three["tiger_land_m2"] == ""

    def test_source_cites_the_ode_page_and_the_files_used(self):
        one, three = self.rows["1001"], self.rows["1003"]
        assert one["source"] == f"[SRC:ode/ssf/x.pdf p.2] [SRC:{p.CCD}] [SRC:{p.EDGE}] [SRC:{p.TIGER['unified']}]"
        assert three["source"] == f"[SRC:ode/ssf/x.pdf p.4] [SRC:{p.CCD}]"

    def test_a_district_nces_doesnt_list_fails(self):
        with self.assertRaises(ValueError):
            p.rows(DISTRICTS, CCD.replace("OR-00000000001002", "OR-00000000009999"), TIGER, EDGE)


class RealData(unittest.TestCase):
    """The committed CSV is what the parser writes from the archived files."""

    def test_committed_csv_is_current(self):
        root = os.path.dirname(helpers.TOOLS)
        with open(os.path.join(root, p.OUT), newline="", encoding="utf-8") as f:
            committed = f.read()
        out = io.StringIO()
        p.write(out, p.rows(*p.read_archive()))
        assert committed == out.getvalue()
        assert len(list(csv.DictReader(io.StringIO(committed)))) == 197


if __name__ == "__main__":
    unittest.main()
