#!/usr/bin/env python3
"""Write analysis/data/ssf_districts_2026-27.csv, one row per school district, from the text of ODE's archived
Nov. 16, 2026 State School Fund estimate pages and ADMw breakout. The formula calculator page reads it (#358).

Counts and ADMw add the district's own block and the charter blocks ODE prints with it, because ODE's extended ADMw
counts both (the larger of the two years' totals). A block-year whose printed ADMw is 0 adds nothing: ODE leaves it out
(Crook County SD's charter lists 2025-26 students but prints 0 ADMw).

Local revenue is the capped figure ODE prints; revenue_adjustment is the Revenue Adjustments line in it, which is
non-zero only where ODE caps a $0-grant district's local revenue at its formula revenue (#395).

The special education child counts are the number each block prints before "IEP Students capped at 11%", summed
over the district's blocks (a charter's is always 0). It is that block's own year, so the 2025-26 count comes from
the 2025-26 breakout (#396)."""

import csv
import os
import re

from common import ROOT

ESTIMATES = "ode/ssf/2026-27_ssf-estimates_2026-11-16.pdf"
BREAKOUT = "ode/ssf/2026-27_admw-breakout_2026-11-16.pdf"
PRIOR = "ode/ssf/2025-26_admw-breakout_2026-05-01.pdf"
OUT = "analysis/data/ssf_districts_2026-27.csv"
STATEWIDE = "analysis/data/ssf_statewide_2026-27.csv"
# The breakout's ten lines per block, in its order, with the weight it prints for each
CATEGORIES = (
    "admr",
    "el",
    "pregnant_parenting",
    "sped",
    "sped_above_cap",
    "poverty",
    "foster_nd",
    "remote_elem",
    "small_hs",
    "postgrad",
)
WEIGHTS = ("1.00", "0.50", "1.00", "1.00", "1.00", "0.25", "0.25", "1.00", "1.00", "-0.25")
YEARS = ("2026_27", "2025_26")
COLUMNS = (
    ["id", "district", "county"]
    + [f"{c}_{y}" for c in CATEGORIES for y in YEARS]
    + [f"sped_child_count_{y}" for y in YEARS]
    + ["admw_2026_27", "admw_2025_26", "extended_admw", "target_per_admw", "general_purpose_grant"]
    + ["transportation_grant", "local_revenue", "revenue_adjustment", "ssf_grant", "source"]
)
BLOCK = re.compile(r": (?:District total extended ADMw for funding calculations|Charter ADMw for information only)")
LINE = re.compile(r"(-?[\d,]+\.\d+) X ?(-?\d+\.\d+)")
TOTAL = re.compile(r"(\d{4})-\d{4} ADMw\s+(-?[\d,]+\.\d+)")
NUM = r"\(?-?\$?[\d,]+\.?\d*\)?"
CHILD = re.compile(r"([\d,]+(?:\.\d+)?) IEP Students capped")


def num(s):
    v = float(s.strip("()").replace("$", "").replace(",", ""))
    return -v if s.startswith("(") else v


def breakout(text):
    """{id: (page, {column: total})} from the ADMw breakout's text."""
    out = {}
    parts = re.split(r"District ID: (\d+)", text)
    for i in range(1, len(parts), 2):
        did, chunk = parts[i], parts[i + 1]
        page = "".join(parts[:i]).count("\f") + 1
        starts = [m.start() for m in BLOCK.finditer(chunk)]
        if not starts:
            raise ValueError(f"district {did}: no ADMw blocks")
        sums = dict.fromkeys([f"{c}_{y}" for c in CATEGORIES for y in YEARS] + ["admw_2026_27", "admw_2025_26"], 0.0)
        for a, z in zip(starts, starts[1:] + [len(chunk)], strict=True):
            lines, totals = LINE.findall(chunk[a:z]), TOTAL.findall(chunk[a:z])
            if len(lines) != 20 or sorted(y for y, _ in totals) != ["2025", "2026"]:
                raise ValueError(f"district {did}: a block has {len(lines)} lines and {len(totals)} ADMw totals")
            for year, total in totals:
                y = "2026_27" if year == "2026" else "2025_26"
                if not num(total):
                    continue  # ODE prints 0 ADMw for a block it leaves out of a year, whatever its lines hold
                sums[f"admw_{y}"] += num(total)
                for n, (count, weight) in enumerate(lines[YEARS.index(y) :: 2]):
                    if weight != WEIGHTS[n]:
                        raise ValueError(f"district {did}: {CATEGORIES[n]} weight {weight}, expected {WEIGHTS[n]}")
                    sums[f"{CATEGORIES[n]}_{y}"] += num(count)
        out[did] = (page, sums)
    return out


def child_counts(text):
    """{id: (page, child count)} from an ADMw breakout's text: every block's count before the cap, added."""
    parts = re.split(r"District ID: (\d+)", text)
    return {
        parts[i]: ("".join(parts[:i]).count("\f") + 1, sum(num(c) for c in CHILD.findall(parts[i + 1])))
        for i in range(1, len(parts), 2)
    }


def estimates(text):
    """{id: (page, {column: value})} from the district pages of the SSF estimates."""
    out = {}
    for page, raw in enumerate(text.split("\f"), 1):
        t = re.sub(r"\s+", " ", raw)
        head = re.search(r"as of [\d/]+ (.+?) County, (.+?) - (\d+) \d{4}-\d{4} Local Revenue", t)
        if not head:
            continue
        m = [
            re.search(p, t)
            for p in (
                rf"add \$4500 to the result = ({NUM})",
                rf"by the Extended ADMw ([\d.]+) and then by the funding ratio [\d.]+ = ({NUM})",
                rf"to the Transportation Grant ({NUM}) =",
                rf"Subtract the Local Revenue ({NUM}) from the Total Formula Revenue {NUM} = ({NUM})",
                rf"Revenue Adjustments = ({NUM})",
            )
        ]
        if not all(m):
            raise ValueError(f"{ESTIMATES} p.{page}: a formula line is missing")
        out[head.group(3)] = (
            page,
            {
                "district": head.group(2),
                "county": head.group(1),
                "extended_admw": m[1].group(1),
                "target_per_admw": f"{num(m[0].group(1)):.2f}",
                "general_purpose_grant": f"{num(m[1].group(2)):.2f}",
                "transportation_grant": f"{num(m[2].group(1)):.2f}",
                "local_revenue": f"{num(m[3].group(1)):.2f}",
                "revenue_adjustment": f"{num(m[4].group(1)):.2f}",
                "ssf_grant": f"{num(m[3].group(2)):.2f}",
            },
        )
    return out


def rows(breakout_text, estimates_text, prior_text):
    b, e = breakout(breakout_text), estimates(estimates_text)
    cur, prior = child_counts(breakout_text), child_counts(prior_text)
    if not b.keys() == e.keys() == prior.keys():
        every = b.keys() | e.keys() | prior.keys()
        raise ValueError(f"districts missing from a report: {sorted(every - (b.keys() & e.keys() & prior.keys()))}")
    out = []
    for did in sorted(e, key=lambda d: (e[d][1]["county"], e[d][1]["district"])):
        (bp, sums), (ep, est) = b[did], e[did]
        out.append(
            {
                "id": did,
                **{k: v for k, v in est.items() if k in ("district", "county")},
                **{k: f"{v:.2f}" for k, v in sums.items()},
                "sped_child_count_2026_27": f"{cur[did][1]:.2f}",
                "sped_child_count_2025_26": f"{prior[did][1]:.2f}",
                **{k: v for k, v in est.items() if k not in ("district", "county")},
                "source": f"[SRC:{ESTIMATES} p.{ep}] [SRC:{BREAKOUT} p.{bp}] [SRC:{PRIOR} p.{prior[did][0]}]",
            }
        )
    return [{c: r[c] for c in COLUMNS} for r in out]


def read_reports():
    return tuple(
        open(os.path.join(ROOT, "sources", f"{p}.txt"), encoding="utf-8").read() for p in (BREAKOUT, ESTIMATES, PRIOR)
    )


if __name__ == "__main__":
    with open(os.path.join(ROOT, OUT), "w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, COLUMNS, lineterminator="\n")
        w.writeheader()
        w.writerows(rows(*read_reports()))
    print(f"wrote {OUT}")
