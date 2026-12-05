"""Measure one STEP file with the loader, timing each stage. Used on a cache miss."""
from __future__ import annotations

import math
import time
from pathlib import Path

from OCP.BRepAdaptor import BRepAdaptor_Surface
from OCP.BRepGProp import BRepGProp
from OCP.GProp import GProp_GProps

from ..load import bounding_box, faces, load_step, surface_kind

# Bump when what measure_step returns changes, so old cache entries get re-measured.
LOADER_VERSION = 1


# Round to fixed decimals so float noise never changes stored results (+0.0 turns -0.0 into 0.0).
def _r(v: float, n: int = 3) -> float:
    return round(v, n) + 0.0


# A point or direction as three rounded numbers.
def _xyz(p, n: int = 4) -> list[float]:
    return [_r(p.X(), n), _r(p.Y(), n), _r(p.Z(), n)]


# One row of the face table: number, surface type, area, and the numbers defining its surface.
def face_info(index: int, face) -> dict:
    """Directions are the surface's own axis and don't say which side is
    material; working that out is A2's job."""
    kind = surface_kind(face)
    props = GProp_GProps()
    BRepGProp.SurfaceProperties_s(face, props)
    row = {"face": index, "kind": kind, "area_mm2": _r(props.Mass(), 2)}
    s = BRepAdaptor_Surface(face)
    if kind == "Plane":
        ax = s.Plane().Axis()
        row.update(normal=_xyz(ax.Direction()), point=_xyz(ax.Location()))
    elif kind == "Cylinder":
        c = s.Cylinder()
        row.update(radius=_r(c.Radius()), axis=_xyz(c.Axis().Direction()),
                   axis_point=_xyz(c.Axis().Location()))
    elif kind == "Cone":
        c = s.Cone()
        # Kept as OpenCASCADE gives it: the sign says whether the cone narrows along its axis.
        row.update(ref_radius=_r(c.RefRadius()), half_angle_deg=_r(math.degrees(c.SemiAngle())),
                   axis=_xyz(c.Axis().Direction()))
    elif kind == "Sphere":
        sp = s.Sphere()
        row.update(radius=_r(sp.Radius()), center=_xyz(sp.Location()))
    elif kind == "Torus":
        t = s.Torus()
        row.update(major_radius=_r(t.MajorRadius()), minor_radius=_r(t.MinorRadius()),
                   axis=_xyz(t.Axis().Direction()))
    return row


# Load a STEP file and return its summary, face table, and seconds spent in each stage.
def measure_step(path: str | Path) -> dict:
    """Returns {"summary", "faces", "timings"}. "summary" equals
    load.summarize(path). Raises load.StepReadError for unusable files."""
    path = Path(path)
    t = {}
    t0 = time.perf_counter()
    shape = load_step(path)
    t["load_step_s"] = time.perf_counter() - t0

    t1 = time.perf_counter()
    fs = faces(shape)
    t["faces_s"] = time.perf_counter() - t1

    t1 = time.perf_counter()
    table = [face_info(i, f) for i, f in enumerate(fs, 1)]
    t["face_table_s"] = time.perf_counter() - t1

    t1 = time.perf_counter()
    lo, hi = bounding_box(shape)
    t["bounding_box_s"] = time.perf_counter() - t1
    t["total_s"] = time.perf_counter() - t0

    # Count surface types from the table, so each face is classified only once.
    kinds: dict[str, int] = {}
    for row in table:
        kinds[row["kind"]] = kinds.get(row["kind"], 0) + 1
    summary = {
        "file": path.name,
        "faces": len(fs),
        "surface_kinds": dict(sorted(kinds.items())),
        "bbox": {"min": [_r(v) for v in lo], "max": [_r(v) for v in hi]},
    }
    return {"summary": summary, "faces": table,
            "timings": {k: round(v, 4) for k, v in t.items()}}
