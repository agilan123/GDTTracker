# Proposed contract changes

Each entry: who proposes, what, why, and whether it breaks existing users.
Renames and removals need all three owners to agree.

## 1. Assembly-driven datums and callouts (Carter, C1), not yet agreed

**Why:** datums and callouts should follow how the part is used in an assembly
(see `standards/RULES.md` sections 3–4), not only its geometry.

| Contract | Change | Breaking? |
|---|---|---|
| profile | Add optional `datums.candidates.*`, `datums.allow_common_axis`, `datums.feature_of_size_reference`, `assembly.parent`, `rules.fastener.*`, `rules.fits.*`, `rules.datum_c_location` | No |
| profile | `datums.strategy` becomes an enum: `assembly` / `geometry` / `user` | Yes: replaces the per-datum strategy lists |
| profile | Rename `rules.datum_b_perpendicular` to `rules.datum_b_orientation` (B may be a hole or a plane) | Yes |
| engine API | `POST /v1/analyze` accepts an optional `assembly` file | No |
| result | Optional `features[].role`, `features[].mates_with`, `callouts[].importance` | No |

**Needs:** Agilan (engine input, result fields), Rahul (UI upload of a second file, showing roles).
