import json
import unittest

from helpers import ArchiveTest

SETS = "tools/tests/search_eval/"


class EvalSearch(ArchiveTest):
    def setUp(self):
        super().setUp()
        # the fixture page says "State School Fund: $13 billion."; one query finds it, one finds nothing
        self.write(
            SETS + "questions.csv",
            "id,question,answer,gold,origin\n"
            "q1,school fund,x,[SRC:gov/test_page.html],cited\n"
            "q2,zebra,x,[SRC:gov/other.pdf p.2],cited\n",
        )
        self.write(SETS + "paraphrase.csv", "id,query,gold,claim_has_quote\np1,budget,[SRC:gov/test_page.html],0\n")
        self.write(SETS + "typed.csv", "id,query,gold,kind\nt1,$13,[SRC:gov/test_page.html],figure\n")

    def test_scores(self):
        r = self.run_tool("eval_search.py", "--write-baseline")
        assert r.returncode == 0, r.stderr
        base = json.loads(self.read(SETS + "baseline.json"))
        assert base["questions"] == {"n": 2, "p5": 0.5, "p15": 0.5, "mrr": 0.5, "d15": 0.5, "errors": 0.0}, base
        assert base["paraphrase"]["p15"] == 1.0, base
        assert base["typed"]["p15"] == 1.0, base  # "$13" is typed text, not FTS5 syntax

    def test_check(self):
        self.run_tool("eval_search.py", "--write-baseline")
        assert self.run_tool("eval_search.py", "--check").returncode == 0
        # 10 questions, 5 found: 50% now. From 60% that's within 2 standard errors (2 x 15.5 points); from 90%,
        # 2 x 9.5 points, it isn't
        rows = "".join(
            f"h{i},school fund,x,[SRC:gov/test_page.html],cited\nm{i},zebra,x,[SRC:gov/o.pdf p.2],cited\n"
            for i in range(5)
        )
        self.write(SETS + "questions.csv", "id,question,answer,gold,origin\n" + rows)
        base = json.loads(self.read(SETS + "baseline.json"))
        base["questions"]["p15"] = 0.6
        self.write(SETS + "baseline.json", json.dumps(base))
        assert self.run_tool("eval_search.py", "--check").returncode == 0
        base["questions"]["p15"] = 0.9
        self.write(SETS + "baseline.json", json.dumps(base))
        r = self.run_tool("eval_search.py", "--check")
        assert r.returncode != 0 and "questions p15: 90.0% -> 50.0%" in r.stderr, r.stdout + r.stderr


if __name__ == "__main__":
    unittest.main()
