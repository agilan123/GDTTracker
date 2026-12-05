"""Shared test helpers: synthetic STEP parts, temp folders, quieting OpenCASCADE."""
from __future__ import annotations

import contextlib
import ctypes
import os
import shutil
import sys
import tempfile
import unittest
from pathlib import Path

from OCP.BRepAlgoAPI import BRepAlgoAPI_Cut
from OCP.BRepBuilderAPI import BRepBuilderAPI_MakeVertex
from OCP.BRepPrimAPI import (BRepPrimAPI_MakeBox, BRepPrimAPI_MakeCone, BRepPrimAPI_MakeCylinder,
                             BRepPrimAPI_MakeSphere, BRepPrimAPI_MakeTorus)
from OCP.gp import gp_Ax2, gp_Dir, gp_Pnt
from OCP.IFSelect import IFSelect_RetDone
from OCP.STEPControl import STEPControl_AsIs, STEPControl_Writer

# The NIST sample folder; tests that need it skip when it hasn't been downloaded.
NIST = Path(__file__).resolve().parents[2] / "samples" / "nist" / "NIST-PMI-STEP-Files"
CTC1 = NIST / "nist_ctc_01_asme1_ap242-e1.stp"
MESH_ONLY = NIST / "nist_ftc_08_asme1_ap242-e1-tg.stp"
HAVE_NIST = CTC1.exists() and MESH_ONLY.exists()
needs_nist = unittest.skipUnless(HAVE_NIST, "run engine/scripts/fetch_samples.sh first")


# The C library, to flush C/C++ output buffers (OpenCASCADE writes through them, not through Python).
_libc = ctypes.CDLL(None)


# Silence OpenCASCADE's C++ banners by redirecting the real stdout/stderr file descriptors.
@contextlib.contextmanager
def quiet():
    sys.stdout.flush()
    sys.stderr.flush()
    saved = [os.dup(1), os.dup(2)]
    with open(os.devnull, "w") as null:
        os.dup2(null.fileno(), 1)
        os.dup2(null.fileno(), 2)
        try:
            yield
        finally:
            # Flush buffered C output into /dev/null before putting the real streams back.
            _libc.fflush(None)
            os.dup2(saved[0], 1)
            os.dup2(saved[1], 2)
            for fd in saved:
                os.close(fd)


# Write a shape to a STEP file and return the path.
def write_step(shape, path: Path) -> Path:
    w = STEPControl_Writer()
    with quiet():
        w.Transfer(shape, STEPControl_AsIs)
        ok = w.Write(str(path))
    assert ok == IFSelect_RetDone, f"could not write {path}"
    return path


# A dx × dy × dz block with one corner at the origin: 6 planar faces.
def box(dx=10.0, dy=20.0, dz=30.0):
    return BRepPrimAPI_MakeBox(dx, dy, dz).Shape()


# A cylinder of radius r and height h standing on the origin: 1 cylinder + 2 planes.
def cylinder(r=5.0, h=12.0):
    return BRepPrimAPI_MakeCylinder(r, h).Shape()


# The 10 × 20 × 30 block with a Ø5 through-hole along Z at (5, 10): 6 planes + 1 cylinder.
def holed_box():
    hole = BRepPrimAPI_MakeCylinder(gp_Ax2(gp_Pnt(5, 10, 0), gp_Dir(0, 0, 1)), 2.5, 30).Shape()
    return BRepAlgoAPI_Cut(box(), hole).Shape()


# A sphere of radius 4 at the origin: 1 spherical face.
def sphere():
    return BRepPrimAPI_MakeSphere(4).Shape()


# A truncated cone (radius 5 to 2, height 8): 1 cone + 2 planes.
def cone():
    return BRepPrimAPI_MakeCone(5, 2, 8).Shape()


# A ring (major radius 10, tube radius 2): 1 toroidal face.
def torus():
    return BRepPrimAPI_MakeTorus(10, 2).Shape()


# A single point: valid STEP with no faces at all.
def vertex():
    return BRepBuilderAPI_MakeVertex(gp_Pnt(1, 2, 3)).Shape()


class TempDirTest(unittest.TestCase):
    """Gives each test a fresh temp folder in self.tmp, deleted afterwards."""

    # Make the folder before each test.
    def setUp(self):
        self.tmp = Path(tempfile.mkdtemp(prefix="gdt-test-"))

    # Delete it after each test, pass or fail.
    def tearDown(self):
        shutil.rmtree(self.tmp, ignore_errors=True)

    # Write a shape into the temp folder as a STEP file.
    def step(self, shape, name="part.step") -> Path:
        return write_step(shape, self.tmp / name)
