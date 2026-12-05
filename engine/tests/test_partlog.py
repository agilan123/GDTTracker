"""Unit tests for gdt_engine.partlog.PartLog: caching, metrics, eviction, files on disk."""
import json
import os
import pickle
import threading
from pathlib import Path
from unittest import mock

from gdt_engine.load import StepReadError
from gdt_engine.partlog import PartLog, default_root, measure_step
from gdt_engine.partlog import log as log_module
from gdt_engine.partlog import measure as measure_module
from helpers import CTC1, TempDirTest, box, cylinder, holed_box, needs_nist


# Wraps measure_step and counts calls, so tests can tell a cache hit (no call) from a miss.
class CountingMeasure:
    def __init__(self):
        self.calls = 0
        self._lock = threading.Lock()

    # Count, then measure for real.
    def __call__(self, path):
        with self._lock:
            self.calls += 1
        return measure_step(path)


# A clock that returns a new, increasing timestamp on every call.
class FakeClock:
    def __init__(self):
        self.n = 0

    # 2026-12-05T10:00:00+00:00, then +1 second each call.
    def __call__(self):
        self.n += 1
        return f"2026-12-05T10:{self.n // 60:02d}:{self.n % 60:02d}+00:00"


class PartLogTest(TempDirTest):

    # A log in the temp folder with a counting measurer and a fake clock.
    def setUp(self):
        super().setUp()
        self.root = self.tmp / "part_log"
        self.measure_fn = CountingMeasure()
        self.log = self.make_log()

    # Build a log over the same folder (a new object, as a new process would).
    def make_log(self, keep=100):
        return PartLog(self.root, keep=keep, measure=self.measure_fn, clock=FakeClock())

    # Write n distinct parts (blocks of different lengths) and return their paths.
    def parts(self, n):
        return [self.step(box(10 + i, 20, 30), f"block{i}.step") for i in range(n)]

    # The raw pickle content, as stored on disk.
    def raw_cache(self):
        with (self.root / "cache.pkl").open("rb") as f:
            return pickle.load(f)


# Cache hits and misses.
class Caching(PartLogTest):

    # First time: a fresh measurement, with the loader's results.
    def test_first_is_miss(self):
        m = self.log.measure(self.step(holed_box(), "holed.step"))
        self.assertFalse(m.cache_hit)
        self.assertEqual(self.measure_fn.calls, 1)
        self.assertEqual(m.summary["faces"], 7)

    # Second time, same file: served from cache without loading.
    def test_second_is_hit(self):
        p = self.step(holed_box())
        first = self.log.measure(p)
        second = self.log.measure(p)
        self.assertTrue(second.cache_hit)
        self.assertEqual(self.measure_fn.calls, 1)
        self.assertEqual(second.summary, first.summary)
        self.assertEqual(second.entry["faces"], first.entry["faces"])

    # The same content under another name and folder is the same part.
    def test_same_content_other_name_hits(self):
        p = self.step(holed_box(), "a.step")
        other = self.tmp / "elsewhere" / "renamed.step"
        other.parent.mkdir()
        other.write_bytes(p.read_bytes())
        self.log.measure(p)
        m = self.log.measure(other)
        self.assertTrue(m.cache_hit)
        self.assertEqual(m.entry["source_path"], str(other.resolve()))
        self.assertEqual(len(self.log.entries()), 1)

    # Changing even one byte makes it a different part.
    def test_changed_content_misses(self):
        p = self.step(holed_box())
        self.log.measure(p)
        with p.open("a") as f:
            f.write("\n")
        m = self.log.measure(p)
        self.assertFalse(m.cache_hit)
        self.assertEqual(len(self.log.entries()), 2)

    # force=True re-measures a cached part but keeps its history.
    def test_force(self):
        p = self.step(holed_box())
        self.log.measure(p)
        m = self.log.measure(p, force=True)
        self.assertFalse(m.cache_hit)
        self.assertEqual(self.measure_fn.calls, 2)
        self.assertEqual(m.entry["times_measured"], 2)
        self.assertEqual(len(self.log.entries()), 1)

    # A new loader version invalidates old results.
    def test_loader_version_bump_misses(self):
        p = self.step(holed_box())
        self.log.measure(p)
        with mock.patch.object(log_module, "LOADER_VERSION", measure_module.LOADER_VERSION + 1):
            m = self.make_log().measure(p)
        self.assertFalse(m.cache_hit)
        self.assertEqual(m.entry["loader_version"], measure_module.LOADER_VERSION + 1)

    # The cache survives across PartLog objects (i.e. across runs of the program).
    def test_persists(self):
        p = self.step(holed_box())
        self.log.measure(p)
        m = self.make_log().measure(p)
        self.assertTrue(m.cache_hit)
        self.assertEqual(self.measure_fn.calls, 1)

    # A corrupt cache doesn't crash measuring; the part is just measured again.
    def test_corrupt_cache_recovers(self):
        p = self.step(holed_box())
        self.log.measure(p)
        (self.root / "cache.pkl").write_bytes(b"garbage")
        with mock.patch("sys.stderr"):
            m = self.log.measure(p)
        self.assertFalse(m.cache_hit)
        self.assertTrue((self.root / "cache.pkl.broken").exists())


# Metrics kept per part.
class Metrics(PartLogTest):

    # Counts of measurements and cache hits.
    def test_counts(self):
        p = self.step(holed_box())
        for _ in range(4):
            m = self.log.measure(p)
        self.assertEqual((m.entry["times_measured"], m.entry["cache_hits"]), (4, 3))

    # Dates: first measured stays put, last measured moves.
    def test_dates(self):
        p = self.step(holed_box())
        a = dict(self.log.measure(p).entry)
        b = self.log.measure(p).entry
        self.assertEqual(b["first_measured"], a["first_measured"])
        self.assertGreater(b["last_measured"], a["last_measured"])
        self.assertEqual(b["fresh_measured"], a["fresh_measured"])

    # Each run is recorded with when, how, and how long.
    def test_run_history(self):
        p = self.step(holed_box())
        self.log.measure(p)
        self.log.measure(p)
        runs = self.log.measure(p).entry["runs"]
        self.assertEqual([r["cache_hit"] for r in runs], [False, True, True])
        self.assertTrue(all(r["seconds"] >= 0 and r["at"] for r in runs))

    # Run history is capped, so it can't grow forever.
    def test_run_history_capped(self):
        p = self.step(holed_box())
        with mock.patch.object(log_module, "RUN_HISTORY", 3):
            for _ in range(6):
                m = self.log.measure(p)
        self.assertEqual(len(m.entry["runs"]), 3)
        self.assertEqual(m.entry["times_measured"], 6)

    # The wall time of the call is returned and recorded.
    def test_seconds(self):
        m = self.log.measure(self.step(holed_box()))
        self.assertGreaterEqual(m.seconds, 0)
        self.assertEqual(m.entry["runs"][-1]["seconds"], m.seconds)

    # Stage timings, file size, hash and versions are stored.
    def test_stored_metrics(self):
        p = self.step(holed_box())
        e = self.log.measure(p).entry
        self.assertEqual(e["size_bytes"], p.stat().st_size)
        self.assertEqual(len(e["sha256"]), 64)
        self.assertIn("total_s", e["timings"])
        self.assertEqual(set(e["versions"]), {"loader", "cadquery_ocp", "python", "platform"})

    # Real timestamps (default clock) are ISO 8601 with a timezone.
    def test_real_clock_format(self):
        from datetime import datetime
        e = PartLog(self.root, measure=self.measure_fn).measure(self.step(box())).entry
        self.assertIsNotNone(datetime.fromisoformat(e["last_measured"]).tzinfo)


# Keeping only the most recent parts.
class Eviction(PartLogTest):

    # With a full log, a new part removes the least recently measured one, folder included.
    def test_new_part_evicts_least_recent(self):
        log = self.make_log(keep=3)
        p = self.parts(4)
        for x in p[:3]:
            log.measure(x)
        oldest_folder = self.root / log.entries()[-1]["folder"]
        self.assertTrue(oldest_folder.exists())
        log.measure(p[3])
        names = [e["file_name"] for e in log.entries()]
        self.assertEqual(names, ["block3.step", "block2.step", "block1.step"])
        self.assertFalse(oldest_folder.exists())

    # Re-measuring an old part makes it recent again, so a different part is evicted.
    def test_touch_refreshes_recency(self):
        log = self.make_log(keep=3)
        p = self.parts(4)
        for x in p[:3]:
            log.measure(x)
        log.measure(p[0])                       # cache hit: block0 is now the newest
        log.measure(p[3])
        names = {e["file_name"] for e in log.entries()}
        self.assertEqual(names, {"block0.step", "block2.step", "block3.step"})

    # A cache hit on a full log removes nothing.
    def test_hit_on_full_log_keeps_all(self):
        log = self.make_log(keep=2)
        p = self.parts(2)
        for x in p:
            log.measure(x)
        log.measure(p[0])
        self.assertEqual(len(log.entries()), 2)

    # Force-re-measuring a held part on a full log removes nothing either.
    def test_force_on_full_log_keeps_all(self):
        log = self.make_log(keep=2)
        p = self.parts(2)
        for x in p:
            log.measure(x)
        log.measure(p[0], force=True)
        self.assertEqual(len(log.entries()), 2)

    # The log never holds more than `keep` parts, however many are measured.
    def test_never_over_limit(self):
        log = self.make_log(keep=2)
        for x in self.parts(5):
            log.measure(x)
            self.assertLessEqual(len(log.entries()), 2)
        self.assertEqual(len(list((self.root / "parts").iterdir())), 2)

    # Order is exact even when everything happens within the same second.
    def test_same_second_order(self):
        log = PartLog(self.root, keep=2, measure=self.measure_fn, clock=lambda: "2026-12-05T10:00:00+00:00")
        p = self.parts(3)
        for x in p:
            log.measure(x)
        self.assertEqual([e["file_name"] for e in log.entries()], ["block2.step", "block1.step"])

    # The default holds 100 parts.
    def test_default_keep(self):
        self.assertEqual(PartLog(self.root).keep, 100)

    # keep below 1 makes no sense and is refused.
    def test_bad_keep(self):
        with self.assertRaises(ValueError):
            PartLog(self.root, keep=0)


# What is stored in cache.pkl.
class CacheContents(PartLogTest):

    # The pickle holds a path to the saved copy, never the STEP file's contents.
    def test_no_file_bytes(self):
        p = self.step(holed_box())
        self.log.measure(p)
        raw = (self.root / "cache.pkl").read_bytes()
        self.assertNotIn(b"ISO-10303-21", raw)
        self.assertNotIn(p.read_bytes()[200:300], raw)

    # The stored path is relative to the log root and points at an identical copy.
    def test_part_file_points_at_copy(self):
        p = self.step(holed_box(), "holed.step")
        self.log.measure(p)
        e = next(iter(self.raw_cache()["entries"].values()))
        self.assertFalse(Path(e["part_file"]).is_absolute())
        self.assertEqual(e["part_file"], f"{e['folder']}/holed.step")
        copy = self.log.part_file(e)
        self.assertEqual(copy.read_bytes(), p.read_bytes())

    # Entries are keyed by the file's SHA-256.
    def test_keyed_by_hash(self):
        import hashlib
        p = self.step(holed_box())
        self.log.measure(p)
        self.assertEqual(list(self.raw_cache()["entries"]), [hashlib.sha256(p.read_bytes()).hexdigest()])

    # A failed measurement writes nothing at all.
    def test_refused_file_not_logged(self):
        bad = self.tmp / "bad.step"
        bad.write_text("not step")
        from helpers import quiet
        with quiet(), self.assertRaises(StepReadError):
            self.log.measure(bad)
        self.assertFalse(self.root.exists())

    # A missing file raises the loader's error, before anything is hashed or written.
    def test_missing_file(self):
        with self.assertRaisesRegex(StepReadError, "no such file"):
            self.log.measure(self.tmp / "nope.step")
        self.assertFalse(self.root.exists())


# The human-readable files.
class FilesOnDisk(PartLogTest):

    # One folder per part with its report, JSON and the copied STEP file.
    def test_part_folder(self):
        m = self.log.measure(self.step(holed_box(), "holed.step"))
        self.assertEqual(sorted(p.name for p in m.folder.iterdir()), ["holed.step", "report.md", "summary.json"])
        self.assertTrue(m.folder.name.startswith("holed-"))

    # summary.json is valid JSON and matches what was stored.
    def test_summary_json(self):
        m = self.log.measure(self.step(holed_box()))
        doc = json.loads((m.folder / "summary.json").read_text())
        self.assertEqual(doc["summary"], m.summary)
        self.assertEqual(doc["faces"], m.entry["faces"])
        self.assertEqual(doc["sha256"], m.entry["sha256"])

    # The report has every section and a row per face.
    def test_report_sections(self):
        m = self.log.measure(self.step(holed_box(), "holed.step"))
        text = (m.folder / "report.md").read_text()
        for heading in ("# holed.step", "## Metrics", "### Time per stage", "## Summary",
                        "## Bounding box", "## Surface types", "## Faces", "## Run history"):
            self.assertIn(heading, text)
        self.assertIn("| 7 | Cylinder |", text)
        self.assertIn("radius 2.5", text)

    # The report updates on a cache hit (run history grows).
    def test_report_updates_on_hit(self):
        p = self.step(holed_box())
        self.log.measure(p)
        m = self.log.measure(p)
        text = (m.folder / "report.md").read_text()
        self.assertIn("| cache |", text)
        self.assertIn("| fresh load |", text)
        self.assertIn("2 (1 from cache)", text)

    # A deleted copy is restored on the next hit.
    def test_copy_restored(self):
        p = self.step(holed_box())
        m = self.log.measure(p)
        self.log.part_file(m.entry).unlink()
        m = self.log.measure(p)
        self.assertTrue(m.cache_hit)
        self.assertTrue(self.log.part_file(m.entry).exists())

    # The index lists parts newest first, with links to their reports.
    def test_index(self):
        p = self.parts(2)
        for x in p:
            self.log.measure(x)
        text = (self.root / "README.md").read_text()
        self.assertLess(text.index("block1.step"), text.index("block0.step"))
        self.assertIn("| Parts held | 2 / 100 |", text)
        for e in self.log.entries():
            self.assertIn(f"]({e['folder']}/report.md)", text)
            self.assertTrue((self.root / e["folder"] / "report.md").exists())

    # The index's cache-hit percentage is right.
    def test_index_hit_rate(self):
        p = self.step(holed_box())
        for _ in range(4):
            self.log.measure(p)
        self.assertIn("4 (3 served from cache, 75%)", (self.root / "README.md").read_text())

    # Odd file names become safe folder names.
    def test_folder_name_slug(self):
        d = self.tmp / "x"
        d.mkdir()
        m = self.log.measure(self.step(box(), "x/my part (v2)!.step"))
        self.assertTrue(m.folder.name.startswith("my_part_v2-"))
        self.assertTrue((m.folder / "my part (v2)!.step").exists())

    # No temp files are left anywhere in the log.
    def test_no_temp_files(self):
        self.log.measure(self.step(holed_box()))
        self.assertEqual([p for p in self.root.rglob("*.tmp")], [])


# Safety when used from several threads (e.g. the future web server).
class Threads(PartLogTest):

    # Eight threads measuring the same file: one real measurement, consistent counts.
    def test_concurrent_same_file(self):
        p = self.step(holed_box())
        errors = []

        def work():
            try:
                self.log.measure(p)
            except Exception as e:      # collected so the main thread can fail the test
                errors.append(e)

        threads = [threading.Thread(target=work) for _ in range(8)]
        for t in threads:
            t.start()
        for t in threads:
            t.join()
        self.assertEqual(errors, [])
        self.assertEqual(self.measure_fn.calls, 1)
        e = self.log.entries()[0]
        self.assertEqual((e["times_measured"], e["cache_hits"]), (8, 7))


# Where the log lives by default.
class DefaultRoot(TempDirTest):

    # $GDT_PART_LOG wins when set.
    def test_env_var(self):
        with mock.patch.dict(os.environ, {"GDT_PART_LOG": str(self.tmp / "custom")}):
            self.assertEqual(default_root(), self.tmp / "custom")
            self.assertEqual(PartLog().root, self.tmp / "custom")

    # Otherwise part_log/ at the repo root.
    def test_repo_default(self):
        with mock.patch.dict(os.environ, {}, clear=False):
            os.environ.pop("GDT_PART_LOG", None)
            root = default_root()
        self.assertEqual(root.name, "part_log")
        self.assertTrue((root.parent / "engine" / "gdt_engine").is_dir())


# The real CTC 1 part through the whole log.
@needs_nist
class NistLog(PartLogTest):

    # Fresh, then cached; the cached call is much faster than loading.
    def test_ctc1(self):
        a = self.log.measure(CTC1)
        b = self.log.measure(CTC1)
        self.assertEqual(a.summary["faces"], 117)
        self.assertTrue(b.cache_hit)
        self.assertLess(b.seconds, a.entry["timings"]["total_s"])
