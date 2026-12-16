#!/usr/bin/env python3
"""Write analysis/derived/el_and_poverty_weights.csv: our sums, shares and estimates for
topics/el-and-poverty-weights.md.

Three groups of rows:
- how much of ODE's Nov. 16, 2026 estimate of 2026-27 follows the English learner and poverty weights;
- the extra per-pupil amount each weight gives a district, beside the American Institutes for Research (AIR) 2025
  cost model's extra cost for the same share of English learners;
- SB 401 (2025, as introduced): the poverty weight at 0.5 instead of 0.25, foster care and neglected and delinquent
  students left at 0.25, run through the 2026-27 estimate at the same total. The steps are the ones the site's formula
  calculator uses (site-11ty/src/assets/ssf-formula.js), written out here in Python; at today's weights they give back
  every district's printed grant (checked below)."""

import csv
import os

from common import ROOT

DATA = "data/ssf_districts_2026-27.csv"
STATE = "data/ssf_statewide_2026-27.csv"
OUT = os.path.join(ROOT, "analysis", "derived", "el_and_poverty_weights.csv")

# Extra weights in law [SRC:legislature/ors/ors327.html]
W_EL, W_POV = 0.5, 0.25
# Statewide Target per ADMw Grant [SRC:legislature/ors/ors327.html]
TARGET = 4500
# SB 401 (2025) as introduced: 0.5 times the students in poverty families; foster care and neglected and delinquent
# students stay at 0.25 [SRC:legislature/bills/2025R1_SB401_introduced.pdf p.2]
SB401_POV = 0.5
# AIR's raw English learner cost weight, model calibrated to the statewide average + 1 standard deviation outcome
# target, the one AIR recommends [SRC:legislature/lpro/2025-01_air_cost-of-adequacy.pdf p.34]; the effective weight
# is the raw weight raised to the district's EL share [SRC:legislature/lpro/2025-01_air_cost-of-adequacy.pdf p.34]
AIR_EL = 1.682
EL_SHARES = (0.10, 0.25, 0.45)
NAMED = {"Reynolds SD 7": "reynolds", "Portland SD 1J": "portland", "Salem-Keizer SD 24J": "salem_keizer"}

rows = list(csv.DictReader(open(os.path.join(ROOT, "analysis", DATA), newline="", encoding="utf-8")))
state = {
    r["id"]: float(r["value"])
    for r in csv.DictReader(open(os.path.join(ROOT, "analysis", STATE), newline="", encoding="utf-8"))
}
f = lambda r, k: float(r[k])
total = lambda k: sum(f(r, k) for r in rows)
out = []


def add(id_, value, unit, kind, label, method, inputs, assumptions=""):
    out.append((id_, value, unit, kind, label, method, inputs, assumptions))


# --- How much follows each weight, 2026-27 ---------------------------------------------------------------------
admr, admw = total("admr_2026_27"), total("admw_2026_27")
el, pov, fnd = total("el_2026_27"), total("poverty_2026_27"), total("foster_nd_2026_27")
ratio = state["funding_ratio"]
IN_Y = f"{DATA}: admr_2026_27, admw_2026_27, el_2026_27, poverty_2026_27"
add(
    "el_students",
    round(el),
    "students",
    "derived",
    "English learners in the 2026-27 count, all districts",
    "sum of el_2026_27",
    f"{DATA}: el_2026_27",
)
add(
    "poverty_students",
    round(pov),
    "students",
    "derived",
    "Students counted in poverty families in the 2026-27 count, all districts",
    "sum of poverty_2026_27",
    f"{DATA}: poverty_2026_27",
)
add(
    "poverty_share_admr",
    round(100 * pov / admr, 1),
    "%",
    "derived",
    "Students counted in poverty as a share of ADMr, all districts, 2026-27",
    "poverty / ADMr",
    f"{DATA}: poverty_2026_27, admr_2026_27",
)
add(
    "el_share_admr",
    round(100 * el / admr, 1),
    "%",
    "derived",
    "English learners as a share of ADMr, all districts, 2026-27",
    "EL / ADMr",
    f"{DATA}: el_2026_27, admr_2026_27",
)
add(
    "el_share_admw",
    round(100 * W_EL * el / admw, 1),
    "%",
    "derived",
    "Share of all districts' 2026-27 ADMw that the English learner weight adds",
    "0.5 x EL / ADMw",
    IN_Y,
)
add(
    "poverty_share_admw",
    round(100 * W_POV * pov / admw, 1),
    "%",
    "derived",
    "Share of all districts' 2026-27 ADMw that the poverty weight adds (poverty families only)",
    "0.25 x poverty / ADMw",
    IN_Y,
)
# dollars: each district's extra weighted students x its target per ADMw x ODE's funding ratio
el_usd = sum(W_EL * f(r, "el_2026_27") * f(r, "target_per_admw") for r in rows) * ratio
pov_usd = sum(W_POV * f(r, "poverty_2026_27") * f(r, "target_per_admw") for r in rows) * ratio
IN_USD = f"{DATA}: el_2026_27, poverty_2026_27, target_per_admw; {STATE}: funding_ratio"
NOTE_USD = (
    "counts the 2026-27 students only; a district paid on its 2025-26 ADMw (the larger year) is paid on that "
    "year's counts instead, so this is a rough size, not ODE's figure"
)
add(
    "el_gpg_m",
    round(el_usd / 1e6),
    "$M",
    "est",
    "General Purpose Grant money that follows the English learner weight, 2026-27 (state and local)",
    "sum of 0.5 x EL x target per ADMw, x funding ratio",
    IN_USD,
    NOTE_USD,
)
add(
    "poverty_gpg_m",
    round(pov_usd / 1e6),
    "$M",
    "est",
    "General Purpose Grant money that follows the poverty weight (poverty families only), 2026-27 (state and local)",
    "sum of 0.25 x poverty x target per ADMw, x funding ratio",
    IN_USD,
    NOTE_USD,
)
add(
    "per_weighted_student",
    round(TARGET * ratio),
    "$",
    "derived",
    "Formula amount per weighted student at the statewide target, 2026-27",
    "$4,500 x funding ratio",
    f"{STATE}: funding_ratio; ORS 327.013 target $4,500",
)
add(
    "el_extra_per_student",
    round(W_EL * TARGET * ratio),
    "$",
    "derived",
    "Extra formula amount per English learner at the statewide target, 2026-27",
    "0.5 x $4,500 x funding ratio",
    f"{STATE}: funding_ratio; ORS 327.013 target $4,500",
)
add(
    "poverty_extra_per_student",
    round(W_POV * TARGET * ratio),
    "$",
    "derived",
    "Extra formula amount per student counted in poverty at the statewide target, 2026-27",
    "0.25 x $4,500 x funding ratio",
    f"{STATE}: funding_ratio; ORS 327.013 target $4,500",
)

# Largest poverty uplift among districts with 1,000 or more students
big = [r for r in rows if f(r, "admr_2026_27") >= 1000]
top = max(big, key=lambda r: f(r, "poverty_2026_27") / f(r, "admr_2026_27"))
add(
    "poverty_uplift_max",
    round(100 * W_POV * f(top, "poverty_2026_27") / f(top, "admr_2026_27"), 1),
    "%",
    "derived",
    f"Largest addition the poverty weight makes to a district's weighted count, districts with 1,000+ students, "
    f"2026-27 ({top['district']})",
    "0.25 x poverty / ADMr",
    f"{DATA}: poverty_2026_27, admr_2026_27",
    "measured against ADMr, before the district's other weights",
)
add(
    "poverty_uplift_statewide",
    round(100 * W_POV * pov / admr, 1),
    "%",
    "derived",
    "Addition the poverty weight makes to all districts' weighted count together, 2026-27",
    "0.25 x poverty / ADMr",
    f"{DATA}: poverty_2026_27, admr_2026_27",
    "measured against ADMr, before other weights",
)

# --- English learner weight beside AIR's cost model ------------------------------------------------------------
for s in EL_SHARES:
    k = round(100 * s)
    add(
        f"el_formula_uplift_{k}",
        round(100 * W_EL * s, 1),
        "%",
        "derived",
        f"Extra per-pupil formula amount from the English learner weight, district with {k}% English learners",
        "0.5 x share",
        "ORS 327.013 weight (0.5)",
        "compared with a district like it with no English learners and no other weights, at the same funding ratio; "
        "with other weights the formula's addition is a smaller share of the district's amount, while AIR's "
        "multiplies",
    )
    add(
        f"el_air_uplift_{k}",
        round(100 * (AIR_EL**s - 1), 1),
        "%",
        "est",
        f"Extra per-pupil cost AIR's model gives a district with {k}% English learners",
        "raw weight ^ share - 1",
        "AIR cost-of-adequacy Exhibit 21: EL raw weight 1.682 (+1 SD target)",
        "AIR's model, calibrated to the outcome target AIR recommends; compared with a district like it with no "
        "English learners; AIR's EL measure is ODE's English learner count, which may differ from ESL program "
        "enrollment the formula counts",
    )


# --- SB 401: poverty weight 0.5, same total ---------------------------------------------------------------------
def ext_admw(r, extra):
    """Extended ADMw with `extra` more weight per student in poverty families: ODE's printed figure plus the change
    in the larger of the two years (ODE's figure also holds charter blocks)."""
    cur = f(r, "admw_2026_27") + extra * f(r, "poverty_2026_27")
    prior = f(r, "admw_2025_26") + extra * f(r, "poverty_2025_26")
    return f(r, "extended_admw") + max(cur, prior) - max(f(r, "admw_2026_27"), f(r, "admw_2025_26"))


for_gpg_base = state["district_pot"] - total("transportation_grant")


def run(extra):
    for_gpg = for_gpg_base
    outside = for_gpg / ratio - sum(f(r, "target_per_admw") * f(r, "extended_admw") for r in rows)  # #367
    ext = [ext_admw(r, extra) for r in rows]
    new_ratio = for_gpg / (sum(f(r, "target_per_admw") * e for r, e in zip(rows, ext)) + outside)
    grants = []
    for r, e in zip(rows, ext):
        local = f(r, "local_revenue") - f(r, "revenue_adjustment")
        grants.append(max(0.0, f(r, "target_per_admw") * e * new_ratio + f(r, "transportation_grant") - local))
    return new_ratio, ext, grants


base_ratio, base_ext, base = run(0.0)
assert abs(base_ratio - ratio) < 1e-9
assert all(abs(g - f(r, "ssf_grant")) < 1 for r, g in zip(rows, base)), "formula no longer matches ODE's grants"
new_ratio, new_ext, new = run(SB401_POV - W_POV)
chg = [n - f(r, "ssf_grant") for r, n in zip(rows, new)]
IN_SIM = f"{DATA}: all columns; {STATE}: district_pot, funding_ratio; SB 401 poverty weight 0.5"
NOTE_SIM = (
    "ODE's Nov. 16, 2026 estimate of 2026-27 with only the poverty-family weight changed: same total formula "
    "revenue, same student counts and local revenue; students ODE funds outside the district pages keep their "
    "count; a change counts if it is $1 or more; ESD and charter shares are not followed"
)
up = [c for c in chg if c >= 1]
down = [c for c in chg if c <= -1]
add(
    "sb401_districts_up",
    len(up),
    "districts",
    "est",
    "Districts whose 2026-27 grant would rise under SB 401",
    "count of changes of $1 or more",
    IN_SIM,
    NOTE_SIM,
)
add(
    "sb401_districts_down",
    len(down),
    "districts",
    "est",
    "Districts whose 2026-27 grant would fall under SB 401",
    "count of changes of -$1 or less",
    IN_SIM,
    NOTE_SIM,
)
add(
    "sb401_gain_m",
    round(sum(up) / 1e6, 1),
    "$M",
    "est",
    "Total added to the grants of districts that gain under SB 401, 2026-27",
    "sum of the gains",
    IN_SIM,
    NOTE_SIM,
)
add(
    "sb401_loss_m",
    round(-sum(down) / 1e6, 1),
    "$M",
    "est",
    "Total taken from the grants of districts that lose under SB 401, 2026-27 (the cost of holding them harmless)",
    "sum of the losses",
    IN_SIM,
    NOTE_SIM,
)
outside = for_gpg_base / ratio - sum(f(r, "target_per_admw") * f(r, "extended_admw") for r in rows)
add(
    "sb401_outside_m",
    round(outside * (ratio - new_ratio) / 1e6, 1),
    "$M",
    "est",
    "Formula money released by students ODE funds outside the district pages under SB 401, 2026-27",
    "outside weighted amount x (old ratio - new ratio)",
    IN_SIM,
    NOTE_SIM + "; outside amount as in issue #367",
)
add(
    "sb401_floor_m",
    round(
        (
            sum(f(r, "target_per_admw") * (e1 * new_ratio - e0 * ratio) for r, e0, e1 in zip(rows, base_ext, new_ext))
            - sum(n - b for n, b in zip(new, base))
        )
        / 1e6,
        1,
    ),
    "$M",
    "est",
    "Net rise in formula amounts under SB 401 that districts with a $0 grant don't receive, because local revenue "
    "already covers them, 2026-27",
    "sum of formula changes - sum of grant changes",
    IN_SIM,
    NOTE_SIM + "; gains = losses + sb401_outside_m - this figure",
)
add(
    "sb401_per_weighted_student",
    round(TARGET * new_ratio),
    "$",
    "est",
    "Formula amount per weighted student at the statewide target under SB 401, 2026-27",
    "$4,500 x new funding ratio",
    IN_SIM,
    NOTE_SIM,
)
add(
    "sb401_poverty_extra_per_student",
    round(SB401_POV * TARGET * new_ratio),
    "$",
    "est",
    "Extra formula amount per student counted in poverty at the statewide target under SB 401, 2026-27",
    "0.5 x $4,500 x new funding ratio",
    IN_SIM,
    NOTE_SIM,
)
# Added money instead: what the extra weighted students would cost at today's funding ratio
added_usd = sum(f(r, "target_per_admw") * (n - b) for r, n, b in zip(rows, new_ext, base_ext)) * ratio
add(
    "sb401_added_cost_m",
    round(added_usd / 1e6),
    "$M",
    "est",
    "Added state money SB 401's extra weight would need in 2026-27 at today's funding ratio, at most",
    "sum of target per ADMw x added extended ADMw, x funding ratio",
    IN_SIM,
    NOTE_SIM + "; local revenue is fixed, so added formula revenue is state money, except in $0-grant districts "
    "whose local taxes already cover the increase (counted here, so this is an upper bound)",
)
order = sorted(range(len(rows)), key=lambda i: chg[i])
for tag, i in (("top_gain", order[-1]), ("top_loss", order[0])):
    r = rows[i]
    add(
        f"sb401_{tag}_m",
        round(abs(chg[i]) / 1e6, 2),
        "$M",
        "est",
        f"Largest {'gain' if tag == 'top_gain' else 'loss'} under SB 401, 2026-27 grant: {r['district']}",
        "|new grant - ODE's grant|",
        IN_SIM,
        NOTE_SIM,
    )
for r, c in zip(rows, chg):
    if r["district"] in NAMED:
        k = NAMED[r["district"]]
        way = "gain" if c >= 0 else "loss"
        add(
            f"sb401_{k}_{way}_m",
            round(abs(c) / 1e6, 2),
            "$M",
            "est",
            f"{r['district']}'s 2026-27 grant {way} under SB 401",
            "|new grant - ODE's grant|",
            IN_SIM,
            NOTE_SIM,
        )
        add(
            f"sb401_{k}_{way}_per_admw",
            round(abs(c) / f(r, "extended_admw")),
            "$",
            "est",
            f"{r['district']}'s 2026-27 grant {way} under SB 401, per weighted student",
            "|change| / ODE's extended ADMw",
            IN_SIM,
            NOTE_SIM,
        )
        add(
            f"{k}_poverty_share_admr",
            round(100 * f(r, "poverty_2026_27") / f(r, "admr_2026_27"), 1),
            "%",
            "derived",
            f"{r['district']}: students counted in poverty as a share of ADMr, 2026-27",
            "poverty / ADMr",
            f"{DATA}: poverty_2026_27, admr_2026_27",
        )
# Break-even: the statewide poverty share above which a district gains (ignoring other weights and teacher experience)
add(
    "sb401_break_even_share",
    round(100 * pov / admr, 1),
    "%",
    "est",
    "Rough break-even under SB 401: districts whose poverty share of ADMr is above about this gain, below it lose",
    "statewide poverty / ADMr",
    f"{DATA}: poverty_2026_27, admr_2026_27",
    "rough guide only: a district's other weights, teacher experience, the two-year rule and $0 grants move it",
)

with open(OUT, "w", newline="", encoding="utf-8") as fh:
    w = csv.writer(fh, lineterminator="\n")
    w.writerow(["id", "value", "unit", "kind", "label", "method", "inputs", "assumptions"])
    w.writerows(out)
