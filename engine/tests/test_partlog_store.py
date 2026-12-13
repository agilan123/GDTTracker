"""Unit tests for gdt_engine.partlog.store: the pickle cache file."""
import contextlib
import io
import pickle

from gdt_engine.partlog.store import CACHE_FORMAT, Store, empty
from helpers import TempDirTest


class StoreTests(TempDirTest):

    # A store pointing at a fresh cache.pkl in the temp folder.
    def setUp(self):
        super().setUp()
        self.store = Store(self.tmp / "log" / "cache.pkl")

    # Load with stderr captured; returns (data, what was printed).
    def load_quietly(self):
        err = io.StringIO()
        with contextlib.redirect_stderr(err):
            data = self.store.load()
        return data, err.getvalue()

    # No file yet means an empty cache, and nothing is created by reading.
    def test_missing_is_empty(self):
        self.assertEqual(self.store.load(), empty())
        self.assertFalse(self.store.path.exists())

    # What is saved is what comes back.
    def test_round_trip(self):
        data = empty() | {"seq": 3, "entries": {"abc": {"x": [1, 2.5, "y"]}}}
        self.store.save(data)
        self.assertEqual(self.store.load(), data)

    # Saving creates missing parent folders.
    def test_creates_folders(self):
        self.store.save(empty())
        self.assertTrue(self.store.path.exists())

    # The atomic write leaves no temp file behind.
    def test_no_temp_left(self):
        self.store.save(empty())
        self.assertEqual(sorted(p.name for p in self.store.path.parent.iterdir()), ["cache.pkl"])

    # Saving again replaces the old content entirely.
    def test_overwrite(self):
        self.store.save(empty() | {"seq": 1})
        self.store.save(empty() | {"seq": 2})
        self.assertEqual(self.store.load()["seq"], 2)

    # A corrupt file is moved aside (not deleted), reported, and an empty cache returned.
    def test_corrupt_moved_aside(self):
        self.store.path.parent.mkdir(parents=True)
        self.store.path.write_bytes(b"definitely not a pickle")
        data, err = self.load_quietly()
        self.assertEqual(data, empty())
        self.assertIn("unreadable cache moved to cache.pkl.broken", err)
        self.assertEqual((self.tmp / "log" / "cache.pkl.broken").read_bytes(), b"definitely not a pickle")
        self.assertFalse(self.store.path.exists())

    # A cache from a different format version is set aside rather than misread.
    def test_wrong_format(self):
        self.store.path.parent.mkdir(parents=True)
        self.store.path.write_bytes(pickle.dumps({"format": CACHE_FORMAT + 1, "entries": {}}))
        data, err = self.load_quietly()
        self.assertEqual(data, empty())
        self.assertIn("unknown cache format", err)

    # A pickle of the wrong type (a list, say) is also set aside.
    def test_wrong_type(self):
        self.store.path.parent.mkdir(parents=True)
        self.store.path.write_bytes(pickle.dumps([1, 2, 3]))
        data, _ = self.load_quietly()
        self.assertEqual(data, empty())

    # A truncated (half-written) pickle is handled like any corrupt file.
    def test_truncated(self):
        self.store.save(empty() | {"entries": {"k": {"v": "x" * 1000}}})
        raw = self.store.path.read_bytes()
        self.store.path.write_bytes(raw[: len(raw) // 2])
        data, _ = self.load_quietly()
        self.assertEqual(data, empty())

    # empty() returns a new object each time, so callers can't share state by accident.
    def test_empty_is_fresh(self):
        a = empty()
        a["entries"]["x"] = 1
        self.assertEqual(empty()["entries"], {})
