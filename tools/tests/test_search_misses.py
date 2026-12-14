import json
import unittest

from helpers import ArchiveTest

BODY = """## Search
12 searches, 1 found nothing.
- miss: `state school fund thirteen` -> [SRC:gov/test_page.html] (grep "13 billion")
- miss: `okapi herd` -> [SRC:gov/okapi.pdf p.2] (a link in the issue)
- miss: `--raw "okapi grew"` -> [SRC:gov/okapi.pdf p.2] (grep)
- this line isn't a miss
"""


class SearchMisses(ArchiveTest):
    def test_harvest(self):
        # misses come from merged PR bodies, and each is re-run so only pages search still misses need work
        self.write("sources/gov/okapi.pdf.txt", "nothing\fthe okapi herd grew")
        prs = [
            {"number": 7, "merged_at": "2026-12-14T00:00:00Z", "body": BODY},
            {"number": 8, "merged_at": None, "body": BODY},  # not merged: skipped
        ]
        self.write("prs.json", json.dumps(prs))
        r = self.run_tool("search_misses.py", self.root + "/prs.json")
        assert r.returncode == 0, r.stderr
        assert r.stdout.splitlines() == [
            "pr,query,gold,how,rank_now",
            '7,state school fund thirteen,[SRC:gov/test_page.html],"grep ""13 billion""",1',
            "7,okapi herd,[SRC:gov/okapi.pdf p.2],a link in the issue,1",
            '7,"--raw ""okapi grew""",[SRC:gov/okapi.pdf p.2],grep,',  # replayed as a raw phrase: still missed
        ], r.stdout
        self.write(
            "prs.json", json.dumps([{"number": 9, "merged_at": "x", "body": BODY.replace("okapi herd", "zebra")}])
        )
        out = self.run_tool("search_misses.py", self.root + "/prs.json").stdout
        assert "9,zebra,[SRC:gov/okapi.pdf p.2],a link in the issue,\n" in out, out  # still missed: no rank


if __name__ == "__main__":
    unittest.main()
