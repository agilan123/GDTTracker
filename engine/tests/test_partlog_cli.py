"""Unit tests for the part log's command line (python -m gdt_engine.partlog)."""
import contextlib
import io

from gdt_engine.partlog.__main__ import main
from helpers import TempDirTest, box, holed_box, quiet


class CommandLine(TempDirTest):

    # Run the command with a log in the temp folder; return (exit code, stdout, stderr).
    def run_cli(self, *args):
        out, err = io.StringIO(), io.StringIO()
        code = 0
        with quiet(), contextlib.redirect_stdout(out), contextlib.redirect_stderr(err):
            try:
                code = main([*args, "--root", str(self.tmp / "log")])
            except SystemExit as e:          # argparse exits on usage errors
                code = e.code
        return code, out.getvalue(), err.getvalue()

    # Measuring prints the result, how it was served, and where the report is.
    def test_measure_then_cached(self):
        p = str(self.step(holed_box(), "holed.step"))
        code, out, _ = self.run_cli(p)
        self.assertEqual(code, 0)
        self.assertIn("holed.step: 7 faces (fresh load", out)
        self.assertIn("report.md", out)
        _, out, _ = self.run_cli(p)
        self.assertIn("(cache,", out)

    # --force re-measures.
    def test_force(self):
        p = str(self.step(holed_box()))
        self.run_cli(p)
        _, out, _ = self.run_cli(p, "--force")
        self.assertIn("fresh load", out)

    # Several files at once; a bad one is reported and the exit code is 1, the rest still logged.
    def test_mixed_files(self):
        good = str(self.step(box(), "good.step"))
        code, out, err = self.run_cli(good, str(self.tmp / "missing.step"))
        self.assertEqual(code, 1)
        self.assertIn("good.step: 6 faces", out)
        self.assertIn("error: no such file", err)

    # --list shows the held parts, newest first.
    def test_list(self):
        self.run_cli(str(self.step(box(), "a.step")))
        self.run_cli(str(self.step(holed_box(), "b.step")))
        _, out, _ = self.run_cli("--list")
        self.assertLess(out.index("b.step"), out.index("a.step"))

    # --keep limits the log.
    def test_keep(self):
        for i in range(3):
            self.run_cli(str(self.step(box(10 + i), f"p{i}.step")), "--keep", "2")
        _, out, _ = self.run_cli("--list")
        self.assertNotIn("p0.step", out)

    # No files and no --list is a usage error.
    def test_usage(self):
        code, _, err = self.run_cli()
        self.assertEqual(code, 2)
        self.assertIn("give one or more STEP files", err)
