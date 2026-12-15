import unittest

from helpers import ArchiveTest


class Doc(ArchiveTest):
    def test_grep(self):
        r = self.run_tool("doc.py", "test_page", "--grep", "billion")
        assert "13 billion" in r.stdout, r.stdout + r.stderr

    def test_text_originals_and_transcripts(self):
        # a .txt that is the archived file itself, and a transcript whose audio isn't archived, both open
        self.write("sources/gov/reply.txt", "Dear parent,\nThe rate is not the minimum.\n")
        r = self.run_tool("doc.py", "gov/reply", "--grep", "minimum")
        assert "[SRC:gov/reply.txt] The rate is not the minimum." in r.stdout, r.stdout + r.stderr
        self.write("sources/legislature/video/h.mp3.txt", "0:46:17 Supportive or punitive?\n0:46:30 Supportive.\n")
        assert self.run_tool("doc.py", "gov/reply", "1").stdout.startswith("[SRC:gov/reply.txt]\n")
        assert self.run_tool("doc.py", "video/h", "1").stdout.startswith("[VID:legislature/video/h@H:MM:SS]")
        r = self.run_tool("doc.py", "video/h", "--grep", "punitive", "-C", "1")
        assert r.stdout.splitlines() == [
            "[VID:legislature/video/h@0:46:17] Supportive or punitive?",
            "[VID:legislature/video/h@0:46:30] Supportive.",
        ], r.stdout + r.stderr


if __name__ == "__main__":
    unittest.main()
