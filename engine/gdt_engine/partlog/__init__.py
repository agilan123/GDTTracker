"""Part log: remembers the last 100 parts measured, with metrics and a cache.

A separate component from the loader: the loader never imports it, and the log
only needs a "measure this file" function (by default, measure_step).

    from gdt_engine.partlog import PartLog
    m = PartLog().measure("part.stp")      # m.summary, m.cache_hit, m.seconds, m.folder

    python -m gdt_engine.partlog PART.stp [...]   (command line)

On disk (default <repo>/part_log, or $GDT_PART_LOG):

    part_log/
      cache.pkl                  results + metrics for every held part; paths, never file contents
      README.md                  index: parts held, newest first, plus totals
      parts/<stem>-<sha8>/
        report.md                metrics, summary, bounding box, every face, run history
        summary.json             the same results as JSON
        <original file name>     copy of the measured STEP file (cache.pkl points here)
"""
from .log import KEEP_DEFAULT, Measurement, PartLog, default_root
from .measure import LOADER_VERSION, face_info, measure_step

__all__ = ["PartLog", "Measurement", "default_root", "KEEP_DEFAULT",
           "measure_step", "face_info", "LOADER_VERSION"]
