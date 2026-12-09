import unittest

import helpers  # noqa: F401  (puts tools/ on the path)
from common import archived, front_matter


class FrontMatter(unittest.TestCase):
    def test_parses(self):
        assert front_matter("# T\n") == ({}, "# T\n")
        assert front_matter("---\nsummary: >\n  One two.\n  Three.\nk: v\n---\n# T\nx") == (
            {"summary": "One two. Three.", "k": "v"},
            "# T\nx",
        )
        assert front_matter("---\ntopics:\n  - a\n  - b-c\nk: v\n---\n# T") == (
            {"topics": ["a", "b-c"], "k": "v"},
            "# T",
        )

    def test_rejects(self):
        for bad in (
            "---\nk: v\n# T\n",
            '---\nk: "q"\n---\n',
            "---\nk: [a]\n---\n",
            "---\nk: a: b\n---\n",
            "---\nk: |\n  x\n---\n",
            "---\nk: >\n---\n",
            "---\nk: >\n  a\n\n  b\n---\n",
            "---\n- a\n---\n",
            "---\nk: v\nk: w\n---\n",
            "---\nk: v # c\n---\n",
            "---\nk:\n---\n",
            '---\nk:\n  - "a"\n---\n',
            "---\nk:\n  x\n---\n",
        ):
            with self.subTest(bad=bad), self.assertRaises(ValueError):
                front_matter(bad)


class Archived(unittest.TestCase):
    def test_release_copy_counts(self):
        # not in sources/: archived only if the manifest says where it's stored
        assert archived("legislature/video/none.mp3", {"legislature/video/none.mp3": {"stored_at": "https://x/a.mp3"}})
        assert not archived("legislature/video/none.mp3", {"legislature/video/none.mp3": {"sha256": "1"}})
        assert not archived("legislature/video/none.mp3", {})


if __name__ == "__main__":
    unittest.main()
