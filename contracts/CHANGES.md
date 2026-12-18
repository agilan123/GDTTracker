# Contract changes

Newest first. Adding an optional field: note it here. Renaming or removing a
field: propose it here and get all three owners to agree before merging.

## Fixture: CTC 1 answer key (Carter, C4), for Agilan

New: `contracts/fixtures/ctc1.expected.md`, the test A6 checks against. No
contract changes. It names features by the face numbers `gdt_engine.load.faces()`
gives them (A2's feature ids don't exist yet).

**Agilan:**
- Run 2 needs a tie-break that picks the **front** Ø35 pair, with **B on the
  left**. When several hole pairs qualify, `datums.selection.prefer = holes`
  needs one.
- The answer key expects warnings when datums are chosen without an assembly
  and when no holes are marked as tapped.

**Proposal for `result.schema.json` (Agilan), all optional:** check 1.13 needs
the result to say which faces each callout and the general note cover, and 1.15
needs basic dimensions and TYP:

| Field | Meaning |
|---|---|
| `notes[]` may be an object: `{ "text": "…", "rule": "general_profile_note", "features": ["F012", …] }` | The features the note covers. Together with `callouts[].features`, every face must appear at least once |
| `callouts[].size.basic: true` | The size is a basic dimension (drawn in a box), e.g. `6X 57.74` |
| `callouts[].typical: true` | The callout applies to every like feature, drawn with `TYP` |

**Schema, two optional additions (Carter):** `datums.selection.outer_min_area_ratio`
(default 0.1) for the outer-face preference in `RULES.md` section 3.3, and
`dimensions.features.polygon_profile` with its switch
`general.rules.polygon_profile`, for hexagons and other regular polygons. Both
profiles set them: polygon profile .005 inch and 0.12 mm.

## Profiles v0.1 and three schema fixes (Carter, C3): needs a look from Agilan and Rahul

Two profiles added in `standards/profiles/`, replacing the README's single
`asme-y14.5-2018_iso2768-mK.json`:

- `asme-y14.5-2018_us-titleblock-inch.json`
- `asme-y14.5-2018_iso2768-m_mm.json`

Both validate against `contracts/profile.schema.json`. Values and reasons:
`standards/RULES.md` section 5.2.

Fixes to `profile.schema.json` from Rahul's review of #8:

| Change | Breaking? |
|---|---|
| `general.rules.opposite_face_parallel` renamed `opposite_face_parallelism`, to match `dimensions.features.opposite_face_parallelism` | Yes, but nothing uses it yet |
| `profile_surface` renamed `profile_of_a_surface` in `datums.manual.*.characteristic` | Yes, but nothing uses it yet |
| `holes.tapped.selected.<id>.thread` is now required: a tapped-hole callout can't be written without it | Yes, but nothing uses it yet |

**Proposal, characteristic names for everyone:** use these in the profile, in
the engine's `callouts[].frames[].characteristic` and in the UI: `straightness`,
`flatness`, `circularity`, `cylindricity`, `profile_of_a_line`,
`profile_of_a_surface`, `angularity`, `perpendicularity`, `parallelism`,
`position`, `circular_runout`, `total_runout`. Never `concentricity` or
`symmetry` (removed in ASME Y14.5-2018). **Agilan:** please use these in
`result.schema.json`. **Rahul:** the R4 table accepts them already; the extra
spellings and the two removed symbols can go.

**For whoever writes profiles:** write `"material_condition"` next to any zero
tolerance. Validators don't fill in the default MMC before checking.

**Agilan:** the engine's `GET /v1/profiles` should list `standards/profiles/`.
`holes.orientation.value` is blank in both profiles because orientation is off;
if a user turns it on without a value, report an error.

## profile.schema.json v0.1 (Carter, C2): new file, needs a look from Agilan and Rahul

Created from `standards/RULES.md`. Settings are grouped the way the form shows
them, so **names differ from the README draft and from the two proposals below.
This entry wins where they disagree:**

| Earlier name | Now |
|---|---|
| `rules.<name>.enabled` | `general.rules.<name>` |
| `rules.datum_a_flatness`, `datum_b_control`, `datum_c_control` (values) | `datums.controls.*` |
| `rules.tapped_hole_position.*`, `rules.clearance_hole_position.*` | `holes.position` (default for both), `holes.tapped.*`, `holes.clearance.*` |
| `rules.hole_position.zone_shape` | `holes.zone_shape` |
| `rules.shaft_position`, `bore_position`, `slot_position`, `journal_runout`, ... (values) | `dimensions.features.*` |
| `rules.fits.*`, `tables.*` | `dimensions.fits.*`, `dimensions.tables.*` |
| `datums.part_mode.prefer`, `datums.allow_common_axis`, `datums.candidates.*` | `datums.selection.*` |
| `assembly.parent`, `assembly.contact_tolerance`, `assembly.manual_mates` | `datums.assembly.mounts_to`, `.contact_tolerance`, `.manual_mates` |
| `thresholds.*`, `warnings.*` | `general.small_features.*`, `general.warnings.*` |

New: `datums.setup` (`automatic` / `identify` / `manual`), `datums.manual`
(includes MMB/LMB references), `holes.tapped.selected` (holes the user marked as
tapped, with the thread), `holes.orientation`, press and running fits.

**Agilan:** some checks need geometry, so the schema can't make them: a modifier
(MMC/LMC, MMB/LMB) only on a feature of size; hole orientation tighter than
position; a blank tapped or clearance value falls back to `holes.position`. A
rule that is on but has no value must be an error, never an invented number.
Tolerances outside `general.warnings` are flagged, not refused.

**Rahul:** tested with your R4 form, unchanged: point `settings_schema` in
`ui/plugins/gdt.json` at `contracts/profile.schema.json`. Your stand-in's field
names change, so the R3 browser tests need new paths. Requests:

- `units` is fixed by the profile, so it is no longer a setting in the form.
- `x-unit: "in/mm"` means "the profile's units"; please show the real one.
- Show `datums.user_selected` only for `identify` and `manual`, and
  `datums.manual` only for `manual`. (`datums.manual` is advanced until then.)
- Schema defaults are the inch values. Once profiles load, use the profile's.
- `holes.tapped.selected` is raw JSON until there is a hole picker.

## Proposal: units confirmed every run, inch and mm profiles (Carter, C2): needs Agilan and Rahul to agree

Comes from `standards/RULES.md` section 1.1. The unit system is settled first,
and every later choice (profile, tables, fit standard, defaults, warnings,
number style) follows from it. Both inch and mm are supported. This replaces
the "default `units` becomes `inch`" row of the C1 proposal below.

| Contract | Change | Breaking? |
|---|---|---|
| engine | The loader reports the unit the STEP file declares, and a size check of whether that unit is plausible | No |
| engine API | A new step or endpoint returns the detected units before analysis; `POST /v1/analyze` takes a required `units` (`inch` / `mm`), the user's confirmed choice | Yes: new required field |
| result | `units: { "value": "inch", "source": "file" \| "size_check" \| "user", "file_declared": "mm", "conflict": true }` | No |
| UI | After upload, always show the detected units for the user to confirm or change; list only profiles whose `units` match | No |
| profile | `units` is required and fixed by the profile; every value in it is in those units, and values are never converted between systems. A user override may not change `units` | Yes |
| profile | Two profiles in C3: `asme-y14.5-2018_us-titleblock-inch` (US title block, ANSI B4.1 fits) and `asme-y14.5-2018_iso2768-m_mm` (ISO 2768-m, ISO 286 fits) | Yes: replaces the single draft profile |
| profile | `rules.fits.standard` (`ANSI_B4.1` / `ISO_286`), `tables.linear_class`, `tables.angular`; new rules `shaft_position`, `bore_position`, `journal_runout`, `slot_position`, `mating_plane_profile` | No |

**Agilan:** detecting the file's units and the size check; the `units` field
in the API. **Rahul:** the units confirmation step and the filtered profile list.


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
| profile | *(Superseded by the C2 proposal above: inch and mm profiles.)* Default `units` becomes `inch`; the first profile becomes a US title-block profile instead of ISO 2768-mK, so its `id` changes (e.g. `asme-y14.5-2018_us-titleblock-inch`). Any fixture using the old id must follow. | Yes |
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
