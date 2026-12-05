# Contract changes

Newest first. Adding an optional field: note it here. Renaming or removing a
field: propose it here and get all three owners to agree before merging.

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
