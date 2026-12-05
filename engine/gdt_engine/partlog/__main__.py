"""Command line for the part log.

    python -m gdt_engine.partlog PART.stp [PART2.stp ...] [--force] [--root DIR] [--keep N]
    python -m gdt_engine.partlog --list
"""
from __future__ import annotations

import argparse
import sys

from ..load import StepReadError
from .log import KEEP_DEFAULT, PartLog


# Measure each file given (or list the log); exit 0 = all ok, 1 = a file was refused.
def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(prog="python -m gdt_engine.partlog",
                                 description="Measure STEP parts and keep the last N in the part log.")
    ap.add_argument("files", nargs="*", help="STEP files to measure")
    ap.add_argument("--force", action="store_true", help="re-measure even if cached")
    ap.add_argument("--root", help="log folder (default: $GDT_PART_LOG or <repo>/part_log)")
    ap.add_argument("--keep", type=int, default=KEEP_DEFAULT, help="parts to keep (default 100)")
    ap.add_argument("--list", action="store_true", help="list the parts held, newest first")
    a = ap.parse_args(argv)
    if not a.files and not a.list:
        ap.error("give one or more STEP files, or --list")
    log = PartLog(a.root, keep=a.keep)

    status = 0
    for f in a.files:
        try:
            m = log.measure(f, force=a.force)
        except (StepReadError, OSError) as e:
            print(f"error: {e}", file=sys.stderr)
            status = 1
            continue
        how = "cache" if m.cache_hit else "fresh load"
        print(f"{m.summary['file']}: {m.summary['faces']} faces ({how}, {m.seconds:.3f} s) "
              f"-> {m.folder / 'report.md'}")
    if a.list:
        for i, e in enumerate(log.entries(), 1):
            print(f"{i:>3}  {e['file_name']:<45} {e['summary']['faces']:>5} faces  "
                  f"measured {e['times_measured']}x  last {e['last_measured']}")
    return status


# Run main() only when executed as a command, not when imported.
if __name__ == "__main__":
    raise SystemExit(main())
