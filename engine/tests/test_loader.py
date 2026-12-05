"""Unit tests for the loader (gdt_engine.load). Run from engine/:

    .venv/bin/python -m unittest discover tests
"""
import contextlib
import io
import unittest
from pathlib import Path

from OCP.TopAbs import TopAbs_COMPOUND, TopAbs_FACE
from OCP.TopoDS import TopoDS_Face, TopoDS_Shape

from gdt_engine import load
from gdt_engine.load import StepReadError, bounding_box, faces, load_step, summarize, surface_kind
from helpers import (CTC1, MESH_ONLY, NIST, TempDirTest, box, cone, cylinder, holed_box, needs_nist,
                     quiet, sphere, torus, vertex)


# load_step() refuses everything it can't use, with a message naming the problem.
class LoadStepRefuses(TempDirTest):

    # A path that doesn't exist.
    def test_missing_file(self):
        with self.assertRaisesRegex(StepReadError, "no such file"):
            load_step(self.tmp / "nope.stp")

    # A folder is not a file.
    def test_directory(self):
        with self.assertRaisesRegex(StepReadError, "no such file"):
            load_step(self.tmp)

    # A zero-byte file.
    def test_empty_file(self):
        p = self.tmp / "empty.step"
        p.write_text("")
        with quiet(), self.assertRaisesRegex(StepReadError, "not a readable STEP file: empty.step"):
            load_step(p)

    # A text file that isn't STEP at all.
    def test_not_step_text(self):
        p = self.tmp / "notes.step"
        p.write_text("hello, this is not CAD\n")
        with quiet(), self.assertRaisesRegex(StepReadError, "not a readable STEP file"):
            load_step(p)

    # Random binary bytes.
    def test_binary_garbage(self):
        p = self.tmp / "junk.stp"
        p.write_bytes(bytes(range(256)) * 10)
        with quiet(), self.assertRaises(StepReadError):
            load_step(p)

    # A real STEP file cut off halfway (e.g. an interrupted download).
    def test_truncated_step(self):
        full = self.step(box()).read_text()
        p = self.tmp / "trunc.step"
        p.write_text(full[: len(full) // 2])
        with quiet(), self.assertRaisesRegex(StepReadError, "not a readable STEP file"):
            load_step(p)

    # Valid STEP syntax, but no geometry inside.
    def test_header_only_step(self):
        p = self.tmp / "hdr.step"
        p.write_text("ISO-10303-21;\nHEADER;\nENDSEC;\nDATA;\nENDSEC;\nEND-ISO-10303-21;\n")
        with quiet(), self.assertRaisesRegex(StepReadError, "has no faces"):
            load_step(p)

    # Valid STEP holding only a point: geometry, but no faces.
    def test_no_faces(self):
        with quiet(), self.assertRaisesRegex(StepReadError, "vertex.step has no faces"):
            load_step(self.step(vertex(), "vertex.step"))

    # Mesh-only STEP (every face a triangle soup) is refused with advice.
    @needs_nist
    def test_mesh_only(self):
        with quiet(), self.assertRaisesRegex(StepReadError, "mesh-only .*export it with exact B-rep"):
            load_step(MESH_ONLY)

    # The error type is a ValueError, so generic "bad input" handlers also catch it.
    def test_error_is_value_error(self):
        self.assertTrue(issubclass(StepReadError, ValueError))


# load_step() on files it should accept.
class LoadStepAccepts(TempDirTest):

    # A string path and a Path object both work.
    def test_str_and_path(self):
        p = self.step(box())
        self.assertIsInstance(load_step(str(p)), TopoDS_Shape)
        self.assertIsInstance(load_step(p), TopoDS_Shape)

    # The returned shape is not empty and holds the expected faces.
    def test_box_has_six_faces(self):
        s = load_step(self.step(box()))
        self.assertFalse(s.IsNull())
        self.assertEqual(len(faces(s)), 6)

    # Both STEP extensions, and an upper-case one, are fine (the reader checks content, not name).
    def test_extensions(self):
        for name in ("a.step", "b.stp", "c.STP"):
            self.assertEqual(len(faces(load_step(self.step(box(), name)))), 6, name)

    # The geometry survives the write/read round trip exactly.
    def test_round_trip_geometry(self):
        s = load_step(self.step(holed_box()))
        lo, hi = bounding_box(s)
        for got, want in zip(lo + hi, (0, 0, 0, 10, 20, 30)):
            self.assertAlmostEqual(got, want, places=6)

    # Paths with spaces and non-ASCII characters load.
    def test_unusual_path(self):
        d = self.tmp / "my parts" / "pièce"
        d.mkdir(parents=True)
        self.assertEqual(len(faces(load_step(self.step(box(), "my parts/pièce/block one.step")))), 6)


# faces(): every face, as faces, in a fixed order.
class Faces(TempDirTest):

    # Face counts for each primitive shape.
    def test_counts(self):
        cases = {"box": (box(), 6), "cylinder": (cylinder(), 3), "holed": (holed_box(), 7),
                 "sphere": (sphere(), 1), "cone": (cone(), 3), "torus": (torus(), 1)}
        for name, (shape, n) in cases.items():
            self.assertEqual(len(faces(load_step(self.step(shape, f"{name}.step")))), n, name)

    # Every item is a real face object.
    def test_items_are_faces(self):
        for f in faces(load_step(self.step(holed_box()))):
            self.assertIsInstance(f, TopoDS_Face)
            self.assertEqual(f.ShapeType(), TopAbs_FACE)

    # The same file always gives the faces in the same order (face numbers must be stable).
    def test_order_is_stable(self):
        p = self.step(holed_box())
        runs = [[surface_kind(f) for f in faces(load_step(p))] for _ in range(3)]
        self.assertEqual(runs[0], runs[1])
        self.assertEqual(runs[1], runs[2])

    # A shape with no faces gives an empty list, not an error.
    def test_no_faces_is_empty_list(self):
        self.assertEqual(faces(vertex()), [])

    # Works on a shape built in memory too, not only one read from a file.
    def test_in_memory_shape(self):
        self.assertEqual(len(faces(box())), 6)


# surface_kind(): the right word for each surface type.
class SurfaceKind(TempDirTest):

    # Each primitive reports the surface types it's made of.
    def test_primitive_kinds(self):
        cases = {"box": {"Plane": 6}, "cylinder": {"Cylinder": 1, "Plane": 2},
                 "sphere": {"Sphere": 1}, "cone": {"Cone": 1, "Plane": 2}, "torus": {"Torus": 1}}
        shapes = {"box": box(), "cylinder": cylinder(), "sphere": sphere(), "cone": cone(), "torus": torus()}
        for name, want in cases.items():
            got: dict[str, int] = {}
            for f in faces(shapes[name]):
                got[surface_kind(f)] = got.get(surface_kind(f), 0) + 1
            self.assertEqual(got, want, name)

    # The name has no "GeomAbs_" prefix.
    def test_no_prefix(self):
        self.assertEqual(surface_kind(faces(box())[0]), "Plane")


# bounding_box(): tight, correct, and refuses empty shapes.
class BoundingBox(TempDirTest):

    # A box at the origin.
    def test_box(self):
        lo, hi = bounding_box(box(10, 20, 30))
        for got, want in zip(lo + hi, (0, 0, 0, 10, 20, 30)):
            self.assertAlmostEqual(got, want, places=6)

    # A cylinder is centred on its axis, so its box has negative minimums.
    def test_cylinder_tight(self):
        lo, hi = bounding_box(cylinder(5, 12))
        for got, want in zip(lo + hi, (-5, -5, 0, 5, 5, 12)):
            self.assertAlmostEqual(got, want, places=6)

    # A sphere's box is exactly its diameter: no slack added.
    def test_sphere_tight(self):
        lo, hi = bounding_box(sphere())
        for got, want in zip(lo + hi, (-4, -4, -4, 4, 4, 4)):
            self.assertAlmostEqual(got, want, places=6)

    # A shape with no faces has no box.
    def test_empty_shape_raises(self):
        with self.assertRaisesRegex(StepReadError, "empty bounding box"):
            bounding_box(vertex())

    # Returns two 3-number tuples.
    def test_shape_of_result(self):
        lo, hi = bounding_box(box())
        self.assertEqual((len(lo), len(hi)), (3, 3))


# summarize(): the summary dictionary.
class Summarize(TempDirTest):

    # Exact output for the holed block.
    def test_holed_box(self):
        p = self.step(holed_box(), "holed.step")
        self.assertEqual(summarize(p), {
            "file": "holed.step", "faces": 7,
            "surface_kinds": {"Cylinder": 1, "Plane": 6},
            "bbox": {"min": [0.0, 0.0, 0.0], "max": [10.0, 20.0, 30.0]},
        })

    # Surface kinds are listed alphabetically, whatever order the faces come in.
    def test_kinds_sorted(self):
        kinds = list(summarize(self.step(cone())).keys())
        self.assertEqual(kinds, ["file", "faces", "surface_kinds", "bbox"])
        names = list(summarize(self.step(cone())).get("surface_kinds"))
        self.assertEqual(names, sorted(names))

    # Box numbers are rounded to 3 decimals.
    def test_rounding(self):
        s = summarize(self.step(box(10.12345, 1, 1)))
        self.assertEqual(s["bbox"]["max"][0], 10.123)

    # The same file twice gives identical output.
    def test_deterministic(self):
        p = self.step(holed_box())
        self.assertEqual(summarize(p), summarize(p))

    # Refusals pass straight through.
    def test_propagates_errors(self):
        with self.assertRaises(StepReadError):
            summarize(self.tmp / "missing.step")


# main(): the command line, its output and exit codes.
class CommandLine(TempDirTest):

    # Run main() and capture what it prints.
    def run_main(self, argv):
        out, err = io.StringIO(), io.StringIO()
        with quiet(), contextlib.redirect_stdout(out), contextlib.redirect_stderr(err):
            code = load.main(argv)
        return code, out.getvalue(), err.getvalue()

    # Success prints the summary and exits 0.
    def test_success(self):
        code, out, _ = self.run_main([str(self.step(holed_box(), "holed.step"))])
        self.assertEqual(code, 0)
        self.assertIn("holed.step: 7 faces", out)
        self.assertIn("Cylinder        1", out)
        self.assertIn("bbox min [0.0, 0.0, 0.0]  max [10.0, 20.0, 30.0]", out)

    # A refused file prints "error:" and exits 1.
    def test_refused(self):
        code, out, err = self.run_main([str(self.tmp / "nope.stp")])
        self.assertEqual((code, out), (1, ""))
        self.assertIn("error: no such file", err)

    # No arguments, or too many, prints usage and exits 2.
    def test_usage(self):
        for argv in ([], ["a.stp", "b.stp"]):
            code, _, err = self.run_main(argv)
            self.assertEqual(code, 2)
            self.assertIn("usage:", err)


# The NIST test parts: real files from real CAD systems.
@needs_nist
class NistSamples(unittest.TestCase):

    # CTC 1's exact summary.
    def test_ctc1_summary(self):
        self.assertEqual(summarize(CTC1), {
            "file": CTC1.name, "faces": 117,
            "surface_kinds": {"Cone": 4, "Cylinder": 57, "Plane": 56},
            "bbox": {"min": [-400.0, -225.0, -100.0], "max": [400.0, 225.0, 50.0]},
        })

    # A real part loads as a compound shape (several bodies may be inside).
    def test_ctc1_is_compound(self):
        self.assertEqual(load_step(CTC1).ShapeType(), TopAbs_COMPOUND)

    # Face order on a real part is the same on every load.
    def test_ctc1_order_stable(self):
        a = [surface_kind(f) for f in faces(load_step(CTC1))]
        b = [surface_kind(f) for f in faces(load_step(CTC1))]
        self.assertEqual(a, b)

    # Every exact-geometry NIST file loads; only the mesh-only one is refused.
    def test_every_sample(self):
        refused = []
        for p in sorted(NIST.rglob("*.stp")):
            try:
                with quiet():
                    load_step(p)
            except StepReadError:
                refused.append(p.name)
        self.assertEqual(refused, [MESH_ONLY.name])


if __name__ == "__main__":
    unittest.main()
