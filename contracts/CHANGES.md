# Contract changes

Newest first. Adding an optional field: note it here. Renaming or removing a
field: propose it here and get all three owners to agree before merging.

## Note: GD&T settings use a UI-side stand-in until C2 (Rahul, R3), no contract change

`ui/plugins/gdt.json` points `settings_schema` at
`ui/plugins/schemas/gdt-profile.draft.schema.json`, a stand-in copied from
Carter's `standards/RULES.md` (PR #5) so the settings form (R3) could be built
and tested. It isn't a contract. **Carter:** when `contracts/profile.schema.json`
exists, the manifest goes back to that path and the stand-in is deleted. The
form reads `title`, `description`, `default`, `x-level` (key | advanced,
inherited from groups) and an optional `x-unit`; see `docs/ui/R3-settings.md`.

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
