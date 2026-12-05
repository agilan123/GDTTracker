"""Read a STEP file into an OpenCASCADE shape, and summarize it.

    python -m gdt_engine.load PART.stp      (run from engine/)

This is the entry point the feature recognizer (task A2) builds on. It knows
nothing about logging or caching; gdt_engine.partlog wraps it for that.
"""
from __future__ import annotations

import sys
from collections import Counter
from pathlib import Path

from OCP.BRepAdaptor import BRepAdaptor_Surface
from OCP.BRepBndLib import BRepBndLib
from OCP.Bnd import Bnd_Box
from OCP.GeomAbs import GeomAbs_SurfaceType
from OCP.IFSelect import IFSelect_RetDone
from OCP.STEPControl import STEPControl_Reader
from OCP.TopAbs import TopAbs_FACE
from OCP.TopExp import TopExp_Explorer
from OCP.TopoDS import TopoDS, TopoDS_Face, TopoDS_Shape


# Our own error type, so callers can catch "unusable file" without hiding real bugs.
class StepReadError(ValueError):
    """The file could not be read as a STEP solid with exact (B-rep) geometry."""


# Open a STEP file and return its exact geometry, or raise StepReadError saying why not.
def load_step(path: str | Path) -> TopoDS_Shape:
    """Read every root of a STEP file into one shape (a compound when the file
    holds several free shapes, e.g. NIST FTC 9). Raises StepReadError."""
    path = Path(path)
    # Check existence ourselves: a clearer message than the library's.
    if not path.is_file():
        raise StepReadError(f"no such file: {path}")
    reader = STEPControl_Reader()
    if reader.ReadFile(str(path)) != IFSelect_RetDone:
        raise StepReadError(f"not a readable STEP file: {path.name}")
    # Transfer every root, not just the first, so multi-body files lose nothing.
    reader.TransferRoots()
    shape = reader.OneShape()
    fs = [] if shape.IsNull() else faces(shape)
    if not fs:
        raise StepReadError(f"{path.name} has no faces")
    # A mesh-only file has faces, but all of them are triangles with no exact surface.
    if all(surface_kind(f) == "OtherSurface" for f in fs):
        raise StepReadError(f"{path.name} is mesh-only (tessellated STEP); "
                            "export it with exact B-rep geometry instead")
    return shape


# List a shape's faces in a fixed order; later tasks number faces 1..N by it.
def faces(shape: TopoDS_Shape) -> list[TopoDS_Face]:
    """Faces in TopExp_Explorer order. The order must never change: the UI uses
    face numbers to highlight faces."""
    out = []
    exp = TopExp_Explorer(shape, TopAbs_FACE)
    while exp.More():
        # The explorer yields generic shapes; cast each one to a face.
        out.append(TopoDS.Face(exp.Current()))
        exp.Next()
    return out


# The smallest X/Y/Z-aligned box around the part, as (min corner, max corner).
def bounding_box(shape: TopoDS_Shape) -> tuple[tuple[float, ...], tuple[float, ...]]:
    """Tight box: union of each face's optimal box. Plain BRepBndLib.Add can
    leave slack (an earlier prototype saw a box far larger than the part);
    on a freshly loaded CTC 1 both methods agree."""
    box = Bnd_Box()
    for f in faces(shape):
        BRepBndLib.AddOptimal_s(f, box, True, False)
    if box.IsVoid():
        raise StepReadError("shape has an empty bounding box")
    # Bnd_Box.Get() doesn't work in the Python bindings; read the corners instead.
    lo, hi = box.CornerMin(), box.CornerMax()
    return (lo.X(), lo.Y(), lo.Z()), (hi.X(), hi.Y(), hi.Z())


# The kind of surface a face lies on, as a plain word like "Plane" or "Cylinder".
def surface_kind(face: TopoDS_Face) -> str:
    """'Plane', 'Cylinder', 'BSplineSurface', ... (GeomAbs name without prefix)."""
    t = BRepAdaptor_Surface(face).GetType()
    return GeomAbs_SurfaceType(t).name.removeprefix("GeomAbs_")


# Load a file and describe it: face count, faces per surface type, bounding box.
def summarize(path: str | Path) -> dict:
    shape = load_step(path)
    fs = faces(shape)
    lo, hi = bounding_box(shape)
    kinds = Counter(surface_kind(f) for f in fs)
    # Sorted keys and rounded numbers, so the same file always gives identical output.
    return {
        "file": Path(path).name,
        "faces": len(fs),
        "surface_kinds": dict(sorted(kinds.items())),
        "bbox": {"min": [round(v, 3) for v in lo], "max": [round(v, 3) for v in hi]},
    }


# Command-line entry: print a summary; exit 0 = ok, 1 = file refused, 2 = wrong usage.
def main(argv: list[str]) -> int:
    if len(argv) != 1:
        print("usage: python -m gdt_engine.load PART.stp", file=sys.stderr)
        return 2
    try:
        s = summarize(argv[0])
    except StepReadError as e:
        print(f"error: {e}", file=sys.stderr)
        return 1
    print(f"{s['file']}: {s['faces']} faces")
    for k, n in s["surface_kinds"].items():
        print(f"  {k:<16}{n}")
    print(f"  bbox min {s['bbox']['min']}  max {s['bbox']['max']}")
    return 0


# Run main() only when executed as a command, not when imported.
if __name__ == "__main__":
    raise SystemExit(main(sys.argv[1:]))
