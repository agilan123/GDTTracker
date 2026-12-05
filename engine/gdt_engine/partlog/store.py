"""The pickle cache file: read it, write it safely, survive it being broken."""
from __future__ import annotations

import pickle
import sys
from pathlib import Path

# Bump when the cache's structure changes; older files are set aside, not misread.
CACHE_FORMAT = 1


# A fresh, empty cache: a counter for ordering, and no entries.
def empty() -> dict:
    return {"format": CACHE_FORMAT, "seq": 0, "entries": {}}


class Store:
    """Owns one cache.pkl. Pickle can run code when loading, so only ever load a
    file this class wrote; never point it at someone else's cache."""

    # Remember where the cache file lives; nothing is read until load().
    def __init__(self, path: str | Path):
        self.path = Path(path)

    # Read the cache; a missing file is an empty cache, an unreadable one is moved aside.
    def load(self) -> dict:
        if not self.path.exists():
            return empty()
        try:
            with self.path.open("rb") as f:
                data = pickle.load(f)
            if not isinstance(data, dict) or data.get("format") != CACHE_FORMAT:
                raise ValueError(f"unknown cache format {data.get('format') if isinstance(data, dict) else type(data).__name__}")
            return data
        except Exception as exc:
            # Keep the bad file for inspection instead of deleting it, then start over.
            broken = self.path.with_name(self.path.name + ".broken")
            self.path.replace(broken)
            print(f"part log: unreadable cache moved to {broken.name} ({exc})", file=sys.stderr)
            return empty()

    # Write the cache atomically: a temp file, then a rename, so a crash never leaves half a file.
    def save(self, data: dict) -> None:
        self.path.parent.mkdir(parents=True, exist_ok=True)
        tmp = self.path.with_name(self.path.name + ".tmp")
        with tmp.open("wb") as f:
            pickle.dump(data, f, protocol=pickle.HIGHEST_PROTOCOL)
        tmp.replace(self.path)
