"""PartLog: measure a part (or reuse the cached result) and keep the last 100 on disk."""
from __future__ import annotations

import hashlib
import json
import os
import platform
import re
import shutil
import sys
import threading
import time
from dataclasses import dataclass
from datetime import datetime
from importlib import metadata
from pathlib import Path
from typing import Callable

from ..load import StepReadError
from . import report
from .measure import LOADER_VERSION, measure_step
from .store import Store

KEEP_DEFAULT = 100
# Runs remembered per part, so a part measured thousands of times stays small.
RUN_HISTORY = 50
REPO_ROOT = Path(__file__).resolve().parents[3]


# Where the log lives: $GDT_PART_LOG if set, else part_log/ at the repo root.
def default_root() -> Path:
    return Path(os.environ.get("GDT_PART_LOG") or REPO_ROOT / "part_log")


# The current local time with its UTC offset, e.g. 2026-12-05T16:40:12-06:00.
def now_iso() -> str:
    return datetime.now().astimezone().isoformat(timespec="seconds")


# Fingerprint of the file's bytes: same content means same part, whatever its name or folder.
def sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        # Read in 1 MB chunks, so huge files don't fill memory.
        for chunk in iter(lambda: f.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()


# A file name made safe for a folder name: anything unusual becomes "_".
def slug(stem: str) -> str:
    return re.sub(r"[^A-Za-z0-9._-]+", "_", stem).strip("_.") or "part"


# The software versions a measurement was made with, so old results can be explained.
def versions() -> dict:
    try:
        ocp = metadata.version("cadquery-ocp")
    except metadata.PackageNotFoundError:
        ocp = "unknown"
    return {"loader": LOADER_VERSION, "cadquery_ocp": ocp,
            "python": sys.version.split()[0], "platform": platform.platform(terse=True)}


@dataclass
class Measurement:
    """What PartLog.measure returns."""
    entry: dict          # everything stored about the part (what cache.pkl holds for it)
    cache_hit: bool      # True if served from cache without loading the file
    seconds: float       # wall time of this call, hit or miss
    folder: Path         # the part's human-readable folder

    # Shortcut to the loader's summary for this part.
    @property
    def summary(self) -> dict:
        return self.entry["summary"]


class PartLog:
    """Keeps the `keep` most recently measured parts.

    Recency is a counter stored in the cache, not a clock, so two measurements in
    the same second still have a definite order."""

    # Set up a log; `measure` is swappable so tests and future tasks can plug in their own.
    def __init__(self, root: str | Path | None = None, keep: int = KEEP_DEFAULT,
                 measure: Callable[[Path], dict] = measure_step,
                 clock: Callable[[], str] = now_iso):
        if keep < 1:
            raise ValueError("keep must be at least 1")
        self.root = Path(root) if root else default_root()
        self.keep = keep
        self._measure = measure
        self._clock = clock
        self.store = Store(self.root / "cache.pkl")
        # One measurement at a time per log object, so threads can't interleave cache writes.
        self._lock = threading.Lock()

    # Measure a STEP file, reusing the cached result if the same content was measured before.
    def measure(self, path: str | Path, force: bool = False) -> Measurement:
        """force=True re-measures even on a cache hit. Unusable files raise
        load.StepReadError and leave the log untouched."""
        path = Path(path)
        t0 = time.perf_counter()
        # Same message as the loader's, raised before hashing a file that isn't there.
        if not path.is_file():
            raise StepReadError(f"no such file: {path}")
        sha = sha256_file(path)
        with self._lock:
            data = self.store.load()
            entries = data["entries"]
            old = entries.get(sha)
            # A hit needs the same content and the same loader version (old results may be stale).
            hit = not force and old is not None and old["loader_version"] == LOADER_VERSION
            evicted: list[dict] = []
            if hit:
                e = old
                e["cache_hits"] += 1
            else:
                result = self._measure(path)        # may raise: then nothing is written
                # A new part arriving at a full log first removes the least recently measured one.
                if old is None:
                    while len(entries) >= self.keep:
                        evicted.append(entries.pop(self._least_recent(entries)))
                e = self._new_entry(sha, path, result, old)
            now = self._clock()
            data["seq"] += 1
            e["seq"] = data["seq"]
            e["source_path"] = str(path.resolve())
            e["last_measured"] = now
            e["times_measured"] += 1
            seconds = round(time.perf_counter() - t0, 4)
            e["runs"] = (e["runs"] + [{"at": now, "cache_hit": hit, "seconds": seconds}])[-RUN_HISTORY:]
            entries[sha] = e
            # Write the part's folder before the cache, so the cache never points at a missing copy.
            folder = self._write_part(e, path, copy=not hit)
            self.store.save(data)
            for gone in evicted:
                shutil.rmtree(self.root / gone["folder"], ignore_errors=True)
            self._write_index(entries)
        return Measurement(entry=e, cache_hit=hit, seconds=seconds, folder=folder)

    # Every held entry, most recently measured first.
    def entries(self) -> list[dict]:
        with self._lock:
            return self._newest_first(self.store.load()["entries"])

    # Absolute path of the saved STEP copy for an entry.
    def part_file(self, entry: dict) -> Path:
        return self.root / entry["part_file"]

    # -- internals ------------------------------------------------------------

    # Build the stored record for a freshly measured part, keeping history if it was seen before.
    def _new_entry(self, sha: str, path: Path, result: dict, old: dict | None) -> dict:
        old = old or {}
        # Keep an existing folder name, so re-measuring never orphans a folder.
        folder = old.get("folder") or f"parts/{slug(path.stem)}-{sha[:8]}"
        file_name = old.get("file_name") or path.name
        return {
            "sha256": sha,
            "file_name": file_name,
            # The cache stores where the copy is, relative to the log root, never the file's bytes.
            "part_file": f"{folder}/{file_name}",
            "folder": folder,
            "size_bytes": path.stat().st_size,
            "first_measured": old.get("first_measured") or self._clock(),
            "fresh_measured": self._clock(),
            "times_measured": old.get("times_measured", 0),
            "cache_hits": old.get("cache_hits", 0),
            "runs": old.get("runs", []),
            "loader_version": LOADER_VERSION,
            "versions": versions(),
            "summary": result["summary"],
            "faces": result["faces"],
            "timings": result["timings"],
        }

    # Write report.md, summary.json and (when needed) the STEP copy into the part's folder.
    def _write_part(self, e: dict, source: Path, copy: bool) -> Path:
        folder = self.root / e["folder"]
        folder.mkdir(parents=True, exist_ok=True)
        part = self.root / e["part_file"]
        # Copy on a fresh measurement, or if someone deleted the copy since.
        if copy or not part.exists():
            shutil.copy2(source, part)
        _write_text(folder / "summary.json", json.dumps(report.summary_doc(e), indent=2) + "\n")
        _write_text(folder / "report.md", report.part_report(e, RUN_HISTORY))
        return folder

    # Rewrite the log's README.md index.
    def _write_index(self, entries: dict[str, dict]) -> None:
        _write_text(self.root / "README.md",
                    report.index(self._newest_first(entries), self.keep, self._clock()))

    # The hash of the entry measured longest ago (lowest counter).
    @staticmethod
    def _least_recent(entries: dict[str, dict]) -> str:
        return min(entries.values(), key=lambda e: e["seq"])["sha256"]

    # Entries sorted from most to least recently measured.
    @staticmethod
    def _newest_first(entries: dict[str, dict]) -> list[dict]:
        return sorted(entries.values(), key=lambda e: e["seq"], reverse=True)


# Write a text file via a temp file and rename, so readers never see half a file.
def _write_text(path: Path, text: str) -> None:
    tmp = path.with_name(path.name + ".tmp")
    tmp.write_text(text, encoding="utf-8")
    tmp.replace(path)
