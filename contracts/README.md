# contracts/: who owns what

These files are how the engine, the standards and the UI agree on data. Each
has one owner, who writes it; changes after v0.1 need all three of us (see
`CHANGES.md` and the root README's Rules).

| File | Owner | What it describes | Status |
|---|---|---|---|
| `plugin.schema.json` | **Rahul** (ui/) | What a plugin declares to the UI: file types, endpoints, renderers, chat tool | v0.1 draft, added in R2 |
| `profile.schema.json` | **Carter** (standards/) | What a standard profile may contain; the UI's settings form is built from it | v0.1, added in C2 (#8). The GD&T settings form uses it |
| `result.schema.json` | **Agilan** (engine/) | What the engine returns: features, datums, callouts | Not created yet (A4). Until then the callout table (R4) uses a stand-in result, `ui/src/renderers/fixtures/result.ctc1.draft.json` (Rahul) |
| `fixtures/` | Everyone | Example files to build against before the real parts exist | Not created yet |
| `CHANGES.md` | Everyone | Proposed and agreed contract changes | Started in R2 |

JSON files can't hold comments, so each schema names its owner in a top-level
`"$comment"` field, which JSON Schema ignores.
