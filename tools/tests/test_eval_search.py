import json
import os
import unittest

from helpers import ArchiveTest

SETS = "tools/tests/search_eval/"


def rows(n_hit, n_miss):
    """n_hit queries that find the fixture page ("State School Fund: $13 billion.") and n_miss that don't."""
    hit = [f"h{i},school fund,[SRC:gov/test_page.html]" for i in range(n_hit)]
    miss = [f"m{i},zebra,[SRC:gov/test_page.html]" for i in range(n_miss)]
    return "\n".join(hit + miss) + "\n"


class EvalSearch(ArchiveTest):
    def setUp(self):
        super().setUp()
        self.write(SETS + "questions.csv", "id,question,gold\n" + rows(1, 0) + "q2,budget,[SRC:gov/other.pdf p.2]\n")
        self.write(SETS + "paraphrase.csv", "id,query,gold\n" + rows(5, 5))
        self.write(SETS + "typed.csv", "id,query,gold\nt1,$13,[SRC:gov/test_page.html]\n")

    def test_scores(self):
        r = self.run_tool("eval_search.py", "--write-baseline")
        assert r.returncode == 0, r.stderr
        # q2's gold page isn't archived: it can't score, and the table says so
        assert "1 questions queries have no gold page in the index" in r.stdout, r.stdout
        base = json.loads(self.read(SETS + "baseline.json"))
        assert base["questions"].pop("sha1") and base["questions"] == {
            "n": 2,
            "p5": 0.5,
            "p15": 0.5,
            "mrr": 0.5,
            "d15": 0.5,
            "found": ["h0"],
        }, base
        assert base["paraphrase"]["p15"] == 0.5, base
        assert base["typed"]["p15"] == 1.0, base  # "$13" is typed text, not FTS5 syntax

    def test_check(self):
        self.run_tool("eval_search.py", "--write-baseline")
        base = json.loads(self.read(SETS + "baseline.json"))
        # paraphrase finds 5 of 10 (50%). From 60% that's within 2 standard errors (2 x 15.5 points); from 90%,
        # 2 x 9.5 points, it isn't
        base["paraphrase"]["p15"] = 0.6
        self.write(SETS + "baseline.json", json.dumps(base))
        assert self.run_tool("eval_search.py", "--check").returncode == 0
        base["paraphrase"]["p15"] = 0.9
        base["questions"]["found"] = ["h0", "q2"]  # questions aren't gated: a lost one is listed
        self.write(SETS + "baseline.json", json.dumps(base))
        r = self.run_tool("eval_search.py", "--check")
        assert r.returncode != 0 and "paraphrase p15: 90.0% -> 50.0%" in r.stderr, r.stdout + r.stderr
        assert "not now: q2" in r.stdout, r.stdout
        # CI passes the base branch's baseline, so a PR that rewrites baseline.json can't grade itself
        self.write("base.json", json.dumps(base))
        self.run_tool("eval_search.py", "--write-baseline")
        r = self.run_tool("eval_search.py", "--check", "--baseline", os.path.join(self.root, "base.json"))
        assert r.returncode != 0 and "paraphrase p15: 90.0% -> 50.0%" in r.stderr, r.stdout + r.stderr
        # a query set edited without rewriting the baseline isn't compared
        self.write(
            SETS + "typed.csv", "id,query,gold\nt1,$13,[SRC:gov/test_page.html]\nt2,x,[SRC:gov/test_page.html]\n"
        )
        assert "typed: changed since the baseline" in self.run_tool("eval_search.py", "--check").stderr
        # so is one whose rows were edited in place
        self.write(SETS + "typed.csv", "id,query,gold\nt1,$14,[SRC:gov/test_page.html]\n")
        assert "typed: changed since the baseline" in self.run_tool("eval_search.py", "--check").stderr


if __name__ == "__main__":
    unittest.main()
