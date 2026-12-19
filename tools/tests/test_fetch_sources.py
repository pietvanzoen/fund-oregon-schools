import json
import os
import unittest

from helpers import FLAKY, PAGE, ArchiveTest


class FetchSources(ArchiveTest):
    fetch = False

    def test_fetch_refresh_and_prior(self):
        PAGE["body"] = b"<html><body><nav>menu</nav><h1>Budget</h1><p>State School Fund: $12 billion.</p></body></html>"
        r = self.run_tool("fetch_sources.py", "--only", "gov/test")
        assert r.returncode == 0, r.stderr
        txt = self.read("sources/gov/test_page.html.txt")
        assert "State School Fund" in txt and "menu" not in txt, txt
        man = [json.loads(line) for line in self.read("sources/_manifest.jsonl").splitlines()]
        assert man[0]["path"] == "gov/test_page.html" and len(man[0]["sha256"]) == 64

        r = self.run_tool("fetch_sources.py", "--refresh", "--only", "gov/test")
        assert "unchanged/skipped 1" in r.stdout, r.stdout
        PAGE["body"] = b"<html><body><p>State School Fund: $13 billion.</p></body></html>"
        r = self.run_tool("fetch_sources.py", "--refresh", "--only", "gov/test")
        assert "fetched 1" in r.stdout, r.stdout
        prior = os.listdir(f"{self.root}/sources/gov/_prior")
        assert any(p.endswith(".html") for p in prior), prior
        assert "13 billion" in self.read("sources/gov/test_page.html.txt")
        assert "gov/test_page.html" in self.read("sources/_versions_log.csv")

    def test_retries(self):
        # a 503 that clears on the 2nd attempt is fetched; a 404 fails at once and is reported
        self.write(
            "sources/_queue.csv",
            f"{self.url}/flaky,gov/retry_flaky.html,Flaky,,gov,\n{self.url}/gone,gov/retry_gone.html,Gone,,gov,\n",
            mode="a",
        )
        FLAKY["left"] = 1
        summary = f"{self.root}/summary.md"
        r = self.run_tool("fetch_sources.py", "--only", "gov/retry", GITHUB_STEP_SUMMARY=summary, GITHUB_ACTIONS="true")
        assert r.returncode == 1, (r.stdout, r.stderr)
        assert "fetched 1" in r.stdout and "failed 1" in r.stdout, r.stdout
        assert os.path.exists(f"{self.root}/sources/gov/retry_flaky.html"), r.stderr
        assert "attempt 1 failed (HTTP 503" in r.stderr, r.stderr
        assert "attempt 1 failed (HTTP 404" not in r.stderr, r.stderr  # 404 is not retried
        assert "::error title=Source not fetched::gov/retry_gone.html: HTTP 404" in r.stdout, r.stdout
        assert "`gov/retry_gone.html` | HTTP 404" in self.read("summary.md")

    def test_recording_goes_to_a_release(self):
        # a fake gh logs its arguments; the recording's manifest line gets the release URL, and a later run
        # (refresh too) skips it without downloading, though the file isn't in sources/
        bin_dir = f"{self.root}/bin"
        gh = self.write("bin/gh", f'#!/bin/sh\necho "$@" >> {self.root}/gh.log\n[ "$2" = view ] && exit 1\nexit 0\n')
        os.chmod(gh, 0o755)
        self.write(
            "sources/_queue.csv", f"{self.url}/a,legislature/video/2026-12-01_hed.mp3,HED,2026-12-01,leg,\n", mode="a"
        )
        env = {"PATH": f"{bin_dir}:{os.environ['PATH']}", "GITHUB_REPOSITORY": "o/r"}
        r = self.run_tool("fetch_sources.py", "--only", "legislature/video", **env)
        assert r.returncode == 0, r.stderr
        man = json.loads(self.read("sources/_manifest.jsonl").splitlines()[-1])
        url = "https://github.com/o/r/releases/download/media-2026/legislature__video__2026-12-01_hed.mp3"
        assert man["stored_at"] == url, man
        log = self.read("gh.log")
        assert "release create media-2026 -R o/r" in log and "release upload media-2026" in log, log
        os.remove(f"{self.root}/sources/legislature/video/2026-12-01_hed.mp3")
        r = self.run_tool("fetch_sources.py", "--refresh", "--only", "legislature/video", **env)
        assert "fetched 0, unchanged/skipped 1" in r.stdout, r.stdout

    def test_failed_upload_is_a_failure(self):
        gh = self.write("bin/gh", "#!/bin/sh\nexit 1\n")
        os.chmod(gh, 0o755)
        self.write("sources/_queue.csv", f"{self.url}/a,legislature/video/x.mp3,X,2026-12-01,leg,\n", mode="a")
        env = {"PATH": f"{self.root}/bin:{os.environ['PATH']}", "GITHUB_REPOSITORY": "o/r"}
        r = self.run_tool("fetch_sources.py", "--only", "legislature/video", **env)
        assert r.returncode == 1 and "upload to release failed" in r.stderr, (r.stdout, r.stderr)
        assert not os.path.exists(f"{self.root}/sources/_manifest.jsonl"), "no manifest line without a stored copy"
        assert not os.path.exists(f"{self.root}/sources/legislature/video/x.mp3"), "left for the next run to retry"

    def test_error_page_does_not_replace_document(self):
        # an HTML page served for a .pdf URL (a bot check) is a failure, and a refresh keeps the archived PDF
        self.write("sources/_queue.csv", f"{self.url},gov/test_doc.pdf,Doc,,gov,\n", mode="a")
        PAGE["body"] = b"%PDF-1.4 fake"
        r = self.run_tool("fetch_sources.py", "--only", "gov/test_doc")
        assert "fetched 1" in r.stdout, (r.stdout, r.stderr)
        PAGE["body"] = b"<html><title>One moment, please...</title></html>"
        r = self.run_tool("fetch_sources.py", "--refresh", "--only", "gov/test_doc")
        assert r.returncode == 1 and "not a .pdf file" in r.stderr, (r.stdout, r.stderr)
        with open(f"{self.root}/sources/gov/test_doc.pdf", "rb") as f:
            assert f.read().startswith(b"%PDF")
        assert not os.path.exists(f"{self.root}/sources/gov/_prior")

    def test_error_page_is_not_saved_as_a_json_record(self):
        # a meeting record from the Legislature's API is JSON; an HTML error page in its place is a failure
        self.write("sources/_queue.csv", f"{self.url},legislature/olis/x/meeting_sed_x.json,M,,leg,\n", mode="a")
        PAGE["body"] = b"<html>Service Unavailable</html>"
        r = self.run_tool("fetch_sources.py", "--only", "legislature/olis/x")
        assert r.returncode == 1 and "not a .json file" in r.stderr, (r.stdout, r.stderr)
        assert not os.path.exists(f"{self.root}/sources/legislature/olis/x/meeting_sed_x.json")


if __name__ == "__main__":
    unittest.main()
