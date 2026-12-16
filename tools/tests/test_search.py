import json
import unittest

from helpers import ArchiveTest


class Search(ArchiveTest):
    def test_sources(self):
        r = self.run_tool("search.py", "school fund", "--kind", "src")
        assert "[SRC:gov/test_page.html]" in r.stdout, r.stdout + r.stderr

    def test_kinds(self):
        # the archive's own files: each row's kind says what it is, and front matter is its own uncited row
        self.write(
            "analysis/topics/k.md",
            "---\nsummary: >\n  Zebra short.\n---\n# K\n\n## Analysis\n\nZebra guess.\n\n## What the sources say\n\n"
            "- Zebra fact [SRC:gov/test_page.html].\n- Analysis: zebra aside.\n",
        )
        self.write("analysis/derived/k.csv", "id,value,label\nz1,5,zebra sum\n")
        r = self.run_tool("search.py", "zebra", "--json")
        got = {(h["kind"], h["cite"]) for h in json.loads(r.stdout)}
        assert got == {
            ("summary", "analysis/topics/k.md front matter"),
            ("analysis", "analysis/topics/k.md:9 (Analysis)"),
            ("cited", "analysis/topics/k.md:13 (What the sources say)"),
            ("analysis", "analysis/topics/k.md:14 (What the sources say)"),
            ("derived", "[DER:k/z1]"),
        }, got
        r = self.run_tool("search.py", "zebra", "--kind", "cited", "--kind", "derived")
        assert "k.md:13" in r.stdout and "[DER:k/z1]" in r.stdout and "k.md:9" not in r.stdout, r.stdout
        # a guide's topics list is searchable with the rest of its front matter
        self.write("analysis/guides/g.md", "---\nsummary: >\n  S.\ntopics:\n  - zebras\n---\n# G\n")
        r = self.run_tool("search.py", "zebras", "--json")
        assert ("summary", "analysis/guides/g.md front matter") in {
            (h["kind"], h["cite"]) for h in json.loads(r.stdout)
        }

    def test_video_transcript(self):
        # search cites the line's timestamp and the transcript header isn't indexed
        self.write("sources/legislature/video/h.mp4", "x")
        self.write(
            "sources/legislature/video/h.mp4.txt",
            "# Machine transcript, verify quotes\n0:00:02 Good morning.\n1:02:05 We have to be bold on schools.\n",
        )
        r = self.run_tool("search.py", "bold", "--kind", "src")
        assert "[VID:legislature/video/h@1:02:05]" in r.stdout and "@0:00:02" not in r.stdout, r.stdout
        assert self.run_tool("search.py", "verify").stdout.startswith("no matches")
        # a phrase split across lines is found, cited at the line with most of its words, once
        self.write(
            "sources/legislature/video/h.mp4.txt",
            "0:00:02 Good morning.\n1:02:05 We have to be bold\n1:02:09 on school funding.\n1:02:15 Thank you.\n",
        )
        hits = json.loads(self.run_tool("search.py", "bold school funding", "--kind", "src", "--json").stdout)
        assert [h["cite"] for h in hits if "VID" in h["cite"]] == ["[VID:legislature/video/h@1:02:09]"], hits
        assert "bold" in hits[0]["snippet"] and "funding" in hits[0]["snippet"], hits

    def test_long_document_doesnt_crowd_out_others(self):
        # a document with more matching pages than one read of the index still leaves room for the next one
        self.write("sources/gov/long.pdf.txt", "\f".join(["zebra"] * 120))
        self.write("sources/gov/short.html.txt", "zebra and more words so it ranks below")
        hits = json.loads(self.run_tool("search.py", "zebra", "--kind", "src", "--json").stdout)
        assert {h["cite"].split(" p.")[0].rstrip("]") for h in hits} >= {"[SRC:gov/long.pdf", "[SRC:gov/short.html"}, (
            hits
        )

    def test_transcript_edge_cases(self):
        # a transcript with no timed lines doesn't break the index; --raw still cites the matching line
        self.write("sources/legislature/video/empty.mp4.txt", "no timestamps here\n")
        lines = ["good morning", "the agenda", "public comment", "the reserve fund is low", "thanks", "adjourn"]
        self.write("sources/legislature/video/r.mp4.txt", "".join(f"0:00:0{i} {t}\n" for i, t in enumerate(lines)))
        # the line is picked with the index's own stemming: "funding" matches "fund" on the last line
        hits = json.loads(self.run_tool("search.py", "funding", "--json").stdout)
        assert [h["cite"] for h in hits if "VID" in h["cite"]] == ["[VID:legislature/video/r@0:00:03]"], hits
        r = self.run_tool("search.py", "--raw", "reserve AND fund", "--json")
        assert r.returncode == 0, r.stderr
        hit = next(h for h in json.loads(r.stdout) if "VID" in h["cite"])
        assert hit["cite"] == "[VID:legislature/video/r@0:00:03]" and hit["also"] == [], hit

    def test_grouped_by_document(self):
        # pages of one document are one result, so 15 results are 15 documents; the other pages are listed
        self.write("sources/gov/b.pdf.txt", "zebra one\fnothing\fzebra two\fzebra three")
        self.write("sources/gov/c.html.txt", "zebra")
        hits = json.loads(self.run_tool("search.py", "zebra", "--kind", "src", "--json").stdout)
        assert sorted(h["cite"] for h in hits) == ["[SRC:gov/b.pdf p.1]", "[SRC:gov/c.html]"], hits
        b = next(h for h in hits if "b.pdf" in h["cite"])
        assert b["also"] == ["p.3", "p.4"], b
        out = self.run_tool("search.py", "zebra", "--kind", "src").stdout
        assert "(also p.3, p.4)" in out, out

    def test_plain_words(self):
        # punctuation is not query syntax: a typed question, a budget period and a dollar figure all search
        for q in ("How big is the State School Fund in 2027-29?", "$13 billion", "school fund's"):
            r = self.run_tool("search.py", q, "--kind", "src")
            assert r.returncode == 0 and "[SRC:gov/test_page.html]" in r.stdout, (q, r.stdout + r.stderr)

    def test_all_words_first_then_any(self):
        # pages with every word come first; pages with some of them fill the rest
        self.write("sources/gov/some.html.txt", "zebra zebra zebra zebra zebra")
        self.write("sources/gov/all.html.txt", "a long page about a zebra and, much later, one quagga")
        for q in ("zebra quagga", "What's the zebra's quagga?"):  # an 's isn't a word the page must have
            cites = [h["cite"] for h in json.loads(self.run_tool("search.py", q, "--json").stdout)]
            assert cites == ["[SRC:gov/all.html]", "[SRC:gov/some.html]"], (q, cites)

    def test_text_originals(self):
        # a .txt that is the archived file itself (an email reply, a data table) is cited by its own path, as
        # analysis cites it; when it has extracted text of its own (x.txt.txt), that is the one indexed
        self.write("sources/gov/reply.txt", "zebra reply")
        self.write("sources/gov/table.txt", "zebra table raw")
        self.write("sources/gov/table.txt.txt", "zebra table text")
        cites = sorted(h["cite"] for h in json.loads(self.run_tool("search.py", "zebra", "--json").stdout))
        assert cites == ["[SRC:gov/reply.txt]", "[SRC:gov/table.txt]"], cites

    def test_initials(self):
        # only an apostrophe's s or t is dropped: U.S. stays the phrase "U S", not the letter U
        self.write("sources/gov/us.html.txt", "U.S. Census Bureau estimates")
        self.write("sources/gov/sched.html.txt", "Schedule U allocation")
        cites = [h["cite"] for h in json.loads(self.run_tool("search.py", "U.S.", "--json").stdout)]
        assert cites == ["[SRC:gov/us.html]"], cites

    def test_rows_sharing_a_cite(self):
        # two quotes from one press release are two hits, not one
        quotes = [{"person": "Kotek", "cite": "[SRC:gov/p.html]", "quote": f"zebra {w}"} for w in ("one", "two")]
        self.write("analysis/people/quotes_all.jsonl", "".join(json.dumps(q) + "\n" for q in quotes))
        hits = json.loads(self.run_tool("search.py", "zebra", "--kind", "quote", "--json").stdout)
        assert len(hits) == 2, hits

    def test_raw(self):
        self.write("sources/gov/all.html.txt", "zebra and quagga")
        r = self.run_tool("search.py", "--raw", "zebra NOT quagga")
        assert "no matches" in r.stdout, r.stdout
        r = self.run_tool("search.py", "--raw", "2027-29")
        assert r.returncode != 0 and "bad query" in r.stderr and "without --raw" in r.stderr, r.stderr
        # a quoted operator is a word, and a query with no words is still checked as FTS5 syntax
        assert "[SRC:gov/all.html]" in self.run_tool("search.py", "--raw", '"AND"').stdout
        r = self.run_tool("search.py", "--raw", ")")
        assert r.returncode != 0 and "bad query" in r.stderr, r.stdout + r.stderr
        assert "try fewer or other words" in self.run_tool("search.py", "okapi").stdout

    def test_log(self):
        # each search is logged locally, so a research run can report how search went
        self.run_tool("search.py", "school fund")
        self.run_tool("search.py", "--raw", "a-b")
        log = [json.loads(line) for line in self.read(".cache/search_log.jsonl").splitlines()]
        assert [(e["query"], e["raw"], e["hits"], e["error"]) for e in log] == [
            ("school fund", False, 1, ""),
            ("a-b", True, 0, "no such column: b"),
        ], log


if __name__ == "__main__":
    unittest.main()
