"""Smoke tests for STEP loading. Run from engine/:

    .venv/bin/python -m unittest discover tests

Tests that need the NIST samples are skipped until
scripts/fetch_samples.sh has been run.
"""
import unittest
from pathlib import Path

from gdt_engine.load import StepReadError, load_step, summarize

NIST = Path(__file__).resolve().parents[2] / "samples" / "nist" / "NIST-PMI-STEP-Files"
CTC1 = NIST / "nist_ctc_01_asme1_ap242-e1.stp"
MESH_ONLY = NIST / "nist_ftc_08_asme1_ap242-e1-tg.stp"


class LoadErrors(unittest.TestCase):
    def test_missing_file(self):
        with self.assertRaises(StepReadError):
            load_step("does/not/exist.stp")

    def test_not_step(self):
        with self.assertRaises(StepReadError):
            load_step(__file__)


@unittest.skipUnless(CTC1.exists(), "run engine/scripts/fetch_samples.sh first")
class NistSamples(unittest.TestCase):
    def test_ctc1_summary(self):
        s = summarize(CTC1)
        self.assertEqual(s["faces"], 117)
        self.assertEqual(s["surface_kinds"], {"Cone": 4, "Cylinder": 57, "Plane": 56})
        self.assertEqual(s["bbox"], {"min": [-400.0, -225.0, -100.0], "max": [400.0, 225.0, 50.0]})

    def test_same_result_twice(self):
        self.assertEqual(summarize(CTC1), summarize(CTC1))

    def test_mesh_only_refused(self):
        with self.assertRaisesRegex(StepReadError, "mesh-only"):
            load_step(MESH_ONLY)


if __name__ == "__main__":
    unittest.main()
