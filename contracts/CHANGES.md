# Contract changes

Newest first. Adding an optional field: note it here. Renaming or removing a
field: propose it here and get all three owners to agree before merging.

## Proposal: optional assembly file, inch defaults (Carter, C1): needs Agilan and Rahul to agree

Comes from the rule catalogue in `standards/RULES.md`. Datums and callouts
should follow how the part is used in an assembly when one is given, and fall
back to best practice on the part alone when it isn't. Nothing is changed in a
contract yet. C2 writes the agreed parts into `profile.schema.json`.

| Contract | Change | Breaking? |
|---|---|---|
| engine API | `POST /v1/analyze` accepts an optional `assembly` file (STEP) beside `file` | No |
| plugin manifest | A second, optional upload slot for the assembly (`run.fields` gains `assembly`) | No |
| profile | Add optional `inspection.cmm` (boolean, default `true`; a checkbox in the UI), `dimensions.explicit_tolerances`, `dimensions.decimal_places`, `tables.title_block`, `rules.hole_position.zone_shape`, `assembly.parent`, `assembly.contact_tolerance`, `assembly.manual_mates`, `datums.candidates.*`, `datums.part_mode.prefer`, `datums.allow_common_axis`, `warnings.tight_tolerance` | No |
| profile | Add `rules.tapped_hole_position` (RFS, projected zone) and `rules.clearance_hole_position` (MMC); `rules.pattern_position` becomes the grouping rule only | Yes: changes the meaning of `pattern_position` |
| profile | Rename `rules.datum_b_perpendicular` to `rules.datum_b_control` and add `rules.datum_c_control` (B and C may be planes or holes) | Yes |
| profile | `datums.primary/secondary/tertiary.strategy` lists replaced by the mode logic + `datums.part_mode.prefer` | Yes |
| profile | Default `units` becomes `inch`; the first profile becomes a US title-block profile instead of ISO 2768-mK, so its `id` changes (e.g. `asme-y14.5-2018_us-titleblock-inch`). Any fixture using the old id must follow. | Yes |
| result | Optional `mode` (`part` / `assembly`), `features[].role`, `features[].mates_with`, `callouts[].importance`, `assembly.instances` | No |

**Agilan:** engine input, the new rules, the result fields. **Rahul:** the second
upload, the CMM checkbox, showing roles, and correcting detection through chat.


## plugin.schema.json v0.1 (Rahul, R2): new file, needs a look from Agilan and Carter

Created from the README's draft manifest, with these differences:

- **`run` and `profiles_endpoint` are objects**, not strings:
  `{ "method": "POST", "url": "http://127.0.0.1:8001/v1/analyze", "body": "multipart", "fields": ["file", "profile_id", "overrides"] }`.
  The README's `"POST http://… (multipart: …)"` string couldn't be read by code.
  **Agilan:** please confirm the URL, the method and the field names match A5.
- **New optional fields:** `description`, `signature` (text a valid file starts
  with; STEP files start with `ISO-10303-21`), `maxBytes` and `suggestions`.
  These let the UI check files and show example prompts without any
  plugin-specific code.
- **`settings_schema`** stays `"contracts/profile.schema.json"`.
  **Carter:** the settings form (R3) will be generated from your schema, using
  the `x-level: key | advanced` marks from the README.
- **`tool.input_schema`** for `generate_gdt` is unchanged from the README:
  `file_id`, `profile_id` (required) and `overrides`.
