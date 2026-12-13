"""Unit tests for gdt_engine.partlog.measure: the timed measurement and face table."""
import unittest

from gdt_engine.load import StepReadError, faces, summarize
from gdt_engine.partlog.measure import face_info, measure_step
from helpers import CTC1, TempDirTest, box, cone, cylinder, holed_box, needs_nist, sphere, torus


# measure_step(): results, face table and timings.
class MeasureStep(TempDirTest):

    # The summary is exactly what the loader's summarize() gives.
    def test_summary_matches_loader(self):
        p = self.step(holed_box())
        self.assertEqual(measure_step(p)["summary"], summarize(p))

    # One face-table row per face, numbered 1..N in faces() order.
    def test_face_rows(self):
        m = measure_step(self.step(holed_box()))
        self.assertEqual([r["face"] for r in m["faces"]], list(range(1, 8)))
        self.assertEqual(sum(1 for r in m["faces"] if r["kind"] == "Cylinder"), 1)

    # Every stage is timed, non-negative, and the stages fit inside the total.
    def test_timings(self):
        t = measure_step(self.step(box()))["timings"]
        self.assertEqual(set(t), {"load_step_s", "faces_s", "face_table_s", "bounding_box_s", "total_s"})
        self.assertTrue(all(v >= 0 for v in t.values()))
        parts = t["load_step_s"] + t["faces_s"] + t["face_table_s"] + t["bounding_box_s"]
        self.assertLessEqual(parts, t["total_s"] + 0.001)

    # Results (not timings) are identical on every run.
    def test_deterministic(self):
        p = self.step(holed_box())
        a, b = measure_step(p), measure_step(p)
        self.assertEqual((a["summary"], a["faces"]), (b["summary"], b["faces"]))

    # Unusable files raise the loader's error.
    def test_refuses(self):
        with self.assertRaises(StepReadError):
            measure_step(self.tmp / "missing.step")


# face_info(): one row's numbers for each surface type.
class FaceInfo(TempDirTest):

    # Find the first face of a kind and describe it.
    def row(self, shape, kind):
        for i, f in enumerate(faces(shape), 1):
            info = face_info(i, f)
            if info["kind"] == kind:
                return info
        self.fail(f"no {kind} face")

    # A plane: area, normal and a point on it.
    def test_plane(self):
        r = self.row(box(10, 20, 30), "Plane")
        self.assertIn(r["area_mm2"], (200.0, 300.0, 600.0))
        self.assertEqual(sorted(abs(v) for v in r["normal"]), [0.0, 0.0, 1.0])
        self.assertEqual(len(r["point"]), 3)

    # A cylinder: radius, axis direction, a point on the axis, and area 2πrh.
    def test_cylinder(self):
        r = self.row(holed_box(), "Cylinder")
        self.assertEqual(r["radius"], 2.5)
        self.assertEqual(r["axis"], [0.0, 0.0, 1.0])
        self.assertEqual(r["axis_point"][:2], [5.0, 10.0])
        self.assertAlmostEqual(r["area_mm2"], 2 * 3.141592653589793 * 2.5 * 30, places=1)

    # A cone: reference radius and half-angle in degrees. The angle's sign depends on which
    # way the stored axis points (it differs before and after a STEP round trip), so compare its size.
    def test_cone(self):
        r = self.row(cone(), "Cone")
        self.assertEqual(r["ref_radius"], 5.0)
        self.assertAlmostEqual(abs(r["half_angle_deg"]), 20.556, places=2)

    # A sphere: radius and centre, area 4πr².
    def test_sphere(self):
        r = self.row(sphere(), "Sphere")
        self.assertEqual((r["radius"], r["center"]), (4.0, [0.0, 0.0, 0.0]))
        self.assertAlmostEqual(r["area_mm2"], 4 * 3.141592653589793 * 16, places=1)

    # A torus: both radii.
    def test_torus(self):
        r = self.row(torus(), "Torus")
        self.assertEqual((r["major_radius"], r["minor_radius"]), (10.0, 2.0))

    # Rounded numbers never show up as -0.0.
    def test_no_negative_zero(self):
        for f in faces(cylinder()):
            for v in face_info(1, f).values():
                for x in (v if isinstance(v, list) else [v]):
                    if isinstance(x, float) and x == 0:
                        self.assertEqual(str(x), "0.0")


# The real CTC 1 part.
@needs_nist
class NistMeasure(unittest.TestCase):

    # The face table covers all 117 faces and its kinds add up to the summary.
    def test_ctc1(self):
        m = measure_step(CTC1)
        self.assertEqual(len(m["faces"]), 117)
        counts: dict[str, int] = {}
        for r in m["faces"]:
            counts[r["kind"]] = counts.get(r["kind"], 0) + 1
        self.assertEqual(counts, m["summary"]["surface_kinds"])
        # The Ø25 holes show up as radius-12.5 cylinders.
        self.assertIn(12.5, {r.get("radius") for r in m["faces"]})


if __name__ == "__main__":
    unittest.main()
