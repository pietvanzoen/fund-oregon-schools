#!/usr/bin/env python3
"""Add or correct analysis/timeline.md's rows for upcoming meetings of the tracked committees, from OLIS.

    python3 tools/olis_calendar.py [--today YYYY-MM-DD]

Reads the Legislature's OData API for meetings from today on of the committees in COMMITTEES, and the revenue
committees' forecast meetings (REVENUE), with their agenda items, and writes a timeline row per meeting, typed
Public meeting. A meeting of COMMITTEES whose agenda isn't posted yet is listed early, ending NOT_POSTED and cited to
the meeting's API record; once the agenda is posted its row is cited to the agenda instead. Each cited agenda PDF or
meeting record is queued in sources/_queue.csv (the olis-calendar Action then fetches it). A row is key when an item's title matches KEY_RE (or BUDGET_RE,
outside the full Ways and Means committee) or its bill is in analysis/bills.csv; otherwise it ends with MINOR. Rows
this tool wrote (OWN_RE) dated today or later are replaced, or removed when the meeting is cancelled or gone, and so
are early rows from the LOOKBACK days before today, so one whose meeting passed between runs is settled. The
maintainer's call stands: a row that was key stays key, one marked minor with another reason keeps it, and a row
edited out of OWN_RE's form is left alone (no second row for its meeting). Earlier rows and rows written by hand
aren't touched. Runs weekly in the olis-calendar GitHub Action, which opens a PR (adr/20261218-1246-olis-calendar-
action.md).
"""

import argparse
import csv
import datetime
import json
import os
import re
import sys
import zoneinfo

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import ANALYSIS, QUEUE, read_queue
from fetch_sources import download

API = "https://api.oregonlegislature.gov/odata/odataservice.svc"
TIMELINE = os.path.join(ANALYSIS, "timeline.md")
BILLS = os.path.join(ANALYSIS, "bills.csv")
COMMITTEES = {
    "JWM": "Joint Committee on Ways and Means",
    "JWMED": "Ways and Means Education Subcommittee",
    "SED": "Senate Committee on Education",
    "HED": "House Committee on Education",
}
REVENUE = {"HREV": "House Committee on Revenue", "SFR": "Senate Committee on Finance and Revenue"}
NAMES = {**COMMITTEES, **REVENUE}
MINOR = "(minor: no K-12 funding item on the agenda)"
KEY_RE = re.compile(
    r"school fund|\bfunding\b|formula|Quality Education|Education Stability Fund|Rainy Day|\breserves?\b|forecast|"
    r"Department of Education",
    re.IGNORECASE,
)
# key everywhere but the full Ways and Means committee, which hears every agency's budget
BUDGET_RE = re.compile(r"\bbudget", re.IGNORECASE)
FORECAST_RE = re.compile(r"forecast", re.IGNORECASE)
SKIP_RE = re.compile(
    r"^(invited (speakers|testimony) only|note:|language access|for information about language access)", re.IGNORECASE
)
DELETED_RE = re.compile(r"^deleted:", re.IGNORECASE)
# a meeting's agenda, or before it is posted the meeting's API record; groups give "<session>/<code>_<when>"
MEETING_RE = re.compile(
    r"\[SRC:legislature/olis/(\w+)/(?:agenda|meeting)_([a-z]+_\d{4}-\d{2}-\d{2}-\d{4})\.(?:pdf|json)\]"
)
NOT_POSTED = "agenda not posted yet"
LOOKBACK = 14  # days: early rows this recent are settled even if their meeting has passed
_NAME = "(?:" + "|".join(re.escape(n) for n in NAMES.values()) + ")"
TYPE_RE = re.compile(r"(?<=^\| [\d-]{10} \| )[A-Za-z ]+(?= \| )")
TYPE = "Public meeting"  # the type of every row this tool writes (adr/20261219-0110-timeline-event-types.md)
# a row this tool wrote: "<committee>[ and <committee>] meet(s), <time>: ..." cited only to OLIS agendas or meeting records
_CITE = MEETING_RE.pattern
OWN_RE = re.compile(rf"^\| [\d-]+ \| [A-Za-z ]+ \| {_NAME}(?: and {_NAME})? meets?, .* \| {_CITE}(?: {_CITE})* \|$")
CALL_RE = re.compile(r" \(minor: [^()]+\)(?= \| )")
MONTHS = ["Jan.", "Feb.", "March", "April", "May", "June", "July", "Aug.", "Sept.", "Oct.", "Nov.", "Dec."]


def ap_time(hhmm):
    """'13:00' -> '1 p.m.', '08:30' -> '8:30 a.m.', '12:00' -> 'noon' (STYLE.md, AP style)."""
    h, m = int(hhmm[:2]), hhmm[3:5]
    if (h, m) == (12, "00"):
        return "noon"
    return f"{(h - 1) % 12 + 1}{'' if m == '00' else ':' + m} {'a.m.' if h < 12 else 'p.m.'}"


def meeting_ids(row):
    """The meetings a row cites, as '<session>/<code>_<when>', from its agenda or its meeting record."""
    return {f"{a}/{b}" for a, b in MEETING_RE.findall(row)}


def _stem(m, kind):
    when = m["MeetingDate"][:16].replace("T", "-").replace(":", "")
    return f"legislature/olis/{m['SessionKey']}/{kind}_{m['CommitteeCode'].lower()}_{when}"


def meeting_days(row):
    """The committees and days a row cites, as '<session>/<code>_<YYYY-MM-DD>': a meeting moved within its day."""
    return {i[:-5] for i in meeting_ids(row)}


def record_path(m):
    return _stem(m, "meeting") + ".json"


def record_url(m):
    """The API's record of one meeting: archived to cite a meeting whose agenda isn't posted yet."""
    filt = f"SessionKey eq '{m['SessionKey']}' and CommitteeCode eq '{m['CommitteeCode']}' and MeetingDate eq datetime'{m['MeetingDate'][:19]}'"
    return f"{API}/CommitteeMeetings?$filter={filt.replace(' ', '%20')}&$format=json"


def agenda_path(m):
    return _stem(m, "agenda") + ".pdf"


def item_text(it):
    """An agenda item as row text: its title (first line, tags stripped), or a link to its bill; None to leave out."""
    if it.get("MeetingType") == "Tag Line":
        return None
    first = re.sub(r"<[^>]+>", "", (it.get("Comments") or "").strip().split("\n")[0]).strip()
    if DELETED_RE.match(first):
        return None
    if SKIP_RE.match(first):
        first = ""
    first = re.sub(r"\s*-\s*ADDED$", "", first).replace("|", "/").replace("[", "(").replace("]", ")")
    if it.get("MeasurePrefix"):
        bill = f"{it['MeasurePrefix']} {it['MeasureNumber']}"
        url = f"https://olis.oregonlegislature.gov/liz/{it['SessionKey']}/Measures/Overview/{bill.replace(' ', '')}"
        kind = (it.get("MeetingType") or "hearing").lower()
        return f"{kind} on [{bill}]({url})" + (f" ({first})" if first else "")
    return first or None  # an item that's only boilerplate is left out


def _key(m):
    return (m["SessionKey"], m["CommitteeCode"], m["MeetingDate"][:16])


def meeting_rows(meetings, items, bills):
    """Timeline rows, in date order, for the scheduled meetings. bills: analysis/bills.csv ids ('2027R1-HB2953')."""
    by_meeting = {}
    for it in items:
        by_meeting.setdefault((it["SessionKey"], it["CommitteCode"], it["MeetingDate"][:16]), []).append(it)
    groups = {}  # the revenue committees hear the forecast together: one row per time
    rows = []
    for m in meetings:
        if m["MeetingStatus"] != "Scheduled":
            continue
        its = by_meeting.get(_key(m), [])
        if not its or not m.get("AgendaUrl"):  # no items or no PDF: the agenda isn't posted yet
            # a revenue meeting is listed only for a forecast, known from its agenda
            if m["CommitteeCode"] in COMMITTEES:
                when = m["MeetingDate"][:16]
                event = f"{NAMES[m['CommitteeCode']]} meets, {ap_time(when[11:])}: {NOT_POSTED}"
                rows.append((when, f"| {when[:10]} | {TYPE} | {event} | [SRC:{record_path(m)}] |"))
            continue
        if m["CommitteeCode"] in REVENUE:
            if not any(FORECAST_RE.search(it.get("Comments") or "") for it in its):
                continue
            groups.setdefault(("rev", m["MeetingDate"][:16]), []).append((m, its))
        else:
            groups[_key(m)] = [(m, its)]
    for group in groups.values():
        when = group[0][0]["MeetingDate"][:16]
        texts, key = [], False
        for m, its in group:
            for it in its:
                t = item_text(it)
                if t and t not in texts:
                    texts.append(t)
                    this = (
                        bool(KEY_RE.search(t))
                        or (m["CommitteeCode"] != "JWM" and bool(BUDGET_RE.search(t)))
                        or (
                            bool(it.get("MeasurePrefix"))
                            and f"{it['SessionKey']}-{it['MeasurePrefix']}{it['MeasureNumber']}" in bills
                        )
                    )
                    key = key or this
        names = " and ".join(NAMES[m["CommitteeCode"]] for m, _ in group)
        verb = "meet" if len(group) > 1 else "meets"
        event = f"{names} {verb}, {ap_time(when[11:])}: {'; '.join(texts) or 'no items listed'}"
        cites = " ".join(f"[SRC:{agenda_path(m)}]" for m, _ in group)
        rows.append((when, f"| {when[:10]} | {TYPE} | {event}{'' if key else ' ' + MINOR} | {cites} |"))
    return [r for _, r in sorted(rows)]


def queue_rows(meetings, rows, queued):
    """sources/_queue.csv rows for the agendas and meeting records rows cite that aren't queued yet.
    queued: paths already in the queue."""
    out, cited = [], "".join(rows)
    for m in meetings:
        d = m["MeetingDate"]
        when = f"{MONTHS[int(d[5:7]) - 1]} {int(d[8:10])}, {d[:4]}, {ap_time(d[11:16])}"
        name = NAMES[m["CommitteeCode"]]
        for path, url, title, kind in (
            (agenda_path(m), m.get("AgendaUrl"), f"{name} agenda, {when}", "agenda"),
            (record_path(m), record_url(m), f"{name} meeting record, {when}", "meeting record"),
        ):
            if f"[SRC:{path}]" in cited and path not in queued:
                out.append([url, path, title, d[:10], kind, ""])
                queued = queued | {path}
    return out


def day(row):
    """A timeline row's date cell: '2027-02-02', or '2026-08' for a month-only row."""
    return row[2:12].split(" ")[0]


def merge(timeline, rows, today, since=None):
    """timeline.md with the tool's rows from today on, and its early rows from since on, replaced by rows (date order
    kept; other rows untouched). A row of rows dated before today only replaces an early row of its meeting."""
    since = since or today
    lines = timeline.split("\n")
    at = [i for i, line in enumerate(lines) if re.match(r"^\| \d{4}-", line)]
    old = [lines[i] for i in at]
    mine = [r for r in old if OWN_RE.match(r) and (day(r) >= today or (NOT_POSTED in r and day(r) >= since))]
    settling = {c for r in mine if day(r) < today for c in meeting_days(r)}
    # the maintainer's call stands: a row that was key stays key, and one marked minor with their own reason keeps it;
    # a row listed before its agenda carries no call
    calls, kinds = {}, {}
    for r in mine:
        if TYPE_RE.search(r)[0] != TYPE:  # a type the maintainer set
            kinds.update(dict.fromkeys(meeting_ids(r), TYPE_RE.search(r)[0]))
        call = (CALL_RE.search(r) or [""])[0]
        # an early row's implied key call is no call; a minor reason the maintainer gave it is
        if call != " " + MINOR and not (NOT_POSTED in r and not call):
            calls.update(dict.fromkeys(meeting_ids(r), call))
    out = [r for r in old if r not in mine]
    # a row the maintainer edited out of the tool's form is theirs: no second row for its meeting
    theirs = {c for r in out if day(r) >= today for c in meeting_ids(r)}
    for r in rows:
        if theirs & meeting_ids(r) or (day(r) < today and not settling & meeting_days(r)):
            continue
        call = next((calls[c] for c in meeting_ids(r) if c in calls), None)
        if call is not None:
            r = CALL_RE.sub("", r).replace(" | [SRC:", f"{call} | [SRC:", 1)
        kind = next((kinds[c] for c in meeting_ids(r) if c in kinds), None)
        if kind:
            r = TYPE_RE.sub(kind, r, count=1)
        n = len(out)
        while n and day(out[n - 1]) > day(r):
            n -= 1
        out.insert(n, r)
    return "\n".join(lines[: at[0]] + out + lines[at[-1] + 1 :])


def odata(entity, filt):
    """Every row of an OData query, following the API's next-page links."""
    url = f"{API}/{entity}?$filter={filt.replace(' ', '%20')}&$format=json"
    out = []
    while url:
        data = json.loads(download(url)[0])
        out += data["value"]
        url = data.get("odata.nextLink")
    return out


def main():
    ap = argparse.ArgumentParser()
    salem = datetime.datetime.now(zoneinfo.ZoneInfo("America/Los_Angeles")).date().isoformat()
    ap.add_argument("--today", default=salem)
    today = ap.parse_args().today
    since = (datetime.date.fromisoformat(today) - datetime.timedelta(days=LOOKBACK)).isoformat()
    after = f"MeetingDate ge datetime'{since}T00:00:00'"
    codes = lambda field: " or ".join(f"{field} eq '{c}'" for c in NAMES)
    meetings = odata("CommitteeMeetings", f"{after} and ({codes('CommitteeCode')})")
    items = odata("CommitteeAgendaItems", f"{after} and ({codes('CommitteCode')})")  # sic: the API's spelling
    with open(BILLS, encoding="utf-8") as f:
        bills = {r["id"] for r in csv.DictReader(f)}
    rows = meeting_rows(meetings, items, bills)
    with open(TIMELINE, encoding="utf-8") as f:
        text = f.read()
    merged = merge(text, rows, today, since)
    with open(TIMELINE, "w", encoding="utf-8") as f:
        f.write(merged)
    # from the merged timeline: the merge may have rewritten a row (the maintainer's call or type)
    used = [r for r in merged.split("\n") if OWN_RE.match(r)]
    new = queue_rows(meetings, used, {r["path"].strip() for r in read_queue()})
    with open(QUEUE, "a", encoding="utf-8", newline="") as f:
        csv.writer(f, lineterminator="\n").writerows(new)
    print(f"{len(meetings)} meetings from {since}: {len(rows)} meeting rows, {len(new)} documents queued")


if __name__ == "__main__":
    main()
