# Proposed contract changes

Each entry: who proposes, what, why, and whether it breaks existing users.
Renames and removals need all three owners to agree.

## 1. Optional assembly file; part and assembly modes (Carter, C1), not yet agreed

**Why:** datums and callouts should follow how the part is used in an assembly
when one is available, and fall back to best practice on the part alone when
it isn't. See `standards/RULES.md` sections 1–4.

| Contract | Change | Breaking? |
|---|---|---|
| engine API | `POST /v1/analyze` accepts an optional `assembly` file (STEP) beside `file` | No |
| plugin manifest | `accepts` covers a second, optional upload slot for the assembly | No (UI work) |
| profile | Add optional `inspection.cmm` (boolean, default `true`; a checkbox in the UI), `dimensions.explicit_tolerances`, `tables.title_block`, `rules.hole_position.zone_shape`, `assembly.parent`, `assembly.contact_tolerance`, `assembly.manual_mates`, `datums.candidates.*`, `datums.part_mode.prefer`, `datums.allow_common_axis` | No |
| profile | Add `rules.tapped_hole_position` (RFS) and `rules.clearance_hole_position` (MMC); `rules.pattern_position` becomes the grouping rule only | Yes, changes the meaning of `pattern_position` |
| profile | Rename `rules.datum_b_perpendicular` to `rules.datum_b_control` and add `rules.datum_c_control` (B and C may be planes or holes) | Yes |
| profile | `datums.primary/secondary/tertiary.strategy` lists replaced by the mode logic + `datums.part_mode.prefer` | Yes |
| result | Optional `mode` (`part` / `assembly`), `features[].role`, `features[].mates_with`, `callouts[].importance`, `assembly.instances` | No |

| profile | Default `units` becomes `inch`; the first profile becomes a US title-block profile instead of ISO 2768-mK, so its `id` changes (e.g. `asme-y14.5-2018_us-titleblock-inch`). `fixtures/result.ctc1.json` refers to the old id. | Yes |

**Needs:** Agilan (assembly reading, new rules, result fields), Rahul (second upload, showing roles, chat path for manual corrections).
