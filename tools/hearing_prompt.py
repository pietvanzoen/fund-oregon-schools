#!/usr/bin/env python3
# pattern: core + shell
"""Spelling hints for a hearing's machine transcript: the names of people likely to speak, and terms it gets wrong.

    python3 tools/hearing_prompt.py legislature/video/2026-12-01_house-education.mp3

Finds the hearing's Meeting Materials link (.../liz/{session}/Committees/{code}/{yyyy-mm-dd-hh-mm}/MeetingMaterials)
in the recording's queue row, then asks the Legislature's OData API for the committee's name and members, the
speakers listed on the agenda, the meeting documents' submitters and the committee staff, in that order. The
transcribe Action passes the result to faster-whisper as `hotwords`, which goes into the prompt of every 30-second
window; the model keeps only the first ~223 tokens, so the people most likely to speak come first. Prints nothing
for a recording with no Meeting Materials link (not a hearing).
"""

import json
import os
import re
import sys
import urllib.parse

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import read_queue

API = "https://api.oregonlegislature.gov/odata/odataservice.svc/"
MEETING_RE = re.compile(r"/liz/(\w+)/Committees/(\w+)/(\d{4}-\d\d-\d\d)-(\d\d)-(\d\d)/MeetingMaterials")
# Terms the Dec. 1, 2026 House Education transcript got wrong without hints (LPRO came out as "ELPRO").
TERMS = ("LPRO", "ODE", "State School Fund", "Student Investment Account", "Quality Education Model")
PREFIX = {"Rep": "Representative", "Sen": "Senator"}
NAME_RE = re.compile(r"(Dr\. )?[A-Z][\w'.-]+( [A-Z][\w'.-]+){1,3}")


def meeting_of(rel):
    """(session, committee code, 'YYYY-MM-DDTHH:MM:00') from the recording's queue row, or None."""
    for row in read_queue():
        if row["path"] == rel:
            m = MEETING_RE.search(row["url"] + " " + row.get("notes", ""))
            if m:
                return m[1], m[2], f"{m[3]}T{m[4]}:{m[5]}:00"
    return None


def _odata(entity, filt, get, extra=""):
    url = f"{API}{entity}?$filter={urllib.parse.quote(filt)}&$format=json{extra}"
    return get(url)["value"]


def speakers(comments):
    """Names from an agenda item's Comments: one speaker per tab-indented line, 'Name, title, organization'."""
    lines = re.sub(r"<[^>]+>", "", comments or "").splitlines()
    names = [ln.split(",")[0].strip() for ln in lines if ln.startswith((" \t", "\t"))]
    return [n for n in names if NAME_RE.fullmatch(n)]


def hints(session, code, when, get):
    """The hint text for one meeting. get(url) returns the parsed JSON."""
    same = f"SessionKey eq '{session}' and CommitteeCode eq '{code}'"
    meeting = f"SessionKey eq '{session}' and MeetingDate eq datetime'{when}'"
    out = []
    for c in _odata("Committees", same, get):
        out.append(f"{c['CommitteeType']} {c['CommitteeName']}".replace(" On ", " on "))
    members = _odata("CommitteeMembers", same, get, "&$expand=Legislator")
    for m in sorted(members, key=lambda m: (m["Title"] == "Member", m["Title"] != "Chair")):
        leg = m["Legislator"]
        title = m["Title"] if m["Title"] != "Member" else PREFIX.get(m["LegislatorCode"].split()[0], "")
        out.append(f"{title} {leg['FirstName']} {leg['LastName']}".strip())
    out += TERMS
    for item in _odata("CommitteeAgendaItems", meeting + f" and CommitteCode eq '{code}'", get):  # sic: CommitteCode
        out += speakers(item["Comments"])
    for doc in _odata("CommitteeMeetingDocuments", meeting + f" and CommitteeCode eq '{code}'", get):
        who = (doc["Submitter"] or "").split(",")[0].strip()
        if who and who != code and who.lower() != "staff":
            out.append(who)
    out += [f"{s['FirstName']} {s['LastName']}" for s in _odata("CommitteeStaffMembers", same, get)]
    seen = set()
    return ", ".join(x for x in out if not (x in seen or seen.add(x)))


def for_recording(rel, get=None):
    """Hint text for a recording in sources/, or '' if its queue row names no hearing."""
    meeting = meeting_of(rel)
    if not meeting:
        return ""
    if get is None:
        from fetch_sources import download

        get = lambda url: json.loads(download(url)[0])
    return hints(*meeting, get)


if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    print(for_recording(sys.argv[1]))
