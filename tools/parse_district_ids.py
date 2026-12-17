#!/usr/bin/env python3
# pattern: core + shell
"""Write analysis/data/district_ids.csv: for each district on ODE's Nov. 16, 2026 State School Fund pages, its NCES
district ID and its Census TIGER/Line 2026 boundary, so a map (#385) can join boundaries to ODE's district pages.

ODE's district ID is the state's own ID that NCES prints as ST_LEAID ("OR-" and the ID padded with zeros). The
Census GEOID is matched to the NCES LEAID as the same seven digits. `nces_locale` is NCES's 2-digit locale code for the
district (11-13 city, 21-23 suburb, 31-33 town, 41-43 rural), from NCES EDGE's 2024-25 district geocode file, which
assigns it from the enrollment-weighted locales of the district's schools. Reads the archived zips as fetched.

What the match found (2026-27 pages, CCD 2024-25 preliminary, TIGER 2026): all 197 districts are in NCES by ODE's
ID, and 196 have a Census boundary under their LEAID. The exception is Malheur County SD 51 (ODE 2112, LEAID 4100042);
the Census unified file has "McDermitt School District 51" under GEOID 4107880, which no archived source ties to it
(#408). Ten districts are in the Census elementary or secondary files, not the unified one: the eight Harney County
K-8 districts, Harney County Union High SD 1J and Juntura SD 12 (KG-12 in the elementary file). Some Census names
differ from ODE's (Lakeview School District 7 for Lake County SD 7, Gresham-Barlow School District 1J for 10J)."""

import csv
import io
import os
import struct
import zipfile

from common import ROOT, SOURCES

DISTRICTS = "analysis/data/ssf_districts_2026-27.csv"
OUT = "analysis/data/district_ids.csv"
CCD = "reference/nces/2024-25_ccd-nonfiscal-preliminary.zip"
CCD_LEA = "ccd_lea_029_2425_w_0a_051425.csv"
EDGE = "reference/nces/2024-25_edge-geocode-public-lea.zip"
EDGE_DBF = "Shapefiles_LEA/EDGE_GEOCODE_PUBLICLEA_2425.dbf"
TIGER = {
    t: f"reference/census/tiger/tl_2026_41_{s}.zip"
    for t, s in (("unified", "unsd"), ("elementary", "elsd"), ("secondary", "scsd"))
}
COLUMNS = [
    "id",
    "district",
    "nces_leaid",
    "ccd_name",
    "nces_locale",
    "census_geoid",
    "tiger_layer",
    "tiger_name",
    "tiger_grades",
    "tiger_land_m2",
    "source",
]


def dbf(data):
    """Records of a dBASE III table (a shapefile's .dbf) as dicts of stripped text."""
    n, header, size = struct.unpack("<IHH", data[4:12])
    fields, o = [], 32
    while data[o] != 0x0D:
        fields.append((data[o : o + 11].split(b"\0")[0].decode(), data[o + 16]))
        o += 32
    out = []
    for i in range(n):
        rec, at, row = data[header + i * size : header + (i + 1) * size], 1, {}
        for name, width in fields:
            row[name] = rec[at : at + width].decode("utf-8").strip()
            at += width
        out.append(row)
    return out


def rows(districts, ccd_text, tiger, edge):
    """districts: ODE rows (id, district, source); ccd_text: the NCES LEA file; tiger: {layer: .dbf bytes};
    edge: the NCES EDGE district geocode .dbf bytes."""
    ccd = {
        str(int(r["ST_LEAID"].removeprefix("OR-"))): r for r in csv.DictReader(io.StringIO(ccd_text)) if r["ST"] == "OR"
    }
    locales = {r["LEAID"]: r["LOCALE"] for r in dbf(edge)}
    shapes = {r["GEOID"]: (layer, r) for layer, data in tiger.items() for r in dbf(data)}
    out = []
    for d in districts:
        if d["id"] not in ccd:
            raise ValueError(f"ODE district {d['id']} {d['district']} has no NCES row")
        lea = ccd[d["id"]]
        layer, shape = shapes.get(lea["LEAID"], ("", None))
        locale = locales.get(lea["LEAID"], "")
        cites = [d["source"].split("] ")[0] + "]", f"[SRC:{CCD}]"]
        cites += ([f"[SRC:{EDGE}]"] if locale else []) + ([f"[SRC:{TIGER[layer]}]"] if shape else [])
        out.append(
            {
                "id": d["id"],
                "district": d["district"],
                "nces_leaid": lea["LEAID"],
                "ccd_name": lea["LEA_NAME"],
                "nces_locale": locale,
                "census_geoid": shape["GEOID"] if shape else "",
                "tiger_layer": layer,
                "tiger_name": shape["NAME"] if shape else "",
                "tiger_grades": f"{shape['LOGRADE']}-{shape['HIGRADE']}" if shape else "",
                "tiger_land_m2": shape["ALAND"] if shape else "",
                "source": " ".join(cites),
            }
        )
    return out


def read_archive():
    with open(os.path.join(ROOT, DISTRICTS), newline="", encoding="utf-8") as f:
        districts = list(csv.DictReader(f))
    with zipfile.ZipFile(os.path.join(SOURCES, CCD)) as z:
        ccd_text = z.read(CCD_LEA).decode("latin-1")  # NCES writes the CSV in Windows-1252/Latin-1, not UTF-8
    tiger = {}
    for layer, path in TIGER.items():
        with zipfile.ZipFile(os.path.join(SOURCES, path)) as z:
            tiger[layer] = z.read(os.path.basename(path).replace(".zip", ".dbf"))
    with zipfile.ZipFile(os.path.join(SOURCES, EDGE)) as z:
        edge = z.read(EDGE_DBF)
    return districts, ccd_text, tiger, edge


def write(f, out):
    w = csv.DictWriter(f, fieldnames=COLUMNS, lineterminator="\n")
    w.writeheader()
    w.writerows(out)


if __name__ == "__main__":
    with open(os.path.join(ROOT, OUT), "w", newline="", encoding="utf-8") as f:
        write(f, rows(*read_archive()))
