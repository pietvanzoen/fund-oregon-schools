import os
import re
import unittest

from helpers import TOOLS


class EveryToolHasATest(unittest.TestCase):
    def test_test_files(self):
        here = os.path.dirname(os.path.abspath(__file__))
        tools = {f[:-3] for f in os.listdir(TOOLS) if f.endswith(".py")}
        missing = sorted(t for t in tools if not os.path.exists(os.path.join(here, f"test_{t}.py")))
        assert not missing, f"no tools/tests/test_<tool>.py for: {', '.join(missing)} (.claude/rules/code.md, Tests)"

    def test_pattern_headers(self):
        # each tool names its pattern in its first two lines (.claude/rules/code.md, Functional core)
        pattern = re.compile(r"# pattern: (functional core|imperative shell|core \+ shell|mixed \(needs refactoring\))")
        missing = []
        for f in sorted(os.listdir(TOOLS)):
            if f.endswith(".py"):
                with open(os.path.join(TOOLS, f)) as fh:
                    head = [fh.readline(), fh.readline()]
                if not any(pattern.match(line) for line in head):
                    missing.append(f)
        assert not missing, f"no '# pattern: ...' line at the top of: {', '.join(missing)}"


if __name__ == "__main__":
    unittest.main()
