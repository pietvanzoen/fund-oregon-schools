#!/usr/bin/env python3
"""Find new school-funding items on watched feeds and archived documents whose text changed; write a digest.

    python3 tools/watch_sources.py --out digest.md

Feeds are listed in watch/feeds.csv (kind `rss`; `links`: every <a> whose href contains `match`; `hearings`: the
Legislature's OData CommitteeMeetings query, one item per held meeting; or `measures`: its OData Measures query, one
item per filed bill). A feed item is new if its URL isn't in
watch/seen.txt or already queued; a press release goes in the digest only if its title or description matches a
keyword (a bill: its catch line or relating-to clause), a hearing always does (the feed's query picks the committees),
with its MP3 link looked up once through the Legislature's video player API (Invintus getDetailed).
Changed documents come from sources/_versions_log.csv (the fetch-sources weekly refresh); a change whose extracted
text is identical (markup only) is skipped. Every item looked at is added to watch/seen.txt. No file is written when
nothing is new. Runs in the watch-sources GitHub Action; triage of the digest is a separate step (RUNBOOK).
"""

import argparse
import csv
import datetime
import difflib
import html.parser
import json
import os
import re
import sys
import urllib.parse
import xml.etree.ElementTree as ET
import zoneinfo

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import ROOT, manifest_by_path, read_queue, text_path
from fetch_sources import VERSIONS_LOG, _describe, download

FEEDS = os.path.join(ROOT, "watch", "feeds.csv")
SEEN = os.path.join(ROOT, "watch", "seen.txt")
KEYWORDS = (
    "school",
    "education",
    "student",
    "teacher",
    "State School Fund",
    "Education Stability Fund",
    "reserve",
    "Rainy Day",
    "forecast",
    "budget",
    "PERS",
    "public employee retirement",  # bills say "Relating to public employee retirement"
    "QEM",
    "kicker",
)
# longest first, so "Education Stability Fund" wins over "education"
KEYWORD_RE = re.compile(
    r"\b(" + "|".join(re.escape(k) for k in sorted(KEYWORDS, key=len, reverse=True)) + r")s?\b", re.IGNORECASE
)


def keywords(text):
    """Distinct keywords in text, lowercased, in order of first match."""
    return list(dict.fromkeys(m.lower() for m in KEYWORD_RE.findall(text)))


def rss_items(data):
    """(title, url, description) per <item>."""
    out = []
    for item in ET.fromstring(data).iter("item"):
        title, link = (item.findtext("title") or "").strip(), (item.findtext("link") or "").strip()
        if link:
            out.append((title, link, (item.findtext("description") or "").strip()))
    return out


class _Links(html.parser.HTMLParser):
    def __init__(self, base, match):
        super().__init__()
        self.base, self.match, self.out, self.open, self.text = base, match, {}, None, []

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag == "a" and self.match in (a.get("href") or ""):
            self.open, self.text = urllib.parse.urljoin(self.base, a["href"]), []
            if self.open not in self.out or not self.out[self.open]:
                self.out[self.open] = (a.get("title") or "").strip()

    def handle_data(self, data):
        if self.open:
            self.text.append(data)

    def handle_endtag(self, tag):
        if tag == "a" and self.open:
            if not self.out[self.open]:
                self.out[self.open] = " ".join("".join(self.text).split())
            self.open = None


def link_items(data, base, match):
    """(title, url, '') per distinct link whose href contains match; title from the title attribute or link text."""
    p = _Links(base, match)
    p.feed(data.decode("utf-8", "replace"))
    return [(t, u, "") for u, t in p.out.items()]


HEARING_PREFIXES = (("JWM", "Ways and Means"), ("H", "House"), ("S", "Senate"), ("J", "Joint"))


def hearing_items(data, today):
    """(title, meeting materials URL, '') per meeting held before today in an OData CommitteeMeetings
    response. Cancelled, upcoming and same-day meetings are left out, so they aren't marked seen before the recording
    is posted. today: "YYYY-MM-DD", Salem date."""
    out = []
    for m in json.loads(data)["value"]:
        when = m["MeetingDate"][:16]  # Salem local time, no zone
        if m["MeetingStatus"] != "Scheduled" or when[:10] >= today:
            continue
        code = m["CommitteeCode"]
        chamber = next((v for k, v in HEARING_PREFIXES if code.startswith(k)), "")
        name = (m.get("Committee") or {}).get("CommitteeName") or code
        slug = when.replace("T", "-").replace(":", "-")
        url = f"https://olis.oregonlegislature.gov/liz/{m['SessionKey']}/Committees/{code}/{slug}/MeetingMaterials"
        out.append((f"{chamber} {name} ({code}) hearing, {when.replace('T', ' ')}", url, ""))
    return out


# Key from Invintus's public player.invintus.com/loader.js; the Legislature has none (adr/20261218-1506-hearing-audio-via-invintus-api.md)
INVINTUS_API = "https://api.v3.invintus.com/v2/Event/getDetailed"
INVINTUS_HEADERS = {"authorization": "embedder", "wsc-api-key": "7WhiEBzijpritypp8bqcU7pfU9uicDR"}
PLAYER_RE = re.compile(rb"mediaplayer/?\?clientID=(\d+)&(?:amp;)?eventID=(\d+)")


def player_ids(page):
    """(clientID, eventID) of the video player linked from a Meeting Materials page, or None."""
    m = PLAYER_RE.search(page)
    return (m[1].decode(), m[2].decode()) if m else None


class NoRecording(Exception):
    pass


def audio_link(data):
    """The MP3 download link in an Invintus getDetailed response, or None if it isn't posted yet.
    Raises NoRecording with Invintus's message when the response is an error (a blocked key)."""
    d = json.loads(data)
    if (d.get("errors") or {}).get("hasError"):
        raise NoRecording(f"Invintus: {d['errors'].get('message')}")
    return ((d.get("data") or {}).get("downloadLinks") or {}).get("audioDownloadURI")


def hearing_line(title, link, mp3=None, player=None, why=None):
    """A hearing's digest line: its MP3 link and player, or why the lookup failed."""
    found = f"MP3: {mp3} (player: {player})" if mp3 else f"MP3 link not found ({why}): copy it from the player"
    return f"- [{title}]({link}): agenda and Recording Log. {found}"


def recording(materials_url):
    """(MP3 link, player URL) for a hearing: one request to its Meeting Materials page, one to Invintus.
    Raises NoRecording when either has none."""
    page, _, _ = download(materials_url)
    ids = player_ids(page)
    if not ids:
        raise NoRecording("no video player on the Meeting Materials page")
    player = f"https://olis.oregonlegislature.gov/liz/mediaplayer/?clientID={ids[0]}&eventID={ids[1]}"
    body = json.dumps({"clientID": ids[0], "eventID": ids[1], "showDownloadLinks": True}).encode()
    data, _, _ = download(INVINTUS_API, body, {"Content-Type": "application/json", **INVINTUS_HEADERS})
    mp3 = audio_link(data)
    if not mp3:
        raise NoRecording("the player has no download link yet")
    return mp3, player


def measure_items(data):
    """(catch line, OLIS overview URL, relating-to clause) per measure in an OData Measures response.
    shortcut: one session per feeds.csv row; add a row for a special session (e.g. 2027S1)."""
    out = []
    for m in json.loads(data)["value"]:
        bill = f"{m['MeasurePrefix']} {m['MeasureNumber']}"
        url = f"https://olis.oregonlegislature.gov/liz/{m['SessionKey']}/Measures/Overview/{bill.replace(' ', '')}"
        out.append((f"{bill}: {m['CatchLine'] or ''}".strip(), url, (m.get("RelatingTo") or "").strip()))
    return out


def text_change(old, new):
    """(lines added, lines removed) between two extracted texts, ignoring blank lines and spacing."""
    old, new = ([" ".join(x.split()) for x in t.splitlines() if x.strip()] for t in (old, new))
    added = removed = 0
    for line in difflib.unified_diff(old, new, lineterm="", n=0):
        if line.startswith("+") and not line.startswith("+++"):
            added += 1
        elif line.startswith("-") and not line.startswith("---"):
            removed += 1
    return added, removed


def _text(rel):
    path = text_path(rel)
    return open(path, encoding="utf-8", errors="replace").read() if path else None


def changed_docs(seen):
    """(key, digest line) for each versions-log row not yet seen whose extracted text changed."""
    if not os.path.exists(VERSIONS_LOG):
        return [], []
    found, quiet = [], []
    for r in csv.DictReader(open(VERSIONS_LOG, newline="", encoding="utf-8")):
        key = f"changed:{r['path']}@{r['detected_at']}"  # the log row, not the content: A->B->A is a change too
        if key in seen:
            continue
        # shortcut: compares with the current text, so a path changed twice since the last run shows its total change
        old, new = _text(r["prior_copy"]), _text(r["path"])
        if old is None or new is None:
            found.append((key, f"- `{r['path']}`: changed {r['detected_at'][:10]}, no extracted text to compare"))
        elif (change := text_change(old, new)) == (0, 0):
            quiet.append(key)
        else:
            plus, minus = change
            found.append((key, f"- `{r['path']}`: changed {r['detected_at'][:10]}, +{plus}/-{minus} text lines"))
    return found, quiet


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", required=True)
    args = ap.parse_args()

    seen = set(open(SEEN, encoding="utf-8").read().split("\n")) if os.path.exists(SEEN) else set()
    new_keys, releases, bills, hearings, failures = [], [], [], [], []
    today = datetime.datetime.now(zoneinfo.ZoneInfo("America/Los_Angeles")).strftime("%Y-%m-%d")
    have = {urllib.parse.unquote(r["url"].strip()) for r in [*read_queue(), *manifest_by_path().values()]}
    for feed in csv.DictReader(open(FEEDS, newline="", encoding="utf-8")):
        try:
            data, final_url, _ = download(feed["url"])
            if feed["kind"] == "rss":
                items = rss_items(data)
            elif feed["kind"] == "hearings":
                items = hearing_items(data, today)
            elif feed["kind"] == "measures":
                items = measure_items(data)
            else:
                items = link_items(data, final_url, feed["match"])
        except Exception as e:  # noqa: BLE001
            failures.append(f"{feed['name']}: {_describe(e)}")
            continue
        if not items and feed["kind"] not in ("hearings", "measures"):  # no meeting held or bill filed yet is normal
            failures.append(f"{feed['name']}: no items found (has the page layout changed?)")
        for title, url, desc in items:
            key = f"item:{url}"
            if key in seen or key in new_keys:
                continue
            new_keys.append(key)
            if urllib.parse.unquote(url) in have:
                continue
            link = urllib.parse.quote(url, safe=":/?&=%#,;+@!$'()*~")
            if feed["kind"] == "hearings":
                # shortcut: a lookup that fails (not posted yet, or after retries) isn't tried again; copy it from the player
                try:
                    hearings.append(hearing_line(title, link, *recording(url)))
                except Exception as e:  # noqa: BLE001
                    why = str(e) if isinstance(e, NoRecording) else _describe(e)
                    hearings.append(hearing_line(title, link, why=why))
            elif hits := keywords(f"{title} {desc}"):
                who = desc or feed["name"]
                line = f"- [{title or url}]({link}): {who.rstrip('.')}. Matched: {', '.join(hits)}"
                (bills if feed["kind"] == "measures" else releases).append(line)
    docs, quiet = changed_docs(seen)
    new_keys += [k for k, _ in docs] + quiet

    if releases or bills or hearings or docs:
        parts = []
        if releases:
            parts += [f"### New press releases ({len(releases)})", "", *releases, ""]
        if bills:
            parts += [f"### New bills ({len(bills)})", "", *bills, ""]
        if hearings:
            parts += [f"### New hearings ({len(hearings)})", "", *hearings, ""]
        if docs:
            parts += [f"### Archived documents whose text changed ({len(docs)})", "", *(d for _, d in docs), ""]
        with open(args.out, "w", encoding="utf-8") as f:
            f.write("\n".join(parts))
    if new_keys:
        with open(SEEN, "w", encoding="utf-8") as f:
            f.write("\n".join(sorted((seen | set(new_keys)) - {""})) + "\n")
    print(
        f"new press releases {len(releases)}, bills {len(bills)}, hearings {len(hearings)}, changed documents {len(docs)}, feeds failed {len(failures)}"
    )
    for msg in failures:
        print(f"  ! {msg}", file=sys.stderr)
        if os.environ.get("GITHUB_ACTIONS") == "true":
            print(f"::error title=Feed not read::{msg}")
    return 1 if failures else 0


if __name__ == "__main__":
    sys.exit(main())
