import os
import unittest

from helpers import PAGE, ArchiveTest
from watch_sources import (
    NoRecording,
    audio_link,
    hearing_items,
    hearing_line,
    keywords,
    link_items,
    measure_items,
    player_ids,
    rss_items,
    text_change,
)

RSS = b"""<?xml version="1.0"?><rss version="2.0"><channel><title>Feed</title>
<item><title>Statement on the Revenue Forecast</title><link>https://leg.x/a b.pdf</link>
<description>Senator A</description></item>
<item><title>Highway Ribbon Cutting</title><link>https://leg.x/c.pdf</link><description>Senator B</description></item>
<item><title>Seen before: school budget</title><link>https://leg.x/seen.pdf</link><description>C</description></item>
<item><title>Already queued: school funding</title><link>https://leg.x/queued%20doc.pdf</link><description>D</description></item>
</channel></rss>"""

MEASURES = b"""{"value": [
  {"SessionKey": "2027R1", "MeasurePrefix": "SB", "MeasureNumber": 12,
   "CatchLine": "Prohibits school districts from closing schools.", "RelatingTo": "Relating to school closures."},
  {"SessionKey": "2027R1", "MeasurePrefix": "HB", "MeasureNumber": 3001,
   "CatchLine": "Changes speed limits.", "RelatingTo": "Relating to highways."}]}"""


class Helpers(unittest.TestCase):
    def test_keywords(self):
        # whole words only (PERS is not "personal"), plural s allowed, longest phrase wins, each listed once
        assert keywords("Personal days") == []
        assert keywords("PERS and the Education Stability Fund; schools, School") == [
            "pers",
            "education stability fund",
            "school",
        ]
        assert keywords("Relating to public employee retirement; the Public Employees Retirement System") == [
            "public employee retirement"
        ]

    def test_rss_items(self):
        items = rss_items(RSS)
        assert items[0] == ("Statement on the Revenue Forecast", "https://leg.x/a b.pdf", "Senator A")
        assert len(items) == 4

    def test_link_items(self):
        page = (
            b'<a href="/Posts">All</a><a href="/Posts/Post/one" title="One &amp; Two">x</a>'
            b'<a href="/Posts/Post/two"><h2>Second  <em>school</em> post</h2></a><a href="/Posts/Post/one">again</a>'
        )
        assert link_items(page, "https://gov.x/list", "/Posts/Post/") == [
            ("One & Two", "https://gov.x/Posts/Post/one", ""),
            ("Second school post", "https://gov.x/Posts/Post/two", ""),
        ]

    def test_hearing_items(self):
        # meetings held before today only: the cancelled one and today's are left out
        data = b"""{"value": [
          {"SessionKey": "2027R1", "CommitteeCode": "HED", "MeetingDate": "2027-01-20T15:00:00",
           "MeetingStatus": "Scheduled", "Committee": {"CommitteeName": "Education"}},
          {"SessionKey": "2027R1", "CommitteeCode": "JWMED", "MeetingDate": "2027-01-19T13:00:00",
           "MeetingStatus": "Scheduled", "Committee": {"CommitteeName": "Education"}},
          {"SessionKey": "2027R1", "CommitteeCode": "SED", "MeetingDate": "2027-01-19T08:00:00",
           "MeetingStatus": "Cancelled", "Committee": {"CommitteeName": "Education"}}]}"""
        assert hearing_items(data, "2027-01-20") == [
            (
                "Ways and Means Education (JWMED) hearing, 2027-01-19 13:00",
                "https://olis.oregonlegislature.gov/liz/2027R1/Committees/JWMED/2027-01-19-13-00/MeetingMaterials",
                "",
            )
        ]

    def test_player_ids(self):
        page = b'<a href="https://olis.oregonlegislature.gov/liz/mediaplayer/?clientID=4879615486&amp;eventID=2026121007">Video</a>'
        assert player_ids(page) == ("4879615486", "2026121007")
        assert player_ids(b"<p>No video yet</p>") is None

    def test_audio_link(self):
        data = b'{"errors": {"hasError": false}, "data": {"downloadLinks": {"audioDownloadURI": "https://m.x/ab_audio.mp3", "videoDownloadURI": "https://m.x/ab.mp4"}}}'
        assert audio_link(data) == "https://m.x/ab_audio.mp3"
        assert audio_link(b'{"errors": {"hasError": false}, "data": {"title": "not posted yet"}}') is None
        with self.assertRaisesRegex(NoRecording, "Invintus: API key authentication failed"):
            audio_link(b'{"errors": {"hasError": true, "message": "API key authentication failed"}, "data": null}')

    def test_hearing_line(self):
        assert hearing_line("HED hearing", "https://o.x/MM", "https://m.x/a.mp3", "https://o.x/player") == (
            "- [HED hearing](https://o.x/MM): agenda and Recording Log. MP3: https://m.x/a.mp3 (player: https://o.x/player)"
        )
        assert hearing_line("HED hearing", "https://o.x/MM", why="HTTP 503 Service Unavailable") == (
            "- [HED hearing](https://o.x/MM): agenda and Recording Log. "
            "MP3 link not found (HTTP 503 Service Unavailable): copy it from the player"
        )

    def test_measure_items(self):
        # one item per filed measure, linked to its OLIS overview page; the catch line is the title
        assert measure_items(MEASURES)[0] == (
            "SB 12: Prohibits school districts from closing schools.",
            "https://olis.oregonlegislature.gov/liz/2027R1/Measures/Overview/SB12",
            "Relating to school closures.",
        )
        assert len(measure_items(MEASURES)) == 2

    def test_text_change(self):
        # blank lines and spacing don't count; one line swapped is +1/-1, one line dropped is +0/-1
        assert text_change("a\n\nb  c\n", "a\nb c\n\n") == (0, 0)
        assert text_change("a\nb\nc\n", "a\nB\n") == (1, 2)


class WatchSources(ArchiveTest):
    fetch = False

    def setUp(self):
        super().setUp()
        PAGE["body"] = RSS
        self.write("watch/feeds.csv", f"name,kind,url,match\nTest feed,rss,{self.url},\n")
        self.write("watch/seen.txt", "item:https://leg.x/seen.pdf\n")
        self.write("sources/_queue.csv", "https://leg.x/queued doc.pdf,leg/q.pdf,Q,,leg,\n", mode="a")
        self.write("sources/gov/a.html.txt", "Budget: $2\n")
        self.write("sources/gov/_prior/a.2026-12-01.html.txt", "Budget: $1\n")
        self.write("sources/gov/c.pdf.txt", "")
        self.write("sources/gov/_prior/c.2026-12-01.pdf.txt", "")
        self.write("sources/gov/c.pdf.ocr.txt", "Total: $5\n")
        self.write("sources/gov/_prior/c.2026-12-01.pdf.ocr.txt", "Total: $4\n")
        self.write("sources/gov/b.html.txt", "Same text\n")
        self.write("sources/gov/_prior/b.2026-12-01.html.txt", "Same   text\n\n")
        self.write(
            "sources/_versions_log.csv",
            "path,prior_copy,old_sha256,new_sha256,detected_at\n"
            "gov/a.html,gov/_prior/a.2026-12-01.html,o1,n1,2026-12-07T14:20:00+00:00\n"
            "gov/b.html,gov/_prior/b.2026-12-01.html,o2,n2,2026-12-07T14:20:00+00:00\n"
            "gov/c.pdf,gov/_prior/c.2026-12-01.pdf,o3,n3,2026-12-07T14:20:00+00:00\n",
        )

    def test_digest_then_nothing_new(self):
        out = f"{self.root}/digest.md"
        r = self.run_tool("watch_sources.py", "--out", out)
        assert r.returncode == 0, r.stderr
        digest = self.read("digest.md")
        assert "### New press releases (1)" in digest, digest
        assert "[Statement on the Revenue Forecast](https://leg.x/a%20b.pdf): Senator A. Matched: forecast" in digest
        assert "Ribbon" not in digest and "Seen before" not in digest and "Already queued" not in digest
        assert "- `gov/a.html`: changed 2026-12-07, +1/-1 text lines" in digest
        assert "- `gov/c.pdf`: changed 2026-12-07, +1/-1 text lines" in digest  # OCR text, not the empty .txt
        assert "gov/b.html" not in digest
        seen = self.read("watch/seen.txt").splitlines()
        assert (
            len(seen) == 7
            and "item:https://leg.x/c.pdf" in seen
            and "changed:gov/b.html@2026-12-07T14:20:00+00:00" in seen
        ), seen

        os.remove(out)
        r = self.run_tool("watch_sources.py", "--out", out)
        assert r.returncode == 0 and not os.path.exists(out), r.stdout

    def test_new_bills(self):
        # matching bills get their own section; no bills filed yet is not a failure
        PAGE["body"] = MEASURES
        self.write("watch/feeds.csv", f"name,kind,url,match\nBills,measures,{self.url},\n")
        r = self.run_tool("watch_sources.py", "--out", f"{self.root}/digest.md")
        assert r.returncode == 0, r.stderr
        digest = self.read("digest.md")
        assert "### New bills (1)" in digest, digest
        assert (
            "- [SB 12: Prohibits school districts from closing schools.]"
            "(https://olis.oregonlegislature.gov/liz/2027R1/Measures/Overview/SB12): "
            "Relating to school closures. Matched: school" in digest
        ), digest
        assert "HB 3001" not in digest and "New press releases" not in digest
        assert "item:https://olis.oregonlegislature.gov/liz/2027R1/Measures/Overview/HB3001" in self.read(
            "watch/seen.txt"
        )
        PAGE["body"] = b'{"value": []}'
        r = self.run_tool("watch_sources.py", "--out", f"{self.root}/digest2.md")
        assert r.returncode == 0 and not os.path.exists(f"{self.root}/digest2.md"), r.stderr

    def test_feed_failure(self):
        self.write("watch/feeds.csv", f"name,kind,url,match\nGone feed,rss,{self.url}/gone,\n")
        r = self.run_tool("watch_sources.py", "--out", f"{self.root}/digest.md")
        assert r.returncode == 1 and "Gone feed: HTTP 404" in r.stderr, r.stderr
        assert "gov/a.html" in self.read("digest.md")


if __name__ == "__main__":
    unittest.main()
