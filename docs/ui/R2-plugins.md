# R2: Plugins

Plugins are JSON files, not code. The app finds every `ui/plugins/*.json`,
checks it against `contracts/plugin.schema.json`, and loads the valid ones.
PR #4.

## Two plugins and a broken one

![Two plugins and an error box](img/r2-plugins-and-error.png)

This is the app with a second plugin ("Stack-up", made up for this screenshot)
and a broken manifest added next to `gdt.json`:

- **Stack-up appears with no code change:** its own switch, a pill in the top
  bar, `.csv` in the accepted file types, and its suggestion chip.
- **The broken file doesn't crash the app.** An orange box says
  "1 plugin couldn't load", names the file, and says what's wrong:
  `missing "run"` and an `id` with upper-case letters and a space.
- **Settings:** each enabled plugin gets its own section. A plugin without a
  `settings_schema` says "This plugin has no settings."

## Adding a plugin

Add a file to `ui/plugins/` and reload. The smallest valid manifest:

```json
{
  "$comment": "OWNER: <name>. What this plugin is for.",
  "schema": "plugin/0.1",
  "id": "stackup",
  "name": "Stack-up",
  "description": "Tolerance stack-up analysis",
  "accepts": [".csv"],
  "run": { "method": "POST", "url": "http://127.0.0.1:9000/run" }
}
```

## Manifest fields

The full rules are in `contracts/plugin.schema.json` (owner: Rahul).

| Field | Required | Meaning |
|---|---|---|
| `$comment` | | Free-text note, e.g. the owner. Ignored by the app |
| `schema` | ✓ | Contract version, `"plugin/0.1"` |
| `id` | ✓ | Machine name: lower case, digits, dashes; unique |
| `name` | ✓ | Shown in the sidebar (up to 32 characters) |
| `description` | ✓ | One line under the name (up to 120 characters) |
| `accepts` | ✓ | File types, lower case with the dot: `[".step", ".stp"]` |
| `run` | ✓ | Where to send a file: `{ "method", "url", "body", "fields" }` |
| `signature` | | Text a valid file starts with, e.g. `"ISO-10303-21"` |
| `maxBytes` | | Largest file accepted (default 50 MB) |
| `suggestions` | | Up to 6 example prompts for the first screen |
| `settings_schema` | | Path of the schema the settings form is built from (R3) |
| `profiles_endpoint` | | Where to list the plugin's profiles (standards) |
| `renderers` | | Result views the plugin wants, e.g. `"callout-table"` (R4) |
| `tool` | | The chat model's tool definition (R5) |

Unknown fields are rejected, so a typo like `"acepts"` shows in the error box
instead of being silently ignored.

## What each enabled plugin adds

| Piece | Used by | Where |
|---|---|---|
| File types, size limit, signature | File checks (R1) | `validateFile()` |
| Suggestion chips | First screen | `EmptyState.tsx` |
| Settings section | Settings form (R3) | `SidebarPanel.tsx` |
| Chat tool | Chat model (R5) | `activeTools()`, `pluginForTool()` |
| Renderers | Results (R4, R6) | `ui/src/renderers/index.ts` |

## Remembered choices

Switching a plugin off is saved in the browser (`localStorage`, key
`gdttracker.disabledPlugins`). Only the "off" list is stored, so a newly added
plugin starts on. If the saved value is unreadable, it is ignored.

## Important to know

- **Manifests are bundled when the app is built.** After adding a file, reload
  the dev server page; a production build needs rebuilding.
- **Contracts have owners.** `contracts/README.md` lists who owns which file;
  each JSON names its owner in `"$comment"`.
- **Endpoints aren't called yet.** R3 uses `profiles_endpoint`; R5 uses `run`.

## Code

| Part | File |
|---|---|
| Finding manifests | `ui/src/plugins/discover.ts` |
| Checking them, file checks, tools | `ui/src/plugins/registry.ts` |
| Remembered choices | `ui/src/plugins/persist.ts` |
| Renderer registry | `ui/src/renderers/index.ts` |
| Error box and settings sections | `ui/src/components/SidebarPanel.tsx` |
| Tests | `ui/src/plugins/registry.test.ts`, `ui/e2e/r2-plugins.spec.ts` |
